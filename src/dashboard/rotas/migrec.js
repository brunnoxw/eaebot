const router = require("express").Router();
const { ChannelType } = require("discord.js");
const { migrecconfig, migracoes, recrutadores } = require("../../database/models/migrec");
const { ticketconfig } = require("../../database/models/tickets");
const { DEFS, encerrarMigracao, metasDe, paineisDe, publicarPaineis } = require("../../eventos/eventosMigRec");
const V2 = require("../../utils/mensagensV2");
const { apagarPainel } = require("../../utils/painelFixo");
const { infoDosIds } = require("../../utils/buscarUsuarios");
const { forceAuth } = require("../rbac");
const { client, tratar, erro400, cargosDe, idOuVazio, inteiro, infoPrevia } = require("../utilRotas");

const obter = async (guildID) => (await migrecconfig.findOne({ guildID })) || migrecconfig.create({ guildID });
const PAINEIS = ["junto", "migracao", "recrutamento"];
const MENSAGENS = ["aprovada", "link", "boas_migrado", "boas_recrutado"];

function mensagem(chave, v) {
	if (v == null) return null;
	try {
		return V2.sanitizar(v, DEFS[chave]);
	} catch (e) {
		throw erro400(`${DEFS[chave].nome}: ${e.message}`);
	}
}

const ehId = (v) => /^[a-f0-9]{24}$/.test(String(v));

