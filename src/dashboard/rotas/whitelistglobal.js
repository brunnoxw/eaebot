const router = require("express").Router();
const client = require("../../index");
const { whitelistglobal } = require("../../database/models/whitelistglobal");
const { buscarUsuarios, infoDosIds, limparIds } = require("../../utils/buscarUsuarios");
const { SISTEMAS, CHAVES, normalizar, invalidar } = require("../../utils/whitelistGlobal");
const { forceAuth } = require("../rbac");

const guildAtual = () => client.guilds.cache.get(process.env.ID_SERVIDOR);

const tratar = (fn) => async (req, res) => {
	try {
		const guild = guildAtual();
		if (!guild) return res.status(404).json({ sucesso: false, erro: "Servidor não encontrado" });
		await fn(req, res, guild);
	} catch (erro) {
		console.error("[WHITELIST GLOBAL] Erro na rota:", erro);
		res.status(500).json({ sucesso: false, erro: erro.message || "Erro interno do servidor" });
	}
};

async function montarResposta(guild, doc) {
	const config = normalizar(doc);
	return {
		sucesso: true,
		config: { ...config, sistemas: config.sistemas ?? [...CHAVES] },
		todos_sistemas: config.sistemas === null,
		sistemas: CHAVES.map((key) => ({ key, ...SISTEMAS[key] })),
		usuarios: await infoDosIds(client, guild, config.usuarios),
		cargos: guild.roles.cache
			.filter((r) => r.id !== guild.id && !r.managed)
			.sort((a, b) => b.position - a.position)
			.map((r) => ({ id: r.id, nome: r.name, cor: r.hexColor, membros: r.members.size })),
		atualizado_em: doc?.updatedAt || null,
		atualizado_por: doc?.atualizadoPor || null,
	};
}

router.get(
	"/api/whitelist-global/config",
	forceAuth,
	tratar(async (req, res, guild) => {
		const doc = await whitelistglobal.findOne({ guildID: guild.id }).lean();
		res.json(await montarResposta(guild, doc));
	})
);

router.get(
	"/api/whitelist-global/usuarios",
	forceAuth,
	tratar(async (req, res, guild) => res.json({ sucesso: true, usuarios: await buscarUsuarios(client, guild, req.query.q) }))
);

router.put(
	"/api/whitelist-global/config",
	forceAuth,
	tratar(async (req, res, guild) => {
		const body = req.body || {};
		const sistemas = Array.isArray(body.sistemas) ? [...new Set(body.sistemas.filter((s) => CHAVES.includes(s)))] : null;
		const doc = await whitelistglobal.findOneAndUpdate(
			{ guildID: guild.id },
			{
				$set: {
					ativo: body.ativo !== false,
					usuarios: limparIds(body.usuarios).slice(0, 500),
					cargos: limparIds(body.cargos)
						.filter((id) => guild.roles.cache.has(id))
						.slice(0, 250),
					sistemas: !sistemas || sistemas.length === CHAVES.length ? null : sistemas,
					atualizadoPor: req.user?.id || null,
				},
			},
			{ upsert: true, new: true }
		).lean();
		invalidar(guild.id);
		res.json(await montarResposta(guild, doc));
	})
);

module.exports = router;
