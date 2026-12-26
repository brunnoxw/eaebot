const router = require("express").Router();
const client = require("../../index");
const { ChannelType } = require("discord.js");
const { buscarUsuarios, infoDosIds, limparIds, ehId } = require("../../utils/buscarUsuarios");
const { TIPOS, invalidarConfig, minutosParaExpirar } = require("../../eventos/eventosProtecaoDisconnect");

const guildAtual = () => client.guilds.cache.get(process.env.ID_SERVIDOR);
const lerTipo = (valor) => {
	if (valor === undefined) return "desconectar";
	return typeof valor === "string" && Object.hasOwn(TIPOS, valor) ? valor : null;
};
const obterDoc = async (guildID, tipo) =>
	(await TIPOS[tipo].config.findOne({ guildID })) || TIPOS[tipo].config.create({ guildID });
const inteiro = (v, padrao, min, max) => {
	const n = Number.parseInt(v, 10);
	return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : padrao;
};

const tratar = (fn) => async (req, res) => {
	try {
		const guild = guildAtual();
		if (!guild) return res.status(404).json({ sucesso: false, erro: "Servidor não encontrado" });
		const tipo = lerTipo(req.query.tipo);
		if (!tipo) return res.status(400).json({ sucesso: false, erro: "Tipo de proteção inválido" });
		await fn(req, res, guild, tipo);
	} catch (erro) {
		console.error("[PROTEÇÃO-DISCONNECT] Erro na rota:", erro);
		res.status(500).json({ sucesso: false, erro: erro.message || "Erro interno do servidor" });
	}
};

function serializar(doc) {
	return {
		ativo: !!doc.ativo,
		avisos: {
			ativo: doc.avisos?.ativo !== false,
			maximo: doc.avisos?.maximo ?? 1,
			expira_minutos: minutosParaExpirar(doc.avisos),
		},
		cargos_mantidos: [...(doc.cargos_mantidos || [])],
		whitelist: {
			usuarios: [...(doc.whitelist?.usuarios || [])],
			cargos: [...(doc.whitelist?.cargos || [])],
		},
		canais_ignorados: [...(doc.canais_ignorados || [])],
	};
}

async function montarResposta(guild, doc, tipo) {
	const config = serializar(doc);
	const avisos = await TIPOS[tipo].avisos
		.find({ guildID: guild.id, total_desconexoes: { $gt: 0 } })
		.sort({ ultimo_aviso: -1 })
		.limit(50)
		.lean();
	const expiraMs = config.avisos.expira_minutos * 60 * 1000;
	const valido = (a) => a.avisos > 0 && (!expiraMs || Date.now() - new Date(a.ultimo_aviso).getTime() <= expiraMs);
	const pessoas = new Map(
		(await infoDosIds(client, guild, [...new Set([...config.whitelist.usuarios, ...avisos.map((a) => a.userID)])])).map((p) => [p.id, p])
	);
	const totais = await TIPOS[tipo].avisos.aggregate([
		{ $match: { guildID: guild.id } },
		{ $group: { _id: null, desconexoes: { $sum: "$total_desconexoes" }, punicoes: { $sum: "$total_punicoes" } } },
	]);
	return {
		sucesso: true,
		config,
		cargos: guild.roles.cache
			.filter((r) => r.id !== guild.id && !r.managed)
			.sort((a, b) => b.position - a.position)
			.map((r) => ({ id: r.id, nome: r.name, cor: r.hexColor, membros: r.members.size })),
		canais: guild.channels.cache
			.filter((c) => [ChannelType.GuildVoice, ChannelType.GuildStageVoice, ChannelType.GuildCategory].includes(c.type))
			.sort((a, b) => a.rawPosition - b.rawPosition)
			.map((c) => ({ id: c.id, nome: c.name, tipo: c.type })),
		usuarios: config.whitelist.usuarios.map((id) => pessoas.get(id)).filter(Boolean),
		pessoas: avisos.map((a) => ({
			usuario: pessoas.get(a.userID) || { id: a.userID, nome: a.userID, avatar: null, bot: false, noServidor: false },
			avisos: valido(a) ? a.avisos : 0,
			ultimo_aviso: a.ultimo_aviso,
			total_desconexoes: a.total_desconexoes || 0,
			total_punicoes: a.total_punicoes || 0,
			ultima_punicao: a.ultima_punicao,
		})),
		estatisticas: {
			com_aviso: avisos.filter(valido).length,
			desconexoes: totais[0]?.desconexoes || 0,
			punicoes: totais[0]?.punicoes || 0,
		},
	};
}

router.get(
	"/api/protecao-disconnect/config",
	forceAuth,
	tratar(async (req, res, guild, tipo) => res.json(await montarResposta(guild, await obterDoc(guild.id, tipo), tipo)))
);

router.get(
	"/api/protecao-disconnect/usuarios",
	forceAuth,
	tratar(async (req, res, guild) => res.json({ sucesso: true, usuarios: await buscarUsuarios(client, guild, req.query.q) }))
);

router.put(
	"/api/protecao-disconnect/config",
	forceAuth,
	tratar(async (req, res, guild, tipo) => {
		const body = req.body || {};
		const doc = await obterDoc(guild.id, tipo);
		const ehCargo = (id) => guild.roles.cache.has(id);
		const ehCanal = (id) => guild.channels.cache.has(id);
		doc.ativo = !!body.ativo;
		doc.avisos = {
			ativo: body.avisos?.ativo !== false,
			maximo: inteiro(body.avisos?.maximo, 1, 1, 20),
			expira_minutos: inteiro(body.avisos?.expira_minutos, 10080, 0, 525600),
		};
		doc.cargos_mantidos = limparIds(body.cargos_mantidos).filter(ehCargo);
		doc.whitelist = {
			usuarios: limparIds(body.whitelist?.usuarios),
			cargos: limparIds(body.whitelist?.cargos).filter(ehCargo),
		};
		doc.canais_ignorados = limparIds(body.canais_ignorados).filter(ehCanal);
		await doc.save();
		invalidarConfig(tipo);
		res.json(await montarResposta(guild, doc, tipo));
	})
);

router.post(
	"/api/protecao-disconnect/avisos/zerar",
	forceAuth,
	tratar(async (req, res, guild, tipo) => {
		const { userID } = req.body || {};
		if (!ehId(userID)) return res.status(400).json({ sucesso: false, erro: "Usuário inválido" });
		await TIPOS[tipo].avisos.updateOne({ guildID: guild.id, userID }, { $set: { avisos: 0 } });
		res.json({ sucesso: true });
	})
);

module.exports = router;
