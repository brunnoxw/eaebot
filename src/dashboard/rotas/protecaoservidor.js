const router = require("express").Router();
const client = require("../../index");
const Servidor = require("../../database/models/servidor");
const { acoesmassaconfig } = require("../../database/models/acoesmassaconfig");
const { antinukeconfig, ACOES_ANTINUKE } = require("../../database/models/antinukeconfig");
const { recriacaoconfig } = require("../../database/models/recriacaoconfig");
const { protecaocargosconfig } = require("../../database/models/protecaocargosconfig");
const {
	protecaodisconnectconfig,
	protecaomoverconfig,
	protecaosilenciarconfig,
	protecaoensurdecerconfig,
} = require("../../database/models/protecaodisconnect");
const { banconfig, limites } = require("../../database/models/banconfig");
const { blacklistconfig } = require("../../database/models/blacklistconfig");
const { buscarUsuarios, infoDosIds, limparIds } = require("../../utils/buscarUsuarios");
const { invalidarConfig, historicoAcoesMassa } = require("../../eventos/eventosAcoesEmMassa");

const guildAtual = () => client.guilds.cache.get(process.env.ID_SERVIDOR);
const inteiro = (v, padrao, min, max) => {
	const n = Number.parseInt(v, 10);
	return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : padrao;
};
const PUNICOES = ["nenhuma", "remover_cargos", "castigo", "expulsar", "banir"];

const tratar = (fn) => async (req, res) => {
	try {
		const guild = guildAtual();
		if (!guild) return res.status(404).json({ sucesso: false, erro: "Servidor não encontrado" });
		await fn(req, res, guild);
	} catch (erro) {
		console.error("[PROTEÇÃO DO SERVIDOR] Erro na rota:", erro);
		res.status(500).json({ sucesso: false, erro: erro.message || "Erro interno do servidor" });
	}
};

const obterDoc = async (guildID) => (await acoesmassaconfig.findOne({ guildID })) || acoesmassaconfig.create({ guildID });

function serializar(doc) {
	const tipo = (t, desfazer) => ({
		ativo: doc[t]?.ativo !== false,
		limite: doc[t]?.limite ?? 5,
		janela_segundos: doc[t]?.janela_segundos ?? 10,
		...(desfazer ? { desfazer: doc[t]?.desfazer !== false } : {}),
	});
	return {
		ativo: !!doc.ativo,
		ban: tipo("ban", true),
		kick: tipo("kick", false),
		castigo: tipo("castigo", true),
		punicao: { tipo: doc.punicao?.tipo || "remover_cargos", castigo_minutos: doc.punicao?.castigo_minutos ?? 60 },
		whitelist: { usuarios: [...(doc.whitelist?.usuarios || [])], cargos: [...(doc.whitelist?.cargos || [])] },
	};
}

async function respostaAcoes(guild, doc) {
	const config = serializar(doc);
	const historico = historicoAcoesMassa();
	const pessoas = new Map(
		(await infoDosIds(client, guild, [...new Set([...config.whitelist.usuarios, ...historico.map((h) => h.executorId)])])).map((p) => [p.id, p])
	);
	return {
		sucesso: true,
		config,
		cargos: guild.roles.cache
			.filter((r) => r.id !== guild.id && !r.managed)
			.sort((a, b) => b.position - a.position)
			.map((r) => ({ id: r.id, nome: r.name, cor: r.hexColor, membros: r.members.size })),
		usuarios: config.whitelist.usuarios.map((id) => pessoas.get(id)).filter(Boolean),
		historico: historico.map((h) => ({ ...h, executor: pessoas.get(h.executorId) || null })),
	};
}

router.get(
	"/api/acoes-massa/config",
	forceAuth,
	tratar(async (req, res, guild) => res.json(await respostaAcoes(guild, await obterDoc(guild.id))))
);

router.get(
	"/api/acoes-massa/usuarios",
	forceAuth,
	tratar(async (req, res, guild) => res.json({ sucesso: true, usuarios: await buscarUsuarios(client, guild, req.query.q) }))
);