async function resposta(guild, doc) {
	const c = doc.toObject ? doc.toObject() : doc;
	const [lista, recs, tcfg] = await Promise.all([
		migracoes.find({ guildID: guild.id }).sort({ createdAt: -1 }).limit(100).lean(),
		recrutadores.find({ guildID: guild.id }).lean(),
		ticketconfig.findOne({ guildID: guild.id }).lean(),
	]);
	recs.sort((a, b) => b.recrutados.length - a.recrutados.length);
	const ids = [...new Set([...lista.flatMap((m) => [m.liderID, m.aprovadoPor].filter(Boolean)), ...recs.map((r) => r.userID)])];
	const pessoas = new Map((await infoDosIds(client, guild, ids)).map((p) => [p.id, p]));
	const pessoa = (id) => (id ? pessoas.get(id) || { id, nome: id, avatar: null, bot: false, noServidor: false } : null);
	const categoriasMig = (tcfg?.categorias || []).filter((k) => k.tipo === "migracao").map((k) => ({ id: k.id, nome: k.nome }));
	const mes = new Date();
	mes.setDate(1);
	mes.setHours(0, 0, 0, 0);
	return {
		sucesso: true,
		config: {
			canal_logs: c.canal_logs || "",
			migracao: {
				ativo: !!c.migracao?.ativo,
				cargos: c.migracao?.cargos || [],
				canal_convite: c.migracao?.canal_convite || "",
				validade_horas: c.migracao?.validade_horas ?? 24,
				margem: c.migracao?.margem ?? 5,
				canal_boas: c.migracao?.canal_boas || "",
			},
			recrutamento: {
				ativo: !!c.recrutamento?.ativo,
				cargos_recrutadores: c.recrutamento?.cargos_recrutadores || [],
				cargos_recrutado: c.recrutamento?.cargos_recrutado || [],
				canal_convite: c.recrutamento?.canal_convite || "",
				metas: metasDe(c).map((m) => ({ quantidade: m.quantidade, cargo: m.cargo })),
				idade_minima_dias: c.recrutamento?.idade_minima_dias ?? 0,
				descontar_saidas: !!c.recrutamento?.descontar_saidas,
				canal_boas: c.recrutamento?.canal_boas || "",
			},
			painel: {
				modo: c.painel?.modo || "junto",
				...Object.fromEntries(PAINEIS.map((k) => [k, { canal: c.painel?.[k]?.canal || "", mensagem: c.painel?.[k]?.mensagem ?? null }])),
			},
			mensagens: Object.fromEntries(MENSAGENS.map((k) => [k, c.mensagens?.[k] ?? null])),
		},
		publicados: paineisDe(c).filter((k) => c.painel?.[k]?.message_id),
		mensagens: Object.fromEntries(Object.entries(DEFS).map(([k, d]) => [k, V2.definicaoParaApi(k, d)])),
		previa: await infoPrevia(),
		tickets: { ativo: !!tcfg?.ativo, categorias_migracao: categoriasMig },
		estatisticas: {
			andamento: lista.filter((m) => m.status === "pendente" || m.status === "aprovada").length,
			migracoes_mes: lista.filter((m) => m.status === "concluida" && new Date(m.updatedAt) >= mes).length,
			migrados: lista.reduce((s, m) => s + m.entraram.length, 0),
			recrutados: recs.reduce((s, r) => s + r.recrutados.length, 0),
			recrutados_mes: recs.reduce((s, r) => s + r.recrutados.filter((x) => new Date(x.em) >= mes).length, 0),
		},
		migracoes: lista.map((m) => ({
			id: String(m._id),
			numero: m.numero,
			status: m.status,
			lider: pessoa(m.liderID),
			aprovado_por: pessoa(m.aprovadoPor),
			origem: m.origem,
			quantidade: m.quantidade,
			motivo: m.motivo,
			entraram: m.entraram.length,
			convite: m.status === "aprovada" ? m.convite : "",
			expira: m.expiraEm,
			criado: m.createdAt,
			link: `https://discord.com/channels/${guild.id}/${m.threadId}`,
		})),
		recrutadores: recs.map((r) => ({
			usuario: pessoa(r.userID),
			total: r.recrutados.length,
			no_servidor: r.recrutados.filter((x) => guild.members.cache.has(x.userID)).length,
			mes: r.recrutados.filter((x) => new Date(x.em) >= mes).length,
			convite: r.convite,
			meta_batida: !!r.metaBatida,
		})),
		cargos: cargosDe(guild),
		canais: guild.channels.cache
			.filter((ch) => [ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(ch.type))
			.sort((a, b) => a.rawPosition - b.rawPosition)
			.map((ch) => ({ id: ch.id, nome: ch.name, tipo: ch.type })),
	};
}

router.get("/api/migrec/config", forceAuth, tratar("MIG&REC", async (req, res, guild) => res.json(await resposta(guild, await obter(guild.id)))));

router.put(
	"/api/migrec/config",
	forceAuth,
	tratar("MIG&REC", async (req, res, guild) => {
		const b = req.body || {};
		const ehCargo = (x) => guild.roles.cache.has(x);
		const ehCanal = (x) => guild.channels.cache.get(x)?.isTextBased();
		const cargos = (l) => (Array.isArray(l) ? l : []).filter((x) => idOuVazio(x, ehCargo)).slice(0, 10);
		const doc = await obter(guild.id);
		doc.canal_logs = idOuVazio(b.canal_logs, ehCanal);
		doc.migracao = {
			ativo: !!b.migracao?.ativo,
			cargos: cargos(b.migracao?.cargos),
			canal_convite: idOuVazio(b.migracao?.canal_convite, ehCanal),
			validade_horas: inteiro(b.migracao?.validade_horas, 24, 1, 168),
			margem: inteiro(b.migracao?.margem, 5, 0, 50),
			canal_boas: idOuVazio(b.migracao?.canal_boas, ehCanal),
		};
		doc.recrutamento = {
			ativo: !!b.recrutamento?.ativo,
			cargos_recrutadores: cargos(b.recrutamento?.cargos_recrutadores),
			cargos_recrutado: cargos(b.recrutamento?.cargos_recrutado),
			canal_convite: idOuVazio(b.recrutamento?.canal_convite, ehCanal),
			meta: 0,
			cargo_meta: "",
			metas: (Array.isArray(b.recrutamento?.metas) ? b.recrutamento.metas : [])
				.slice(0, 20)
				.map((m, i) => {
					const cargo = guild.roles.cache.get(idOuVazio(m?.cargo));
					if (!cargo) throw erro400(`Meta ${i + 1}: escolha o cargo de recompensa.`);
					if (!cargo.editable) throw erro400(`O cargo ${cargo.name} está acima do cargo do bot; suba o cargo do bot.`);
					return { quantidade: inteiro(m.quantidade, 1, 1, 10000), cargo: cargo.id };
				})
				.sort((x, y) => x.quantidade - y.quantidade),
			idade_minima_dias: inteiro(b.recrutamento?.idade_minima_dias, 0, 0, 365),
			descontar_saidas: !!b.recrutamento?.descontar_saidas,
			canal_boas: idOuVazio(b.recrutamento?.canal_boas, ehCanal),
		};
		const antes = doc.painel?.toObject?.() || doc.painel || {};
		const painel = { modo: b.painel?.modo === "separado" ? "separado" : "junto" };
		for (const k of PAINEIS) painel[k] = { canal: idOuVazio(b.painel?.[k]?.canal, ehCanal), message_id: "", mensagem: mensagem(k, b.painel?.[k]?.mensagem) };
		const apagar = [];
		for (const k of PAINEIS) {
			const velha = antes[k];
			if (!velha?.message_id) continue;
			if (paineisDe({ painel }).includes(k) && velha.canal === painel[k].canal) painel[k].message_id = velha.message_id;
			else apagar.push({ canal: velha.canal, message_id: velha.message_id });
		}
		doc.painel = painel;
		doc.mensagens = Object.fromEntries(MENSAGENS.map((k) => [k, mensagem(k, b.mensagens?.[k])]));
		if (doc.recrutamento.ativo && !doc.recrutamento.cargos_recrutadores.length) throw erro400("Escolha quem pode recrutar (cargos de recrutador).");
		doc.markModified("migracao");
		doc.markModified("recrutamento");
		doc.markModified("painel");
		doc.markModified("mensagens");
		await doc.save();
		for (const p of apagar) await apagarPainel(guild, p);
		res.json(await resposta(guild, doc));
	})
);

router.post(
	"/api/migrec/painel",
	forceAuth,
	tratar("MIG&REC", async (req, res, guild) => {
		await publicarPaineis(guild).catch((e) => {
			throw erro400(e.message);
		});
		res.json(await resposta(guild, await obter(guild.id)));
	})
);

router.post(
	"/api/migrec/categoria",
	forceAuth,
	tratar("MIG&REC", async (req, res, guild) => {
		const tcfg = (await ticketconfig.findOne({ guildID: guild.id })) || (await ticketconfig.create({ guildID: guild.id }));
		if (!tcfg.categorias.some((k) => k.tipo === "migracao")) {
			tcfg.categorias.push({
				id: "migracao",
				nome: "Migração",
				descricao: "Trazer seu grupo de outro servidor",
				emoji: "🚚",
				tipo: "migracao",
				perguntas: [
					{ id: "origem", label: "Servidor de origem (nome ou convite)", placeholder: "Ex.: Servidor X · discord.gg/abc", paragrafo: false, obrigatorio: true, max: 200 },
					{ id: "quantidade", label: "Quantas pessoas vêm com você?", placeholder: "Ex.: 25", paragrafo: false, obrigatorio: true, max: 20 },
					{ id: "motivo", label: "Por que querem migrar?", placeholder: "Conte um pouco sobre o grupo", paragrafo: true, obrigatorio: false, max: 1000 },
				],
			});
			tcfg.markModified("categorias");
			await tcfg.save();
		}
		res.json(await resposta(guild, await obter(guild.id)));
	})
);

router.post(
	"/api/migrec/migracoes/:id/encerrar",
	forceAuth,
	tratar("MIG&REC", async (req, res, guild) => {
		if (!ehId(req.params.id)) throw erro400("ID inválido.");
		const mig = await migracoes.findOne({ _id: req.params.id, guildID: guild.id });
		if (!mig || !["pendente", "aprovada"].includes(mig.status)) throw erro400("Migração não encontrada ou já encerrada.", 404);
		await encerrarMigracao(guild, mig, req.user.id, mig.status === "pendente" ? "recusada" : "concluida");
		res.json(await resposta(guild, await obter(guild.id)));
	})
);

router.delete(
	"/api/migrec/recrutadores/:userID/link",
	forceAuth,
	tratar("MIG&REC", async (req, res, guild) => {
		const id = idOuVazio(req.params.userID);
		const rec = id ? await recrutadores.findOne({ guildID: guild.id, userID: id }) : null;
		if (!rec) throw erro400("Recrutador não encontrado.", 404);
		if (rec.convite) {
			const inv = await guild.invites.fetch(rec.convite).catch(() => null);
			await inv?.delete("Link de recrutamento resetado pela Dashboard").catch(() => {});
		}
		rec.convite = "";
		rec.usos = 0;
		await rec.save();
		res.json(await resposta(guild, await obter(guild.id)));
	})
);

module.exports = router;
