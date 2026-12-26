const router = require("express").Router();
const client = require("../../index");
const { ChannelType } = require("discord.js");
const { moderacaoconfig, PUNICOES } = require("../../database/models/moderacaoconfig");
const { invalidarConfig } = require("../../utils/moderacao");
const { validarPadroes, casaRegex } = require("../../utils/regexModeracao");

const REGRAS = [
	"anti_spam",
	"anti_convites",
	"emojis",
	"anti_links",
	"anti_mencoes",
	"duplicado",
	"caps",
	"zalgo",
	"palavras",
];

const ehId = (v) => typeof v === "string" && /^\d{17,20}$/.test(v);
const ids = (lista, existe) => [...new Set((Array.isArray(lista) ? lista : []).filter(ehId))].filter(existe);
const num = (v, min, max, padrao) => {
	const n = Number(v);
	return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : padrao;
};
const punicao = (v, padrao = "delete") => (PUNICOES.includes(v) ? v : padrao);

async function obterDoc(guildID) {
	return (await moderacaoconfig.findOne({ guildID })) || moderacaoconfig.create({ guildID });
}

function serializar(doc) {
	const o = doc.toObject ? doc.toObject() : doc;
	const hoje = new Date().toISOString().slice(0, 10);
	const est = o.estatisticas?.dia === hoje ? o.estatisticas : { acoes: 0, punidos: [] };
	return {
		config: {
			ativo: o.ativo,
			logs: o.logs,
			cargos_imunes: o.cargos_imunes,
			regras: o.regras,
		},
		estatisticas: { acoes_hoje: est.acoes || 0, punidos_hoje: (est.punidos || []).length },
	};
}

router.get("/api/moderacao/config", forceAuth, async (req, res) => {
	try {
		const guild = client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!guild) return res.status(404).json({ sucesso: false, erro: "Servidor não encontrado" });
		const doc = await obterDoc(guild.id);
		const cargos = guild.roles.cache
			.filter((r) => r.id !== guild.id && !r.managed)
			.sort((a, b) => b.position - a.position)
			.map((r) => ({ id: r.id, nome: r.name, cor: r.hexColor, membros: r.members.size }));
		const canais = guild.channels.cache
			.filter((c) =>
				[ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildForum, ChannelType.GuildVoice].includes(c.type)
			)
			.sort((a, b) => a.rawPosition - b.rawPosition)
			.map((c) => ({ id: c.id, nome: c.name, tipo: c.type }));
		res.json({ sucesso: true, ...serializar(doc), cargos, canais });
	} catch (error) {
		console.error("[MODERACAO] Erro ao buscar config:", error);
		res.status(500).json({ sucesso: false, erro: "Erro interno do servidor" });
	}
});

router.post("/api/moderacao/regex/testar", forceAuth, (req, res) => {
	try {
		const padroes = validarPadroes(req.body?.padroes);
		const texto = req.body?.texto ?? "";
		if (typeof texto !== "string" || texto.length > 4000) {
			return res.status(400).json({ sucesso: false, erro: "A mensagem de teste deve ter até 4.000 caracteres." });
		}
		const correspondencias = padroes.filter((p) => casaRegex(p, texto));
		res.json({ sucesso: true, padroes, correspondencias });
	} catch (error) {
		res.status(400).json({ sucesso: false, erro: error.message });
	}
});

router.put("/api/moderacao/config", forceAuth, async (req, res) => {
	try {
		const guild = client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!guild) return res.status(404).json({ sucesso: false, erro: "Servidor não encontrado" });
		const body = req.body || {};
		let padroes;
		try {
			if (body.regras?.palavras?.regex_patterns !== undefined) {
				padroes = validarPadroes(body.regras.palavras.regex_patterns);
			}
		} catch (error) {
			return res.status(400).json({ sucesso: false, erro: error.message });
		}
		const cargoExiste = (id) => guild.roles.cache.has(id) && id !== guild.id;
		const canalExiste = (id) => guild.channels.cache.has(id);

		const doc = await obterDoc(guild.id);
		doc.ativo = !!body.ativo;
		doc.logs = {
			ativo: body.logs?.ativo !== false,
			canal: ehId(body.logs?.canal) && canalExiste(body.logs.canal) ? body.logs.canal : null,
		};
		doc.cargos_imunes = ids(body.cargos_imunes, cargoExiste);

		const entrada = body.regras || {};
		for (const chave of REGRAS) {
			const r = entrada[chave] || {};
			const atual = doc.regras[chave];
			atual.ativo = !!r.ativo;
			atual.punicao = punicao(r.punicao, atual.punicao);
			atual.avisos = num(r.avisos, 0, 20, atual.avisos);
			atual.duracao_timeout = num(r.duracao_timeout, 1, 40320, atual.duracao_timeout);
			atual.canais_permitidos = ids(r.canais_permitidos, canalExiste);
			atual.cargos_imunes = ids(r.cargos_imunes, cargoExiste);
		}
		const R = entrada;
		doc.regras.anti_spam.max_mensagens = num(R.anti_spam?.max_mensagens, 2, 50, 5);
		doc.regras.anti_spam.periodo = num(R.anti_spam?.periodo, 1, 120, 5);
		doc.regras.anti_convites.permitir_proprios = R.anti_convites?.permitir_proprios !== false;
		doc.regras.emojis.limite = num(R.emojis?.limite, 1, 100, 10);
		doc.regras.anti_links.links_permitidos = [
			...new Set(
				(Array.isArray(R.anti_links?.links_permitidos) ? R.anti_links.links_permitidos : [])
					.map((d) => String(d).trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, ""))
					.filter((d) => /^[a-z0-9.-]+\.[a-z]{2,}$/.test(d))
			),
		].slice(0, 100);
		doc.regras.anti_mencoes.limite = num(R.anti_mencoes?.limite, 1, 50, 5);
		doc.regras.duplicado.seguidas = num(R.duplicado?.seguidas, 2, 20, 3);
		doc.regras.caps.porcentagem = num(R.caps?.porcentagem, 10, 100, 70);
		doc.regras.caps.minimo_letras = num(R.caps?.minimo_letras, 1, 200, 10);
		const vistas = new Set();
		if (padroes !== undefined) doc.regras.palavras.regex_patterns = padroes;
		doc.regras.palavras.lista = (Array.isArray(R.palavras?.lista) ? R.palavras.lista : [])
			.map((p) => ({
				palavra: String(p?.palavra || "").trim().slice(0, 100),
				punicao: PUNICOES.includes(p?.punicao) ? p.punicao : null,
				avisos: p?.avisos === null || p?.avisos === undefined || p?.avisos === "" ? null : num(p.avisos, 0, 20, null),
			}))
			.filter((p) => p.palavra && !vistas.has(p.palavra.toLowerCase()) && vistas.add(p.palavra.toLowerCase()))
			.slice(0, 500);

		doc.markModified("regras");
		await doc.save();
		invalidarConfig(guild.id);
		res.json({ sucesso: true, ...serializar(doc), mensagem: "Moderação salva!" });
	} catch (error) {
		console.error("[MODERACAO] Erro ao salvar config:", error);
		res.status(500).json({ sucesso: false, erro: "Erro ao salvar configurações" });
	}
});

module.exports = router;