router.put(
	"/api/acoes-massa/config",
	forceAuth,
	tratar(async (req, res, guild) => {
		const b = req.body || {};
		const doc = await obterDoc(guild.id);
		const tipo = (t, desfazer) => ({
			ativo: b[t]?.ativo !== false,
			limite: inteiro(b[t]?.limite, 5, 1, 100),
			janela_segundos: inteiro(b[t]?.janela_segundos, 10, 5, 3600),
			...(desfazer ? { desfazer: b[t]?.desfazer !== false } : {}),
		});
		doc.ativo = !!b.ativo;
		doc.ban = tipo("ban", true);
		doc.kick = tipo("kick", false);
		doc.castigo = tipo("castigo", true);
		doc.punicao = {
			tipo: PUNICOES.includes(b.punicao?.tipo) ? b.punicao.tipo : "remover_cargos",
			castigo_minutos: inteiro(b.punicao?.castigo_minutos, 60, 1, 40320),
		};
		doc.whitelist = {
			usuarios: limparIds(b.whitelist?.usuarios),
			cargos: limparIds(b.whitelist?.cargos).filter((id) => guild.roles.cache.has(id)),
		};
		await doc.save();
		invalidarConfig();
		res.json(await respostaAcoes(guild, doc));
	})
);

router.get(
	"/api/protecao/resumo",
	forceAuth,
	tratar(async (req, res, guild) => {
		const filtro = { guildID: guild.id };
		const [servidor, antinuke, massa, recriacao, cargos, disconnect, mover, silenciar, ensurdecer, ban, lim, blacklist] = await Promise.all([
			Servidor.findOne(filtro).lean(),
			antinukeconfig.findOne(filtro).lean(),
			acoesmassaconfig.findOne(filtro).lean(),
			recriacaoconfig.findOne(filtro).lean(),
			protecaocargosconfig.findOne(filtro).lean(),
			protecaodisconnectconfig.findOne(filtro).lean(),
			protecaomoverconfig.findOne(filtro).lean(),
			protecaosilenciarconfig.findOne(filtro).lean(),
			protecaoensurdecerconfig.findOne(filtro).lean(),
			banconfig.findOne(filtro).lean(),
			limites.findOne(filtro).lean(),
			blacklistconfig.findOne(filtro).lean(),
		]);
		const p = servidor?.protecao || {};
		const ligadasAntiNuke = ACOES_ANTINUKE.filter((a) => antinuke?.protecoes?.[a]).length;
		const tiposMassa = ["ban", "kick", "castigo"].filter((t) => massa?.[t]?.ativo !== false);
		const membrosChat = [
			p.bots?.anti_bots_ativado && "anti-bots",
			p.anti_contas_fakes?.ativo && "contas fakes",
			p.protecao_chat?.anti_spam?.ativo && "anti-spam",
			p.protecao_chat?.anti_mencao?.ativo && "anti menção",
		].filter(Boolean);
		const vozLigadas = [
			disconnect?.ativo && "desconectar",
			mover?.ativo && "mover",
			silenciar?.ativo && "silenciar",
			ensurdecer?.ativo && "ensurdecer",
		].filter(Boolean);
		const cfgLogs = p.logs_servidor?.protecao || {};
		res.json({
			sucesso: true,
			logs_protecao: Object.values(cfgLogs).filter((l) => l?.ativo && l?.channelID).length,
			sistemas: [
				{
					chave: "antinuke",
					ativo: !!antinuke?.ativo,
					detalhe: antinuke ? `${ligadasAntiNuke} de ${ACOES_ANTINUKE.length} proteções ligadas` : "Ainda não configurado",
				},
				{
					chave: "acoes_massa",
					ativo: !!massa?.ativo,
					detalhe: massa ? `Vigiando: ${tiposMassa.join(", ") || "nada"}` : "Ainda não configurado",
				},
				{
					chave: "membros_chat",
					ativo: !!p.ativo,
					detalhe: membrosChat.length ? membrosChat.join(", ") : "Nenhuma proteção ligada",
				},
				{
					chave: "recriacao",
					ativo: !!recriacao?.ativo,
					detalhe: recriacao?.backup?.ativo !== false && recriacao ? "Backup automático ligado" : "Sem backup automático",
				},
				{
					chave: "cargos",
					ativo: !!cargos?.ativo,
					detalhe: `${cargos?.cargos_protegidos?.length || 0} cargo(s) protegido(s)`,
				},
				{
					chave: "disconnect",
					ativo: vozLigadas.length > 0,
					detalhe: vozLigadas.length ? `Protegendo: ${vozLigadas.join(", ")}` : "Nenhuma ação protegida",
				},
				{
					chave: "bans",
					ativo: !!ban?.ativo,
					detalhe: `${(lim?.cargos || []).filter((c) => c.cargoID).length} cargo(s) com limite de bans · blacklist ${blacklist?.ativo ? "ativa" : "desligada"}`,
				},
			],
		});
	})
);

module.exports = router;
