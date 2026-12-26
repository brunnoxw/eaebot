const router = require("express").Router();
const { ChannelType } = require("discord.js");
const { unmuteconfig } = require("../../database/models/unmute");
const { DEFS, invalidar, pendencia, publicar } = require("../../eventos/eventosUnmute");
const V2 = require("../../utils/mensagensV2");
const { apagarPainel } = require("../../utils/painelFixo");
const { forceAuth } = require("../rbac");
const { tratar, erro400, cargosDe, canaisDe, idOuVazio, inteiro, infoPrevia } = require("../utilRotas");

const MAX_MINUTOS = 525600;
const CANAIS_PAINEL = [ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildVoice];

const obter = async (guildID) => (await unmuteconfig.findOne({ guildID })) || unmuteconfig.create({ guildID });

function mensagemPainel(v) {
	if (v == null) return null;
	try {
		return V2.sanitizar(v, DEFS.painel);
	} catch (e) {
		throw erro400(`${DEFS.painel.nome}: ${e.message}`);
	}
}

async function resposta(guild, doc) {
	const c = doc.toObject();
	return {
		sucesso: true,
		config: {
			ativo: !!c.ativo,
			cooldown_minutos: c.cooldown_minutos ?? 10,
			canal_voz: c.canal_voz || "",
			remover_ensurdecido: c.remover_ensurdecido !== false,
			avisar_dm: c.avisar_dm !== false,
			cargos_permitidos: c.cargos_permitidos || [],
			cargos_bloqueados: c.cargos_bloqueados || [],
			canal_logs: c.canal_logs || "",
			painel: { canal: c.painel?.canal || "", mensagem: c.painel?.mensagem ?? null },
		},
		painel_publicado: !!c.painel?.message_id,
		mensagem: V2.definicaoParaApi("unmute_painel", DEFS.painel),
		cargos: cargosDe(guild),
		canais: canaisDe(guild, CANAIS_PAINEL),
		previa: await infoPrevia(),
	};
}

router.get("/api/unmute/config", forceAuth, tratar("UNMUTE", async (_req, res, guild) => res.json(await resposta(guild, await obter(guild.id)))));

router.put(
	"/api/unmute/config",
	forceAuth,
	tratar("UNMUTE", async (req, res, guild) => {
		const b = req.body || {};
		const tipoDe = (id) => guild.channels.cache.get(id)?.type;
		const cargos = (lista) => [...new Set(Array.isArray(lista) ? lista : [])].filter((id) => idOuVazio(id, (x) => guild.roles.cache.has(x))).slice(0, 50);
		const doc = await obter(guild.id);
		doc.ativo = !!b.ativo;
		doc.cooldown_minutos = inteiro(b.cooldown_minutos, 10, 0, MAX_MINUTOS);
		doc.canal_voz = idOuVazio(b.canal_voz, (id) => tipoDe(id) === ChannelType.GuildVoice);
		doc.remover_ensurdecido = b.remover_ensurdecido !== false;
		doc.avisar_dm = b.avisar_dm !== false;
		doc.cargos_permitidos = cargos(b.cargos_permitidos);
		doc.cargos_bloqueados = cargos(b.cargos_bloqueados);
		doc.canal_logs = idOuVazio(b.canal_logs, (id) => guild.channels.cache.get(id)?.isTextBased());

		const canal = idOuVazio(b.painel?.canal, (id) => CANAIS_PAINEL.includes(tipoDe(id)));
		const antigo = canal !== (doc.painel?.canal || "") ? { canal: doc.painel?.canal, message_id: doc.painel?.message_id } : null;
		doc.painel = { canal, message_id: antigo ? "" : doc.painel?.message_id || "", mensagem: mensagemPainel(b.painel?.mensagem) };
		doc.markModified("painel");

		const falta = doc.ativo && pendencia(doc, guild);
		if (falta) throw erro400(falta);
		await doc.save();
		invalidar();
		if (antigo) await apagarPainel(guild, antigo);
		res.json(await resposta(guild, doc));
	})
);

router.post(
	"/api/unmute/painel",
	forceAuth,
	tratar("UNMUTE", async (_req, res, guild) => {
		const msg = await publicar(guild).catch((e) => {
			throw erro400(e.message);
		});
		res.json({ sucesso: true, link: msg.url });
	})
);

module.exports = router;
