const router = require("express").Router();
const { kickconfig, kicks } = require("../../database/models/kickconfig");
const { obterConfig, cicloDoKick } = require("../../utils/limiteKicks");
const { infoDosIds } = require("../../utils/buscarUsuarios");
const { client, erro400, inteiro, tratar } = require("../utilRotas");

const paraPainel = (c) => ({
	ativo: !!c.ativo,
	limite_infinito: !!c.limite_infinito,
	avisar_dm: c.avisar_dm !== false,
	dias_reset: Number(c.dias_reset) || 0,
	cargos: (c.cargos || []).map(({ cargoID, maximo }) => ({ cargoID, maximo: Number(maximo) || 0 })),
});

const cicloJson = (c) => {
	const { inicio, fim, dias } = cicloDoKick(c);
	return { inicio: new Date(inicio), fim: fim ? new Date(fim) : null, dias };
};

function limpar(b, guild) {
	if (!b || typeof b !== "object" || !Array.isArray(b.cargos)) throw erro400("Configuração inválida.");
	const vistos = new Set();
	return {
		ativo: b.ativo === true,
		limite_infinito: b.limite_infinito === true,
		avisar_dm: b.avisar_dm !== false,
		dias_reset: inteiro(b.dias_reset, 7, 0, 365),
		cargos: b.cargos
			.filter((c) => guild.roles.cache.has(c?.cargoID) && c.cargoID !== guild.id && !vistos.has(c.cargoID) && vistos.add(c.cargoID))
			.map((c) => ({ cargoID: c.cargoID, maximo: inteiro(c.maximo, 0, 0, 9999) })),
	};
}

router.get(
	"/api/kicks/config",
	forceAuth,
	tratar("KICKS", async (req, res, guild) => {
		const config = await obterConfig(guild.id);
		res.json({ sucesso: true, config: paraPainel(config), ciclo: cicloJson(config) });
	})
);

router.put(
	"/api/kicks/config",
	forceAuth,
	tratar("KICKS", async (req, res, guild) => {
		const novo = limpar(req.body, guild);
		const config = await kickconfig.findOneAndUpdate({ guildID: guild.id }, { $set: novo }, { new: true, upsert: true, setDefaultsOnInsert: true }).lean();
		res.json({ sucesso: true, config: paraPainel(config), ciclo: cicloJson(config) });
	})
);

router.post(
	"/api/kicks/resetar",
	forceAuth,
	tratar("KICKS", async (req, res, guild) => {
		const config = await kickconfig.findOneAndUpdate({ guildID: guild.id }, { $set: { ultimo_reset: new Date() } }, { new: true, upsert: true, setDefaultsOnInsert: true }).lean();
		res.json({ sucesso: true, mensagem: "Todos voltaram para 0 kicks.", ciclo: cicloJson(config) });
	})
);

router.get(
	"/api/kicks/lista",
	forceAuth,
	tratar("KICKS", async (req, res, guild) => {
		const pagina = inteiro(req.query.page, 1, 1, 100000);
		const limite = inteiro(req.query.limit, 10, 1, 50);
		const filtro = { guildID: guild.id };
		const [itens, total] = await Promise.all([
			kicks.find(filtro).sort({ data: -1 }).skip((pagina - 1) * limite).limit(limite).lean(),
			kicks.countDocuments(filtro),
		]);
		const pessoas = new Map((await infoDosIds(client, guild, [...new Set(itens.flatMap((k) => [k.executorID, k.membroID]))])).map((p) => [p.id, p]));
		res.json({
			sucesso: true,
			kicks: itens.map((k) => ({ _id: k._id, motivo: k.motivo, data: k.data, membro: pessoas.get(k.membroID) || { id: k.membroID, nome: k.membroID, avatar: null }, executor: pessoas.get(k.executorID) || { id: k.executorID, nome: k.executorID, avatar: null } })),
			paginacao: { pagina_atual: pagina, total_paginas: Math.max(1, Math.ceil(total / limite)), total_items: total },
		});
	})
);

module.exports = router;
