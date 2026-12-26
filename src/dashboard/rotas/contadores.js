const router = require("express").Router();
const { ChannelType, PermissionFlagsBits } = require("discord.js");
const { TIPOS, atualizar, obter, nomeDe } = require("../../eventos/eventosContador");
const { forceAuth } = require("../rbac");
const { tratar, erro400, cargosDe, idOuVazio, inteiro, texto } = require("../utilRotas");

const TIPOS_CANAL = [ChannelType.GuildVoice, ChannelType.GuildStageVoice, ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildCategory];

function resposta(guild, doc) {
	const c = doc.toObject ? doc.toObject() : doc;
	return {
		sucesso: true,
		config: {
			ativo: !!c.ativo,
			intervalo_min: c.intervalo_min ?? 10,
			contadores: (c.contadores || []).map((k) => ({ id: k.id, ativo: k.ativo !== false, canal: k.canal, tipo: k.tipo, cargo: k.cargo || "", formato: k.formato })),
		},
		previa: Object.fromEntries((c.contadores || []).map((k) => [k.id, { nome: nomeDe(guild, k), ultima_troca: k.ultima_troca }])),
		tipos: Object.entries(TIPOS).map(([id, t]) => ({ id, label: t.label, valor: id === "cargo" ? null : t.calc(guild, {}) })),
		canais: guild.channels.cache
			.filter((ch) => TIPOS_CANAL.includes(ch.type))
			.sort((a, b) => a.rawPosition - b.rawPosition)
			.map((ch) => ({ id: ch.id, nome: ch.name, tipo: ch.type })),
		cargos: cargosDe(guild),
	};
}

router.get("/api/contadores/config", forceAuth, tratar("CONTADORES", async (req, res, guild) => res.json(resposta(guild, await obter(guild)))));

router.put(
	"/api/contadores/config",
	forceAuth,
	tratar("CONTADORES", async (req, res, guild) => {
		const b = req.body || {};
		const doc = await obter(guild);
		const vistos = new Set();
		doc.ativo = !!b.ativo;
		doc.intervalo_min = inteiro(b.intervalo_min, 10, 5, 1440);
		const antigos = new Map(doc.contadores.map((c) => [c.id, c]));
		doc.contadores = (Array.isArray(b.contadores) ? b.contadores : []).slice(0, 15).map((c, i) => {
			let id = String(c?.id || "").replace(/[^a-z0-9_]/gi, "").slice(0, 24) || `c${Date.now().toString(36)}${i}`;
			while (vistos.has(id)) id = `${id}_${i}`;
			vistos.add(id);
			const tipo = Object.hasOwn(TIPOS, c.tipo) ? c.tipo : "membros";
			const formato = texto(c.formato, 90, "{valor}").trim() || "{valor}";
			if (!formato.includes("{valor}")) throw erro400(`O formato do contador ${i + 1} precisa ter {valor}.`);
			if (tipo === "cargo" && !idOuVazio(c.cargo, (x) => guild.roles.cache.has(x))) throw erro400(`Escolha o cargo do contador ${i + 1}.`);
			return {
				id,
				ativo: c.ativo !== false,
				canal: idOuVazio(c.canal, (x) => TIPOS_CANAL.includes(guild.channels.cache.get(x)?.type)),
				tipo,
				cargo: tipo === "cargo" ? c.cargo : "",
				formato,
				ultimo_valor: antigos.get(id)?.ultimo_valor || "",
				ultima_troca: antigos.get(id)?.ultima_troca || null,
			};
		});
		doc.markModified("contadores");
		await doc.save();
		res.json(resposta(guild, doc));
	})
);

router.post(
	"/api/contadores/criar-canal",
	forceAuth,
	tratar("CONTADORES", async (req, res, guild) => {
		const categoria = idOuVazio(req.body?.categoria, (x) => guild.channels.cache.get(x)?.type === ChannelType.GuildCategory);
		const nome = texto(req.body?.nome, 90, "Contador").trim() || "Contador";
		const canal = await guild.channels.create({
			name: nome,
			type: ChannelType.GuildVoice,
			parent: categoria || undefined,
			permissionOverwrites: [{ id: guild.id, deny: [PermissionFlagsBits.Connect] }],
			reason: "Canal de contador (Dashboard)",
		});
		res.json({ sucesso: true, canal: { id: canal.id, nome: canal.name, tipo: canal.type } });
	})
);

router.post(
	"/api/contadores/atualizar",
	forceAuth,
	tratar("CONTADORES", async (req, res, guild) => {
		const feitos = await atualizar(guild, { forcar: true });
		res.json({ ...resposta(guild, await obter(guild)), atualizados: feitos.length });
	})
);

module.exports = router;
