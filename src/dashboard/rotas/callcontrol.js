const router = require("express").Router();
const client = require("../../index");
const { ChannelType } = require("discord.js");
const { callcontrolconfig, callcontrol } = require("../../database/models/callcontrolconfig");
const { invalidarConfigCallControl } = require("../../utils/callcontrol");

const ehId = (v) => typeof v === "string" && /^\d{17,20}$/.test(v);
const ids = (lista, existe) =>
	[...new Set((Array.isArray(lista) ? lista : []).filter(ehId))].filter(existe);
const num = (v, min, max, padrao) => {
	const n = Number(v);
	return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : padrao;
};

function serializarConfig(doc) {
	return {
		ativo: !!doc.ativo,
		categorias_calls_publicas: doc.categorias_calls_publicas || [],
		cargos_perms_invadir: doc.cargos_perms_invadir || [],
		limite_call_padrao: doc.limite_call_padrao ?? 5,
		intervalo_limpeza_min: doc.intervalo_limpeza_min ?? 30,
	};
}

async function montarResposta(guild, doc) {
	const config = serializarConfig(doc);
	const cargos = guild.roles.cache
		.filter((r) => r.id !== guild.id && !r.managed)
		.sort((a, b) => b.position - a.position)
		.map((r) => ({ id: r.id, nome: r.name, cor: r.hexColor, membros: r.members.size }));
	const vozPorCategoria = (id) =>
		guild.channels.cache.filter((c) => c.parentId === id && c.type === ChannelType.GuildVoice);
	const categorias = guild.channels.cache
		.filter((c) => c.type === ChannelType.GuildCategory)
		.sort((a, b) => a.rawPosition - b.rawPosition)
		.map((c) => ({ id: c.id, nome: c.name, tipo: c.type, canais_voz: vozPorCategoria(c.id).size }));

	const registros = await callcontrol.find({ guildID: guild.id, call_ativa: true }).lean();
	const calls = registros
		.map((r) => {
			const canal = guild.channels.cache.get(r.callID);
			if (!canal) return null;
			const dono = guild.members.cache.get(r.dono_call);
			return {
				id: r.callID,
				nome: canal.name,
				dono: dono ? dono.displayName : r.dono_call,
				dono_avatar: dono?.displayAvatarURL({ size: 64 }) || null,
				membros: canal.members.filter((m) => !m.user.bot).size,
				limite: canal.userLimit || 0,
				trancada: !!r.protecao_call,
				permitidos: (r.usuarios_permitidos || []).length,
				bloqueados: (r.usuarios_bloqueados || []).length,
				status: r.status_call || "",
				desde: r.criada,
			};
		})
		.filter(Boolean);

	const canaisGerenciados = config.categorias_calls_publicas.reduce(
		(total, id) => total + vozPorCategoria(id).size,
		0
	);
	return {
		sucesso: true,
		config,
		cargos,
		categorias,
		calls,
		estatisticas: {
			canais_gerenciados: canaisGerenciados,
			calls_ativas: calls.length,
			trancadas: calls.filter((c) => c.trancada).length,
			pessoas_em_call: calls.reduce((t, c) => t + c.membros, 0),
		},
	};
}

async function obterDoc(guildID) {
	return (
		(await callcontrolconfig.findOne({ guildID })) || callcontrolconfig.create({ guildID })
	);
}

router.get("/api/callcontrol/config", forceAuth, async (req, res) => {
	try {
		const guild = client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!guild) return res.status(404).json({ sucesso: false, erro: "Servidor não encontrado" });
		res.json(await montarResposta(guild, await obterDoc(guild.id)));
	} catch (error) {
		console.error("[CALLCONTROL] Erro ao buscar config:", error);
		res.status(500).json({ sucesso: false, erro: "Erro interno do servidor" });
	}
});

router.put("/api/callcontrol/config", forceAuth, async (req, res) => {
	try {
		const guild = client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!guild) return res.status(404).json({ sucesso: false, erro: "Servidor não encontrado" });
		const body = req.body || {};
		const ehCategoria = (id) => guild.channels.cache.get(id)?.type === ChannelType.GuildCategory;
		const doc = await obterDoc(guild.id);
		doc.ativo = !!body.ativo;
		doc.categorias_calls_publicas = ids(body.categorias_calls_publicas, ehCategoria);
		doc.cargos_perms_invadir = ids(body.cargos_perms_invadir, (id) => guild.roles.cache.has(id));
		doc.limite_call_padrao = num(body.limite_call_padrao, 0, 99, 5);
		doc.intervalo_limpeza_min = num(body.intervalo_limpeza_min, 0, 1440, 30);
		await doc.save();
		invalidarConfigCallControl(guild.id);
		res.json(await montarResposta(guild, doc));
	} catch (error) {
		console.error("[CALLCONTROL] Erro ao salvar config:", error);
		res.status(500).json({ sucesso: false, erro: "Erro ao salvar configurações" });
	}
});

module.exports = router;
