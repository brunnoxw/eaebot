const router = require("express").Router();
const client = require("../../index");
const { ChannelType } = require("discord.js");
const {
	callsautomaticasconfig,
	NOMES_PADRAO,
} = require("../../database/models/callsautomaticasconfig");
const calls = require("../../eventos/eventosCallsAutomaticas");

const MAX_CATEGORIAS = 10;
const MAX_NOMES = 500;

const guildAtual = () => client.guilds.cache.get(process.env.ID_SERVIDOR);
const obterDoc = async (guildID) =>
	(await callsautomaticasconfig.findOne({ guildID })) || callsautomaticasconfig.create({ guildID });
const num = (v, min, max, padrao) => {
	const n = Number(v);
	return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : padrao;
};
const limparNome = (nome) =>
	String(nome || "")
		.replace(/\s+/g, " ")
		.trim()
		.replace(/^[•·\-–—*|]+\s*/u, "")
		.slice(0, 90);

function limparNomes(lista) {
	const vistos = new Set();
	const saida = [];
	for (const bruto of Array.isArray(lista) ? lista : []) {
		const nome = limparNome(bruto);
		const chave = nome.toLowerCase();
		if (!nome || vistos.has(chave)) continue;
		vistos.add(chave);
		saida.push(nome);
		if (saida.length >= MAX_NOMES) break;
	}
	return saida;
}

function serializarConfig(doc) {
	return {
		ativo: !!doc.ativo,
		prefixo: doc.prefixo ?? "• ",
		sincronizar_permissoes: doc.sincronizar_permissoes !== false,
		categorias: (doc.categorias || []).map((c) => ({
			categoriaID: c.categoriaID,
			ativo: c.ativo !== false,
			minimo: c.minimo ?? 5,
			vazias: c.vazias ?? 3,
			maximo: c.maximo ?? 25,
			limite: c.limite ?? 10,
		})),
		nomes: [...(doc.nomes || [])],
	};
}

function montarResposta(guild, doc) {
	const config = serializarConfig(doc);
	const categorias = guild.channels.cache
		.filter((c) => c.type === ChannelType.GuildCategory)
		.sort((a, b) => a.rawPosition - b.rawPosition)
		.map((c) => ({
			id: c.id,
			nome: c.name,
			tipo: c.type,
			canais_voz: guild.channels.cache.filter(
				(v) => v.parentId === c.id && v.type === ChannelType.GuildVoice
			).size,
		}));
	const listagem = calls.listarCalls(guild, config);
	return {
		sucesso: true,
		config,
		categorias,
		calls: listagem,
		nomes_padrao: NOMES_PADRAO,
		estatisticas: {
			categorias: config.categorias.filter((c) => c.ativo).length,
			calls: listagem.reduce((t, c) => t + c.calls.length, 0),
			vazias: listagem.reduce((t, c) => t + c.vazias, 0),
			pessoas: listagem.reduce((t, c) => t + c.pessoas, 0),
		},
	};
}

router.get("/api/callsautomaticas/config", forceAuth, async (req, res) => {
	try {
		const guild = guildAtual();
		if (!guild) return res.status(404).json({ sucesso: false, erro: "Servidor não encontrado" });
		res.json(montarResposta(guild, await obterDoc(guild.id)));
	} catch (erro) {
		console.error("[CALLS-AUTO] Erro ao buscar config:", erro);
		res.status(500).json({ sucesso: false, erro: "Erro interno do servidor" });
	}
});

router.get("/api/callsautomaticas/calls", forceAuth, async (req, res) => {
	try {
		const guild = guildAtual();
		if (!guild) return res.status(404).json({ sucesso: false, erro: "Servidor não encontrado" });
		const doc = await obterDoc(guild.id);
		res.json({ sucesso: true, calls: calls.listarCalls(guild, serializarConfig(doc)) });
	} catch (erro) {
		console.error("[CALLS-AUTO] Erro ao listar calls:", erro);
		res.status(500).json({ sucesso: false, erro: "Erro ao listar calls" });
	}
});

router.put("/api/callsautomaticas/config", forceAuth, async (req, res) => {
	try {
		const guild = guildAtual();
		if (!guild) return res.status(404).json({ sucesso: false, erro: "Servidor não encontrado" });
		const body = req.body || {};
		const doc = await obterDoc(guild.id);

		const vistas = new Set();
		const categorias = [];
		for (const c of Array.isArray(body.categorias) ? body.categorias : []) {
			const id = c?.categoriaID;
			if (vistas.has(id) || guild.channels.cache.get(id)?.type !== ChannelType.GuildCategory) continue;
			vistas.add(id);
			const minimo = num(c.minimo, 0, 50, 5);
			const vazias = num(c.vazias, 1, 25, 3);
			categorias.push({
				categoriaID: id,
				ativo: c.ativo !== false,
				minimo,
				vazias,
				maximo: Math.max(minimo, vazias, num(c.maximo, 1, 50, 25)),
				limite: num(c.limite, 0, 99, 10),
			});
			if (categorias.length >= MAX_CATEGORIAS) break;
		}

		const nomes = limparNomes(body.nomes);
		if (body.ativo && nomes.length === 0) {
			return res.status(400).json({ sucesso: false, erro: "Adicione pelo menos um nome antes de ativar." });
		}
		doc.ativo = !!body.ativo;
		doc.prefixo = String(body.prefixo ?? "• ").slice(0, 10);
		doc.sincronizar_permissoes = body.sincronizar_permissoes !== false;
		doc.categorias = categorias;
		doc.nomes = nomes;
		await doc.save();
		calls.invalidarConfig();
		calls.reconciliarTudo(guild).catch(() => {});
		res.json(montarResposta(guild, doc));
	} catch (erro) {
		console.error("[CALLS-AUTO] Erro ao salvar config:", erro);
		res.status(500).json({ sucesso: false, erro: "Erro ao salvar configurações" });
	}
});

router.put("/api/callsautomaticas/calls/:id", forceAuth, async (req, res) => {
	try {
		const guild = guildAtual();
		if (!guild) return res.status(404).json({ sucesso: false, erro: "Servidor não encontrado" });
		const r = await calls.renomearCall(guild, req.params.id, req.body?.nome);
		if (!r.ok) return res.status(400).json({ sucesso: false, erro: r.erro });
		res.json({ sucesso: true, pendente: !!r.pendente });
	} catch (erro) {
		console.error("[CALLS-AUTO] Erro ao renomear call:", erro);
		res.status(500).json({ sucesso: false, erro: "Erro ao renomear a call" });
	}
});

router.delete("/api/callsautomaticas/calls/:id", forceAuth, async (req, res) => {
	try {
		const guild = guildAtual();
		if (!guild) return res.status(404).json({ sucesso: false, erro: "Servidor não encontrado" });
		const r = await calls.excluirCall(guild, req.params.id);
		if (!r.ok) return res.status(400).json({ sucesso: false, erro: r.erro });
		res.json({ sucesso: true });
	} catch (erro) {
		console.error("[CALLS-AUTO] Erro ao excluir call:", erro);
		res.status(500).json({ sucesso: false, erro: "Erro ao excluir a call" });
	}
});

module.exports = router;
