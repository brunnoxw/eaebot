const router = require("express").Router();
const { ChannelType } = require("discord.js");
const { tempocall, tempocallconfig, tempocallperiodo } = require("../../database/models/tempocall");
const servico = require("../../eventos/eventosTempocall");
const R = require("../../utils/tempoCallMetas");
const V2 = require("../../utils/mensagensV2");
const { fuso } = require("../../utils/configBot");
const { cardTempoCall, carregarImagem } = require("../../utils/cardsCanvas");
const { limparVisualTempo } = require("../../utils/visualCard");
const { infoDosIds, buscarUsuarios } = require("../../utils/buscarUsuarios");
const { forceAuth } = require("../rbac");
const { client, tratar, erro400, cargosDe, idOuVazio, inteiro, texto, infoPrevia } = require("../utilRotas");

const POR_PAGINA = 15;
const um = (v, opcoes, padrao) => (opcoes.includes(v) ? v : padrao);
const obter = (guildID) => tempocallconfig.obterConfig(guildID);

function mensagem(chave, v) {
	if (v == null) return null;
	try {
		return V2.sanitizar(v, servico.DEFS[chave]);
	} catch (e) {
		throw erro400(`${servico.DEFS[chave].nome}: ${e.message}`);
	}
}

async function porDia(guildID, dias) {
	const datas = Array.from({ length: dias }, (_, i) => R.diaLocal(new Date(Date.now() - (dias - 1 - i) * R.DIA), fuso()));
	const somas = await tempocallperiodo.aggregate([
		{ $match: { guildID, periodo: { $in: datas.map((d) => `dia:${d}`) } } },
		{ $group: { _id: "$periodo", tempo: { $sum: "$tempo" }, pessoas: { $sum: { $cond: [{ $gt: ["$tempo", 0] }, 1, 0] } } } },
	]);
	const mapa = new Map(somas.map((s) => [s._id.slice(4), s]));
	return datas.map((dia) => ({ dia, horas: Number(((mapa.get(dia)?.tempo || 0) / R.HORA).toFixed(1)), pessoas: mapa.get(dia)?.pessoas || 0 }));
}

async function resposta(guild, doc) {
	const c = doc.toObject ? doc.toObject() : doc;
	const [soma] = await tempocall.aggregate([
		{ $match: { guildID: guild.id } },
		{ $group: { _id: null, pessoas: { $sum: 1 }, total: { $sum: "$tempo_total_call" }, mutado: { $sum: "$tempo_muted" } } },
	]);
	const m = c.metas || {};
	const r = c.reset_automatico || {};
	return {
		sucesso: true,
		config: {
			ativo: !!c.ativo,
			cargos: c.cargos_que_contam_tempo || [],
			categorias: c.categorias_que_contam_tempo || [],
			canais_ignorados: c.canais_ignorados || [],
			ignorar_afk: !!c.ignorar_afk,
			contar_mutado: c.contar_mutado !== false,
			contar_ensurdecido: c.contar_ensurdecido !== false,
			minimo_pessoas: c.minimo_pessoas ?? 1,
			reset: { tipo: r.ativo ? r.tipo || "" : "", dia_semana: r.dia_semana ?? 1, intervalo_dias: r.intervalo_dias ?? 7 },
			metas: {
				ativo: !!m.ativo,
				periodo: m.periodo || "semanal",
				inicio_semana: m.inicio_semana ?? 1,
				modo: m.modo || "horas",
				ao_virar: m.ao_virar || "manter",
				acumular: !!m.acumular,
				canal: m.canal || "",
				avisar_dm: !!m.avisar_dm,
				lista: (m.lista || []).map((x) => ({ nome: x.nome || "", horas: x.horas, cargo: x.cargo })),
			},
			ranking: { canal: c.rankingChannelId || "", intervalo: c.ranking_intervalo_min ?? 5 },
			mensagens: { ranking: c.ranking_mensagem ?? null, perfil: c.perfil_mensagem ?? null, meta: m.mensagem ?? null },
			visual: limparVisualTempo(c.visual),
		},
		ranking_publicado: !!c.rankingMessageId,
		estatisticas: { pessoas: soma?.pessoas || 0, em_call: servico.sessoes.size, total: soma?.total || 0, mutado: soma?.mutado || 0 },
		por_dia: await porDia(guild.id, 14),
		mensagens: Object.fromEntries(Object.entries(servico.DEFS).map(([k, d]) => [k, V2.definicaoParaApi(k, d)])),
		cargos: cargosDe(guild).map((x) => ({ ...x, acimaDoBot: !guild.roles.cache.get(x.id)?.editable })),
		canais: guild.channels.cache
			.filter((ch) => [ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildVoice, ChannelType.GuildStageVoice, ChannelType.GuildCategory].includes(ch.type))
			.sort((a, b) => a.rawPosition - b.rawPosition)
			.map((ch) => ({ id: ch.id, nome: ch.name, tipo: ch.type })),
		previa: await infoPrevia(),
	};
}

