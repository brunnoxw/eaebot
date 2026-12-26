const router = require("express").Router();
const { movchatconfig, movchatcontagem } = require("../../database/models/movchat");
const { periodoAtual, invalidar } = require("../../eventos/eventosMovChat");
const { infoDosIds } = require("../../utils/buscarUsuarios");
const { forceAuth } = require("../rbac");
const { client, tratar, erro400, canaisDe, cargosDe, idOuVazio, inteiro } = require("../utilRotas");

const obter = async (guildID) => (await movchatconfig.findOne({ guildID })) || movchatconfig.create({ guildID });
const PERIODO = /^(total|\d{4}-\d{2})$/;

async function resposta(guild, doc, periodo) {
	const c = doc.toObject ? doc.toObject() : doc;
	const top = await movchatcontagem.find({ guildID: guild.id, periodo }).sort({ pontos: -1 }).limit(50).lean();
	const pessoas = new Map((await infoDosIds(client, guild, top.map((t) => t.userID))).map((p) => [p.id, p]));
	const [soma, participantes, periodos] = await Promise.all([
		movchatcontagem.aggregate([{ $match: { guildID: guild.id, periodo } }, { $group: { _id: null, n: { $sum: "$pontos" } } }]),
		movchatcontagem.countDocuments({ guildID: guild.id, periodo }),
		movchatcontagem.distinct("periodo", { guildID: guild.id }),
	]);
	return {
		sucesso: true,
		config: {
			ativo: !!c.ativo,
			canais_contam: c.canais_contam || [],
			canais_ignorados: c.canais_ignorados || [],
			cargos_contam: c.cargos_contam || [],
			cooldown_seg: c.cooldown_seg ?? 8,
			tamanho_min: c.tamanho_min ?? 3,
			ignorar_so_emoji: c.ignorar_so_emoji !== false,
			ignorar_comandos: c.ignorar_comandos !== false,
			multiplicador_fds: c.multiplicador_fds ?? 1,
			metas_mensais: !!c.metas_mensais,
			remover_anteriores: c.remover_anteriores !== false,
			recompensas: (c.recompensas || []).map((r) => ({ mensagens: r.mensagens, cargo: r.cargo })),
			canal_logs: c.canal_logs || "",
		},
		periodo,
		periodo_atual: periodoAtual(),
		periodos: periodos.filter((p) => p !== "total").sort().reverse(),
		estatisticas: { mensagens: soma[0]?.n || 0, participantes },
		ranking: top.map((t, i) => ({ posicao: i + 1, usuario: pessoas.get(t.userID) || { id: t.userID, nome: t.userID, avatar: null }, pontos: t.pontos, ultima: t.ultima })),
		canais: canaisDe(guild),
		cargos: cargosDe(guild),
	};
}

router.get(
	"/api/movchat/config",
	forceAuth,
	tratar("MOVCHAT", async (req, res, guild) => {
		const periodo = PERIODO.test(String(req.query.periodo)) ? req.query.periodo : periodoAtual();
		res.json(await resposta(guild, await obter(guild.id), periodo));
	})
);

router.put(
	"/api/movchat/config",
	forceAuth,
	tratar("MOVCHAT", async (req, res, guild) => {
		const b = req.body || {};
		const ids = (lista, existe) => (Array.isArray(lista) ? lista : []).filter((x) => idOuVazio(x, existe)).slice(0, 100);
		const ehCanal = (x) => guild.channels.cache.has(x);
		const ehCargo = (x) => guild.roles.cache.has(x);
		const doc = await obter(guild.id);
		const recompensas = (Array.isArray(b.recompensas) ? b.recompensas : [])
			.map((r) => ({ mensagens: inteiro(r?.mensagens, 0, 1, 10_000_000), cargo: idOuVazio(r?.cargo, ehCargo) }))
			.filter((r) => r.cargo)
			.slice(0, 25);
		if (new Set(recompensas.map((r) => r.mensagens)).size !== recompensas.length) throw erro400("Duas recompensas com a mesma quantidade de mensagens.");
		Object.assign(doc, {
			ativo: !!b.ativo,
			canais_contam: ids(b.canais_contam, ehCanal),
			canais_ignorados: ids(b.canais_ignorados, ehCanal),
			cargos_contam: ids(b.cargos_contam, ehCargo),
			cooldown_seg: inteiro(b.cooldown_seg, 8, 0, 3600),
			tamanho_min: inteiro(b.tamanho_min, 3, 0, 200),
			ignorar_so_emoji: b.ignorar_so_emoji !== false,
			ignorar_comandos: b.ignorar_comandos !== false,
			multiplicador_fds: inteiro(b.multiplicador_fds, 1, 1, 5),
			metas_mensais: !!b.metas_mensais,
			remover_anteriores: b.remover_anteriores !== false,
			recompensas,
			canal_logs: idOuVazio(b.canal_logs, (x) => guild.channels.cache.get(x)?.isTextBased()),
		});
		await doc.save();
		invalidar();
		res.json(await resposta(guild, doc, periodoAtual()));
	})
);

router.post(
	"/api/movchat/zerar",
	forceAuth,
	tratar("MOVCHAT", async (req, res, guild) => {
		const periodo = PERIODO.test(String(req.body?.periodo)) ? req.body.periodo : null;
		if (!periodo) throw erro400("Período inválido.");
		const filtro = { guildID: guild.id, periodo };
		if (req.body?.userID) filtro.userID = idOuVazio(req.body.userID) || "-";
		const r = await movchatcontagem.deleteMany(filtro);
		res.json({ sucesso: true, removidos: r.deletedCount });
	})
);

module.exports = router;
