const router = require("express").Router();
const { boasvindas } = require("../../database/models/boasvindas");
const { DEFS, montar, gerarCard, varsDe } = require("../../eventos/eventosBoasVindas");
const V2 = require("../../utils/mensagensV2");
const { limparVisualBoasVindas: limparCard } = require("../../utils/visualCard");
const { carregarImagem } = require("../../utils/cardsCanvas");
const { forceAuth } = require("../rbac");
const { tratar, erro400, canaisDe, idOuVazio, inteiro, infoPrevia } = require("../utilRotas");

const AVISO_FUNDO = "Não consegui abrir a imagem de fundo. Use um link https direto para um PNG, JPG ou WebP.";
const TIPOS = ["entrada", "dm", "saida"];
const obter = async (guildID) => (await boasvindas.findOne({ guildID })) || boasvindas.create({ guildID });

function limparMensagem(tipo, v) {
	if (v == null) return null;
	try {
		return V2.sanitizar(v, DEFS[tipo]);
	} catch (e) {
		throw erro400(`${DEFS[tipo].nome}: ${e.message}`);
	}
}

async function resposta(guild, doc) {
	const c = doc.toObject ? doc.toObject() : doc;
	return {
		sucesso: true,
		config: {
			ignorar_bots: c.ignorar_bots !== false,
			entrada: { ativo: !!c.entrada?.ativo, canal: c.entrada?.canal || "", mensagem: c.entrada?.mensagem ?? null, apagar_apos: c.entrada?.apagar_apos || 0, card: limparCard(c.entrada?.card) },
			dm: { ativo: !!c.dm?.ativo, mensagem: c.dm?.mensagem ?? null },
			saida: { ativo: !!c.saida?.ativo, canal: c.saida?.canal || "", mensagem: c.saida?.mensagem ?? null, card: limparCard(c.saida?.card) },
		},
		estatisticas: c.estatisticas || { entradas: 0, saidas: 0 },
		mensagens: Object.fromEntries(TIPOS.map((t) => [t, V2.definicaoParaApi(t, DEFS[t])])),
		canais: canaisDe(guild),
		previa: await infoPrevia(),
	};
}

router.get("/api/boasvindas/config", forceAuth, tratar("BOAS-VINDAS", async (req, res, guild) => res.json(await resposta(guild, await obter(guild.id)))));

router.put(
	"/api/boasvindas/config",
	forceAuth,
	tratar("BOAS-VINDAS", async (req, res, guild) => {
		const b = req.body || {};
		const canal = (id) => idOuVazio(id, (x) => guild.channels.cache.get(x)?.isTextBased());
		const doc = await obter(guild.id);
		doc.ignorar_bots = b.ignorar_bots !== false;
		doc.entrada = {
			ativo: !!b.entrada?.ativo,
			canal: canal(b.entrada?.canal),
			mensagem: limparMensagem("entrada", b.entrada?.mensagem),
			apagar_apos: inteiro(b.entrada?.apagar_apos, 0, 0, 86400),
			card: limparCard(b.entrada?.card),
		};
		doc.dm = { ativo: !!b.dm?.ativo, mensagem: limparMensagem("dm", b.dm?.mensagem) };
		doc.saida = {
			ativo: !!b.saida?.ativo,
			canal: canal(b.saida?.canal),
			mensagem: limparMensagem("saida", b.saida?.mensagem),
			card: limparCard(b.saida?.card),
		};
		if (doc.entrada.ativo && !doc.entrada.canal) throw erro400("Escolha o canal da mensagem de entrada.");
		if (doc.saida.ativo && !doc.saida.canal) throw erro400("Escolha o canal da mensagem de saída.");
		doc.markModified("entrada");
		doc.markModified("dm");
		doc.markModified("saida");
		await doc.save();
		res.json(await resposta(guild, doc));
	})
);

router.post(
	"/api/boasvindas/card",
	forceAuth,
	tratar("BOAS-VINDAS", async (req, res, guild) => {
		const tipo = req.body?.tipo === "saida" ? "saida" : "entrada";
		const membro = await guild.members.fetch(req.user.id).catch(() => null);
		const user = membro?.user || (await guild.client.users.fetch(req.user.id));
		const vars = membro ? await varsDe(membro) : { ...V2.varsServidor(guild), ...V2.varsUsuario(user, null) };
		const card = limparCard(req.body?.card);
		const buffer = await gerarCard(card, tipo, vars);
		const aviso = card.fundo_tipo === "imagem" && !(await carregarImagem(card.fundo)) ? AVISO_FUNDO : null;
		res.json({ sucesso: true, aviso, imagem: `data:image/png;base64,${buffer.toString("base64")}` });
	})
);

router.post(
	"/api/boasvindas/testar",
	forceAuth,
	tratar("BOAS-VINDAS", async (req, res, guild) => {
		const tipo = TIPOS.includes(req.body?.tipo) ? req.body.tipo : "entrada";
		const cfg = (await obter(guild.id)).toObject();
		const membro = await guild.members.fetch(req.user.id).catch(() => null);
		if (!membro) throw erro400("Você precisa estar no servidor para testar.");
		const payload = await montar(tipo, cfg, membro, membro.user);
		if (tipo === "dm") {
			await membro.send(payload).catch(() => {
				throw erro400("Não consegui te mandar DM (DM fechada?).");
			});
		} else {
			const canal = guild.channels.cache.get(cfg[tipo]?.canal);
			if (!canal?.isTextBased()) throw erro400("Salve um canal válido antes de testar.");
			await canal.send(payload);
		}
		res.json({ sucesso: true });
	})
);

module.exports = router;