router.get("/api/tempocall/config", forceAuth, tratar("TEMPOCALL", async (req, res, guild) => res.json(await resposta(guild, await obter(guild.id)))));

router.put(
	"/api/tempocall/config",
	forceAuth,
	tratar("TEMPOCALL", async (req, res, guild) => {
		const b = req.body || {};
		const canal = (id) => guild.channels.cache.get(id);
		const ehVoz = (id) => canal(id)?.isVoiceBased();
		const ehTexto = (id) => [ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(canal(id)?.type);
		const ids = (l, existe, max) => [...new Set((Array.isArray(l) ? l : []).filter((x) => idOuVazio(x, existe)))].slice(0, max);
		const doc = await obter(guild.id);

		const m = b.metas || {};
		const vistos = new Set();
		const lista = (Array.isArray(m.lista) ? m.lista : []).slice(0, 25).map((x, i) => {
			const horas = Number(x?.horas);
			if (!Number.isFinite(horas) || horas <= 0 || horas > 100000) throw erro400(`Meta ${i + 1}: informe quantas horas são necessárias.`);
			const cargo = guild.roles.cache.get(idOuVazio(x.cargo));
			if (!cargo) throw erro400(`Meta ${i + 1}: escolha o cargo que a pessoa ganha.`);
			if (vistos.has(cargo.id)) throw erro400(`O cargo ${cargo.name} está em mais de uma meta.`);
			vistos.add(cargo.id);
			if (m.ativo && !cargo.editable) throw erro400(`O cargo ${cargo.name} está acima do cargo do bot; suba o cargo do bot.`);
			return { nome: texto(x.nome, 60).trim(), horas, cargo: cargo.id };
		});
		const horas = lista.map((x) => x.horas);
		if (new Set(horas).size !== horas.length) throw erro400("Duas metas têm a mesma quantidade de horas.");
		if (m.ativo && !lista.length) throw erro400("Crie pelo menos uma meta antes de ativar as metas.");

		const r = b.reset || {};
		const tipo = um(r.tipo, ["semanal", "intervalo"], "");
		const antes = doc.reset_automatico || {};
		const novo = {
			ativo: !!tipo,
			tipo: tipo || null,
			dia_semana: tipo === "semanal" ? inteiro(r.dia_semana, 1, 0, 6) : null,
			intervalo_dias: tipo === "intervalo" ? inteiro(r.intervalo_dias, 7, 1, 365) : null,
		};
		const mudou = !!antes.ativo !== novo.ativo || ["tipo", "dia_semana", "intervalo_dias"].some((k) => (antes[k] ?? null) !== novo[k]);

		const canalRanking = idOuVazio(b.ranking?.canal, ehTexto) || null;
		const metas = {
			ativo: !!m.ativo,
			periodo: um(m.periodo, ["semanal", "mensal", "total"], "semanal"),
			inicio_semana: inteiro(m.inicio_semana, 1, 0, 6),
			modo: um(m.modo, ["horas", "degraus"], "horas"),
			ao_virar: um(m.ao_virar, ["manter", "rebaixar", "zerar"], "manter"),
			acumular: !!m.acumular,
			canal: idOuVazio(m.canal, ehTexto),
			avisar_dm: !!m.avisar_dm,
			mensagem: mensagem("meta", b.mensagens?.meta),
			lista: lista.sort((x, y) => x.horas - y.horas),
			periodo_atual: doc.metas?.periodo_atual || "",
		};
		if (!doc.metas?.ativo || doc.metas.periodo !== metas.periodo || doc.metas.inicio_semana !== metas.inicio_semana) metas.periodo_atual = "";

		doc.set({
			ativo: !!b.ativo,
			cargos_que_contam_tempo: ids(b.cargos, (id) => guild.roles.cache.has(id), 50),
			categorias_que_contam_tempo: ids(b.categorias, (id) => canal(id)?.type === ChannelType.GuildCategory, 50),
			canais_ignorados: ids(b.canais_ignorados, ehVoz, 100),
			ignorar_afk: !!b.ignorar_afk,
			contar_mutado: b.contar_mutado !== false,
			contar_ensurdecido: b.contar_ensurdecido !== false,
			minimo_pessoas: inteiro(b.minimo_pessoas, 1, 1, 25),
			metas,
			ranking_intervalo_min: inteiro(b.ranking?.intervalo, 5, 1, 1440),
			ranking_mensagem: mensagem("ranking", b.mensagens?.ranking),
			perfil_mensagem: mensagem("perfil", b.mensagens?.perfil),
			visual: limparVisualTempo(b.visual ?? doc.visual),
		});
		if (mudou) doc.reset_automatico = { ...novo, ultimo_reset: novo.ativo ? new Date() : null };
		if (canalRanking !== (doc.rankingChannelId || null)) {
			doc.rankingChannelId = canalRanking;
			doc.rankingMessageId = null;
		}
		for (const k of ["metas", "ranking_mensagem", "perfil_mensagem", "visual"]) doc.markModified(k);
		await doc.save();
		await servico.aoSalvarConfig();
		res.json(await resposta(guild, doc));
	})
);

router.post(
	"/api/tempocall/card",
	forceAuth,
	tratar("TEMPOCALL", async (req, res, guild) => {
		const eu = await guild.members.fetch(req.user.id).catch(() => null);
		const visual = limparVisualTempo(req.body?.visual);
		const exemplo = [2.2, 0, 1.4, 3.1, 4.6, 6.2, 2.8, 1.1, 0, 2.4, 3.3, 5.1, 7.4, 2.1];
		const dias = Array.from({ length: 30 }, (_, i) => ({ dia: R.diaLocal(new Date(Date.now() - (29 - i) * R.DIA), fuso()), tempo: exemplo[(i + 12) % 14] * R.HORA }));
		const cargo = guild.roles.cache.filter((c) => c.hexColor !== "#000000" && !c.managed).first();
		const buffer = await cardTempoCall({
			visual,
			nome: eu?.displayName || "Você",
			usuario: eu?.user.username || "voce",
			avatar: eu?.displayAvatarURL({ size: 256, extension: "png", forceStatic: true }),
			servidor: guild.name,
			servidorIcone: guild.iconURL({ size: 64, extension: "png", forceStatic: true }),
			total: 142.6 * R.HORA,
			hoje: dias[29].tempo,
			semana: 18.5 * R.HORA,
			mes: 61.2 * R.HORA,
			dias,
			comparacao: [
				{ datas: servico.datasDe(visual.comparar, 0), tempo: 18.5 * R.HORA, mutado: 1.2 * R.HORA, surdo: 0.3 * R.HORA },
				{ datas: servico.datasDe(visual.comparar, 1), tempo: 14.1 * R.HORA, mutado: 2.6 * R.HORA, surdo: 0.1 * R.HORA },
			],
			sequencia: 5,
			posicao: 3,
			participantes: 128,
			vizinho: { nome: "Bia", falta: 3.1 * R.HORA },
			call: { canal: "Resenha", tempo: 1.3 * R.HORA },
			mutado: 9.4 * R.HORA,
			surdo: 1.2 * R.HORA,
			meta: { nome: "30 horas", cargo: cargo?.name || "Viciado em call", cor: cargo?.hexColor, pct: 61, falta: 11.5 * R.HORA },
		});
		const aviso = visual.fundo_tipo === "imagem" && visual.fundo && !(await carregarImagem(visual.fundo)) ? "Não consegui abrir a imagem de fundo. Use um link https direto para um PNG, JPG ou WebP." : null;
		res.json({ sucesso: true, aviso, imagem: `data:image/png;base64,${buffer.toString("base64")}` });
	})
);

router.post(
	"/api/tempocall/painel",
	forceAuth,
	tratar("TEMPOCALL", async (req, res, guild) => {
		const msg = await servico.publicarRanking(guild).catch((e) => {
			throw erro400(e.message);
		});
		res.json({ sucesso: true, link: msg.url });
	})
);

async function filtrarIds(guild, req) {
	const cargo = guild.roles.cache.get(idOuVazio(req.query.cargo));
	const busca = texto(req.query.busca, 60).trim().toLowerCase();
	if (!cargo && !busca) return null;
	if (/^\d{17,20}$/.test(busca)) return [busca];
	const base = cargo ? cargo.members : guild.members.cache;
	return base.filter((x) => !busca || x.user.username.toLowerCase().includes(busca) || x.displayName.toLowerCase().includes(busca)).map((x) => x.id);
}

function consulta(guild, cfg, doPeriodo, ids) {
	const filtro = { guildID: guild.id, ...(ids ? { userID: { $in: ids } } : {}) };
	const chave = servico.periodoDe(cfg).chave;
	if (doPeriodo && chave) {
		const f = { ...filtro, periodo: servico.chaves(cfg)[chave], tempo: { $gt: 0 } };
		return { Modelo: tempocallperiodo, f, ordem: { tempo: -1 }, campo: "tempo" };
	}
	return { Modelo: tempocall, f: { ...filtro, tempo_total_call: { $gt: 0 } }, ordem: { tempo_total_call: -1 }, campo: "tempo_total_call" };
}

router.get(
	"/api/tempocall/ranking",
	forceAuth,
	tratar("TEMPOCALL", async (req, res, guild) => {
		const cfg = (await servico.obterConfig()) || {};
		const pagina = inteiro(req.query.pagina, 1, 1, 100000);
		const { Modelo, f, ordem, campo } = consulta(guild, cfg, req.query.tipo === "periodo", await filtrarIds(guild, req));
		const [docs, total] = await Promise.all([Modelo.find(f).sort(ordem).skip((pagina - 1) * POR_PAGINA).limit(POR_PAGINA).lean(), Modelo.countDocuments(f)]);
		const ids = docs.map((d) => d.userID);
		const [pessoas, detalhes, tempos] = await Promise.all([
			infoDosIds(client, guild, ids),
			tempocall.find({ guildID: guild.id, userID: { $in: ids } }).lean(),
			servico.temposDaMeta(cfg, ids),
		]);
		const lista = R.ordenarMetas(cfg.metas?.lista);
		const porId = new Map(detalhes.map((d) => [d.userID, d]));
		const canalDe = (callID) => (callID ? guild.channels.cache.get(callID.split("-")[0])?.name || "canal apagado" : null);
		res.json({
			sucesso: true,
			usuarios: docs.map((d, i) => {
				const det = porId.get(d.userID) || {};
				const s = servico.sessoes.get(d.userID);
				const membro = guild.members.cache.get(d.userID);
				const t = tempos.get(d.userID) || { tempo: 0, subiu: false };
				const atual = R.nivelDosCargos(lista, (c) => !!membro?.roles.cache.has(c));
				const prox = cfg.metas?.ativo && membro ? R.proximaMeta({ lista, modo: cfg.metas.modo, atual, tempoMs: t.tempo, jaSubiu: t.subiu }) : null;
				return {
					usuario: pessoas[i],
					posicao: (pagina - 1) * POR_PAGINA + i + 1,
					tempo: d[campo],
					total: det.tempo_total_call || 0,
					periodo: t.tempo,
					mutado: det.tempo_muted || 0,
					surdo: det.tempo_deafened || 0,
					em_call: s ? { canal: canalDe(s.callID), desde: s.entrou } : null,
					ultima: det.ultima_call?.saiu_em ? { canal: canalDe(det.ultima_call.callID), saiu: det.ultima_call.saiu_em, tempo: det.ultima_call.tempo_na_call || 0 } : null,
					cargo_meta: lista[atual]?.cargo || null,
					proxima: prox ? { nome: prox.meta.nome || `${prox.meta.horas} horas`, cargo: prox.meta.cargo, pct: prox.pct, falta: prox.falta } : null,
				};
			}),
			paginacao: { total_items: total, total_paginas: Math.max(1, Math.ceil(total / POR_PAGINA)) },
		});
	})
);

router.get("/api/tempocall/usuarios", forceAuth, tratar("TEMPOCALL", async (req, res, guild) => res.json({ sucesso: true, usuarios: await buscarUsuarios(client, guild, req.query.q) })));

router.post(
	"/api/tempocall/user/:userId/ajustar",
	forceAuth,
	tratar("TEMPOCALL", async (req, res) => {
		const id = idOuVazio(req.params.userId);
		const minutos = Number(req.body?.minutos);
		if (!id) throw erro400("Usuário inválido.");
		if (!Number.isInteger(minutos) || !minutos || Math.abs(minutos) > 60_000) throw erro400("Informe um tempo de até 1000 horas.");
		await servico.ajustar(id, minutos * 60_000);
		res.json({ sucesso: true });
	})
);

router.delete(
	"/api/tempocall/user/:userId",
	forceAuth,
	tratar("TEMPOCALL", async (req, res) => {
		const id = idOuVazio(req.params.userId);
		if (!id || !(await servico.zerar(id))) throw erro400("Essa pessoa não tem tempo registrado.", 404);
		res.json({ sucesso: true });
	})
);

router.delete("/api/tempocall/ranking", forceAuth, tratar("TEMPOCALL", async (req, res) => res.json({ sucesso: true, zerados: await servico.zerar() })));

router.get(
	"/api/tempocall/export",
	forceAuth,
	tratar("TEMPOCALL", async (req, res, guild) => {
		const cfg = (await servico.obterConfig()) || {};
		const { Modelo, f, ordem, campo } = consulta(guild, cfg, req.query.tipo === "periodo", await filtrarIds(guild, req));
		const cel = (v) => `"${String(v).replace(/^[=+\-@\t]/, "'$&").replace(/"/g, '""')}"`;
		const linhas = ["Posição;Usuário;ID;Horas;Tempo"];
		const docs = await Modelo.find(f, { userID: 1, [campo]: 1 }).sort(ordem).limit(20000).lean();
		docs.forEach((d, i) => {
			const u = client.users.cache.get(d.userID);
			linhas.push([i + 1, cel(u?.username || "fora do servidor"), `"=""${d.userID}"""`, (d[campo] / R.HORA).toFixed(2).replace(".", ","), cel(R.formatarTempo(d[campo]))].join(";"));
		});
		res.setHeader("Content-Type", "text/csv; charset=utf-8");
		res.setHeader("Content-Disposition", "attachment; filename=tempo-em-call.csv");
		res.send(`﻿${linhas.join("\r\n")}`);
	})
);

module.exports = router;
