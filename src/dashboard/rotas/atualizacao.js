const router = require("express").Router();
const client = require("../../index");
const Bot = require("../../database/models/bot");
const { consultar, estado } = require("../../utils/atualizacao");
const { tratar } = require("../utilRotas");

const ESPERA_MS = 30 * 1000;
let ultimaManual = 0;

async function situacao() {
	const doc = await Bot.findOne({ botId: client.user.id }, { atualizacao: 1 }).lean();
	return { sucesso: true, ...estado, dm: doc?.atualizacao?.dm !== false };
}

router.get("/api/bot/atualizacao", forceAuth, tratar("ATUALIZAÇÃO", async (_req, res) => res.json(await situacao())));

router.post(
	"/api/bot/atualizacao/verificar",
	forceAuth,
	tratar("ATUALIZAÇÃO", async (_req, res) => {
		if (Date.now() - ultimaManual >= ESPERA_MS) {
			ultimaManual = Date.now();
			await consultar();
		}
		res.json(await situacao());
	})
);

router.put(
	"/api/bot/atualizacao",
	forceAuth,
	tratar("ATUALIZAÇÃO", async (req, res) => {
		await Bot.updateOne({ botId: client.user.id }, { $set: { "atualizacao.dm": req.body?.dm === true } });
		res.json(await situacao());
	})
);

module.exports = router;
