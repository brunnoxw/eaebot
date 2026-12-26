const router = require("express").Router();
const { ChannelType } = require("discord.js");
const { ticketconfig, tickets } = require("../../database/models/tickets");
const E = require("../../eventos/eventosTickets");
const A = require("../../utils/atendimentoTickets");
const { apagarPainel } = require("../../utils/painelFixo");
const { fuso } = require("../../utils/configBot");
const { infoDosIds, buscarUsuarios } = require("../../utils/buscarUsuarios");
const V2 = require("../../utils/mensagensV2");
const { forceAuth } = require("../rbac");
const { client, tratar, erro400, cargosDe, canaisDe, idOuVazio, inteiro, texto, infoPrevia } = require("../utilRotas");

const { DEFS } = E;
const POR_PAGINA = 20;
const obter = async (guildID) => (await ticketconfig.findOne({ guildID })) || ticketconfig.create({ guildID });

function mensagem(chave, v, rotulo) {
	if (v == null) return null;
	try {
		return V2.sanitizar(v, DEFS[chave]);
	} catch (e) {
		throw erro400(`${rotulo || DEFS[chave].nome}: ${e.message}`);
	}
}

const slug = (s) =>
	String(s || "")
		.normalize("NFD")
		.replace(/\p{M}/gu, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "_")
		.replace(/^_+|_+$/g, "")
		.slice(0, 24);

const PERGUNTAS_MIGRACAO = [
	{ id: "origem", label: "Servidor de origem (nome ou convite)", placeholder: "Ex.: Servidor X · discord.gg/abc", paragrafo: false, obrigatorio: true, max: 200 },
	{ id: "quantidade", label: "Quantas pessoas vêm com você?", placeholder: "Ex.: 25", paragrafo: false, obrigatorio: true, max: 20 },
	{ id: "motivo", label: "Por que querem migrar?", placeholder: "Conte um pouco sobre o grupo", paragrafo: true, obrigatorio: false, max: 1000 },
];

function idUnico(atual, nome, i, vistos, prefixo) {
	let id = slug(atual) || slug(nome) || `${prefixo}_${i}`;
	while (vistos.has(id)) id = `${id}_${i}`;
	vistos.add(id);
	return id;
}

const listaCargos = (l, ehCargo, max = 15) => [...new Set((Array.isArray(l) ? l : []).filter((r) => idOuVazio(r, ehCargo)))].slice(0, max);

function limparDepartamentos(lista, ehCargo) {
	const vistos = new Set();
	return (Array.isArray(lista) ? lista : []).slice(0, 25).map((d, i) => {
		const nome = texto(d?.nome, 60).trim();
		if (!nome) throw erro400(`O departamento ${i + 1} precisa de um nome.`);
		return { id: idUnico(d.id, nome, i, vistos, "depto"), nome, emoji: texto(d.emoji, 80), descricao: texto(d.descricao, 100), cargos: listaCargos(d.cargos, ehCargo) };
	});
}

function limparCategorias(lista, ehCargo, deptos) {
	const vistos = new Set();
	return (Array.isArray(lista) ? lista : []).slice(0, 25).map((c, i) => {
		const nome = texto(c?.nome, 80).trim();
		if (!nome) throw erro400(`A categoria ${i + 1} precisa de um nome.`);
		const id = idUnico(c.id, nome, i, vistos, "cat");
		const ids = new Set();
		const tipo = c.tipo === "migracao" ? "migracao" : "suporte";
		const perguntas = tipo === "migracao" && !(Array.isArray(c.perguntas) && c.perguntas.length) ? PERGUNTAS_MIGRACAO : c.perguntas;
		return {
			id,
			nome,
			descricao: texto(c.descricao, 100),
			emoji: texto(c.emoji, 80),
			tipo,
			departamento: deptos.some((d) => d.id === c.departamento) ? c.departamento : "",
			cargos_suporte: listaCargos(c.cargos_suporte, ehCargo, 10),
			perguntas: (Array.isArray(perguntas) ? perguntas : []).slice(0, 5).map((p, j) => {
				const label = texto(p?.label, 45).trim();
				if (!label) throw erro400(`Pergunta ${j + 1} de "${nome}" está sem texto.`);
				let pid = slug(p.id) || `p${j}`;
				while (ids.has(pid)) pid = `${pid}_${j}`;
				ids.add(pid);
				return {
					id: pid,
					label,
					placeholder: texto(p.placeholder, 100),
					paragrafo: !!p.paragrafo,
					obrigatorio: p.obrigatorio !== false,
					max: inteiro(p.max, 300, 10, p.paragrafo ? 2000 : 300),
				};
			}),
			mensagem_abertura: mensagem("abertura", c.mensagem_abertura ?? null, `Abertura de "${nome}"`),
		};
	});
}

async function resposta(guild, doc) {
	const c = doc.toObject ? doc.toObject() : doc;
	const guildID = guild.id;
	const dias = Array.from({ length: 14 }, (_, i) => new Date(Date.now() - (13 - i) * 86_400_000).toLocaleDateString("en-CA", { timeZone: fuso() }));
	const [abertos, semAtendente, total, [notas], [resposta1], porDia, categorias] = await Promise.all([
		tickets.countDocuments({ guildID, status: "aberto" }),
		tickets.countDocuments({ guildID, status: "aberto", assumidoPor: null }),
		tickets.countDocuments({ guildID }),
		tickets.aggregate([{ $match: { guildID, "avaliacao.nota": { $ne: null } } }, { $group: { _id: null, media: { $avg: "$avaliacao.nota" }, qtd: { $sum: 1 } } }]),
		tickets.aggregate([{ $match: { guildID, primeiraRespostaEm: { $ne: null } } }, { $group: { _id: null, ms: { $avg: { $subtract: ["$primeiraRespostaEm", "$abertoEm"] } } } }]),
		tickets.aggregate([
			{ $match: { guildID, abertoEm: { $gte: new Date(Date.now() - 15 * 86_400_000) } } },
			{ $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$abertoEm", timezone: fuso() } }, total: { $sum: 1 } } },
		]),
		tickets.aggregate([{ $match: { guildID } }, { $group: { _id: "$categoriaNome", total: { $sum: 1 } } }, { $sort: { total: -1 } }, { $limit: 8 }]),
	]);
	const mapaDias = new Map(porDia.map((d) => [d._id, d.total]));

	return {
		sucesso: true,
		config: {
			ativo: !!c.ativo,
			painel: { canal: c.painel?.canal || "", estilo: c.painel?.estilo || "menu", mensagem: c.painel?.mensagem ?? null },
			canal_threads: c.canal_threads || "",
			canal_logs: c.canal_logs || "",
			canal_transcripts: c.canal_transcripts || "",
			cargos_suporte: c.cargos_suporte || [],
			usar_departamentos: !!c.usar_departamentos,
			departamentos: c.departamentos || [],
			categorias: (c.categorias || []).map((k) => ({ ...k, departamento: k.departamento || "", mensagem_abertura: k.mensagem_abertura ?? null })),
			mensagem_abertura: c.mensagem_abertura ?? null,
			mensagem_assumido: c.mensagem_assumido ?? null,
			mensagem_fechado: c.mensagem_fechado ?? null,
			cargos_permitidos: c.cargos_permitidos || [],
			cargos_bloqueados: c.cargos_bloqueados || [],
			horario: {
				ativo: !!c.horario?.ativo,
				dias: c.horario?.dias || [1, 2, 3, 4, 5],
				inicio: c.horario?.inicio || "09:00",
				fim: c.horario?.fim || "18:00",
				fora: c.horario?.fora || "avisar",
				aviso: c.horario?.aviso || "",
			},
			assumir_ao_responder: !!c.assumir_ao_responder,
			ranking: { canal: c.ranking?.canal || "", periodo: c.ranking?.periodo || "mes", mensagem: c.ranking?.mensagem ?? null },
			limite_por_usuario: c.limite_por_usuario ?? 1,
			nome_thread: c.nome_thread || "🎫・{numero}・{usuario_tag}",
			mencionar_suporte: c.mencionar_suporte !== false,
			dono_pode_adicionar: !!c.dono_pode_adicionar,
			dono_pode_fechar: c.dono_pode_fechar !== false,
			pedir_motivo: c.pedir_motivo !== false,
			apagar_ao_fechar: !!c.apagar_ao_fechar,
			avaliacao: c.avaliacao !== false,
			transcript_dm: c.transcript_dm !== false,
			inatividade_horas: c.inatividade_horas ?? 0,
			inatividade_aviso_horas: c.inatividade_aviso_horas ?? 0,
		},
		painel_publicado: !!c.painel?.message_id,
		ranking_publicado: !!c.ranking?.message_id,
		estatisticas: {
			abertos,
			sem_atendente: semAtendente,
			total,
			media_avaliacao: notas?.media ? Number(notas.media.toFixed(2)) : null,
			avaliacoes: notas?.qtd || 0,
			primeira_resposta_ms: resposta1?.ms ? Math.round(resposta1.ms) : null,
		},
		por_dia: dias.map((dia) => ({ dia, tickets: mapaDias.get(dia) || 0 })),
		por_categoria: categorias.map((x) => ({ nome: x._id || "Sem categoria", total: x.total })),
		mensagens: Object.fromEntries(Object.entries(DEFS).map(([k, d]) => [k, V2.definicaoParaApi(k, d)])),
		cargos: cargosDe(guild),
		canais: canaisDe(guild, [ChannelType.GuildText, ChannelType.GuildAnnouncement]),
		previa: await infoPrevia(),
	};
}

router.get("/api/tickets/config", forceAuth, tratar("TICKETS", async (req, res, guild) => res.json(await resposta(guild, await obter(guild.id)))));

router.put(
	"/api/tickets/config",
	forceAuth,
	tratar("TICKETS", async (req, res, guild) => {
		const b = req.body || {};
		const ehCargo = (id) => guild.roles.cache.has(id);
		const ehCanal = (id) => [ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(guild.channels.cache.get(id)?.type);
		const doc = await obter(guild.id);
		const departamentos = limparDepartamentos(b.departamentos, ehCargo);
		const h = b.horario || {};
		Object.assign(doc, {
			ativo: !!b.ativo,
			usar_departamentos: !!b.usar_departamentos,
			departamentos,
			canal_threads: idOuVazio(b.canal_threads, ehCanal),
			canal_logs: idOuVazio(b.canal_logs, ehCanal),
			canal_transcripts: idOuVazio(b.canal_transcripts, ehCanal),
			cargos_suporte: listaCargos(b.cargos_suporte, ehCargo),
			cargos_permitidos: listaCargos(b.cargos_permitidos, ehCargo, 50),
			cargos_bloqueados: listaCargos(b.cargos_bloqueados, ehCargo, 50),
			categorias: limparCategorias(b.categorias, ehCargo, departamentos),
			mensagem_abertura: mensagem("abertura", b.mensagem_abertura),
			mensagem_assumido: mensagem("assumido", b.mensagem_assumido),
			mensagem_fechado: mensagem("fechado", b.mensagem_fechado),
			horario: {
				ativo: !!h.ativo,
				dias: [...new Set((Array.isArray(h.dias) ? h.dias : []).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort(),
				inicio: A.minutos(h.inicio) === null ? "09:00" : h.inicio,
				fim: A.minutos(h.fim) === null ? "18:00" : h.fim,
				fora: h.fora === "bloquear" ? "bloquear" : "avisar",
				aviso: texto(h.aviso, 500).trim(),
			},
			assumir_ao_responder: !!b.assumir_ao_responder,
			limite_por_usuario: inteiro(b.limite_por_usuario, 1, 1, 10),
			nome_thread: texto(b.nome_thread, 80, "🎫・{numero}・{usuario_tag}").trim() || "🎫・{numero}・{usuario_tag}",
			mencionar_suporte: b.mencionar_suporte !== false,
			dono_pode_adicionar: !!b.dono_pode_adicionar,
			dono_pode_fechar: b.dono_pode_fechar !== false,
			pedir_motivo: b.pedir_motivo !== false,
			apagar_ao_fechar: !!b.apagar_ao_fechar,
			avaliacao: b.avaliacao !== false,
			transcript_dm: b.transcript_dm !== false,
			inatividade_horas: inteiro(b.inatividade_horas, 0, 0, 720),
			inatividade_aviso_horas: inteiro(b.inatividade_aviso_horas, 0, 0, 720),
		});
		const trocados = [];
		for (const [campo, extra] of [
			["painel", { estilo: b.painel?.estilo === "botoes" ? "botoes" : "menu" }],
			["ranking", { periodo: A.PERIODOS[b.ranking?.periodo] ? b.ranking.periodo : "mes" }],
		]) {
			const antes = doc[campo] || {};
			const canal = idOuVazio(b[campo]?.canal, ehCanal);
			const trocou = canal !== (antes.canal || "");
			if (trocou && antes.message_id) trocados.push({ canal: antes.canal, message_id: antes.message_id });
			doc[campo] = { canal, message_id: trocou ? "" : antes.message_id || "", ...extra, mensagem: mensagem(campo, b[campo]?.mensagem) };
			doc.markModified(campo);
		}
		if (doc.ativo && !doc.categorias.length) throw erro400("Crie pelo menos uma categoria antes de ativar.");
		if (doc.ativo && !doc.painel.canal && !doc.canal_threads) throw erro400("Escolha o canal do painel (ou o canal dos tickets).");
		if (doc.horario.ativo && !doc.horario.dias.length) throw erro400("Escolha pelo menos um dia de atendimento.");
		if (doc.usar_departamentos) {
			if (!departamentos.length) throw erro400("Crie pelo menos um departamento ou desligue os departamentos.");
			const vazio = departamentos.find((d) => !d.cargos.length);
			if (vazio) throw erro400(`Escolha quem atende no departamento "${vazio.nome}".`);
		}
		doc.markModified("departamentos");
		doc.markModified("horario");
		doc.markModified("mensagem_assumido");
		doc.markModified("mensagem_fechado");
		doc.markModified("categorias");
		doc.markModified("mensagem_abertura");
		await doc.save();
		for (const antiga of trocados) await apagarPainel(guild, antiga);
		res.json(await resposta(guild, doc));
	})
);

router.post(
	"/api/tickets/painel",
	forceAuth,
	tratar("TICKETS", async (req, res, guild) => {
		try {
			const msg = await E.publicarPainel(guild);
			res.json({ sucesso: true, link: msg.url });
		} catch (e) {
			throw erro400(e.message);
		}
	})
);

router.post(
	"/api/tickets/ranking",
	forceAuth,
	tratar("TICKETS", async (req, res, guild) => {
		const msg = await E.publicarRanking(guild).catch((e) => {
			throw erro400(e.message);
		});
		res.json({ sucesso: true, link: msg.url });
	})
);

router.get(
	"/api/tickets/usuarios",
	forceAuth,
	tratar("TICKETS", async (req, res, guild) => res.json({ sucesso: true, usuarios: await buscarUsuarios(client, guild, req.query.q) }))
);

router.get(
	"/api/tickets/equipe",
	forceAuth,
	tratar("TICKETS", async (req, res, guild) => {
		const periodo = A.PERIODOS[req.query.periodo] ? req.query.periodo : "mes";
		const lista = (await A.rankingEquipe(guild.id, periodo, texto(req.query.departamento, 40))).slice(0, 100);
		const pessoas = new Map((await infoDosIds(client, guild, lista.map((p) => p.id))).map((p) => [p.id, p]));
		res.json({ sucesso: true, equipe: lista.map(({ id, ...p }) => ({ ...p, usuario: pessoas.get(id) || { id, nome: id, avatar: null, bot: false, noServidor: false } })) });
	})
);

router.get(
	"/api/tickets/lista",
	forceAuth,
	tratar("TICKETS", async (req, res, guild) => {
		const q = req.query;
		const pagina = inteiro(q.pagina, 1, 1, 100000);
		const f = { guildID: guild.id };
		if (["aberto", "fechado"].includes(q.status)) f.status = q.status;
		if (q.fila === "1") f.assumidoPor = null;
		if (q.categoria) f.categoria = texto(q.categoria, 40);
		if (q.departamento) f.departamento = texto(q.departamento, 40);
		if (idOuVazio(q.atendente)) f.assumidoPor = q.atendente;
		if (A.PRIORIDADES[q.prioridade]) f.prioridade = q.prioridade;
		const busca = texto(q.busca, 60).trim().toLowerCase();
		if (busca) {
			const ids = /^\d{17,20}$/.test(busca)
				? [busca]
				: guild.members.cache.filter((m) => m.user.username.toLowerCase().includes(busca) || m.displayName.toLowerCase().includes(busca)).map((m) => m.id);
			const numero = Number(busca.replace(/^#/, ""));
			f.$or = [{ userID: { $in: ids } }, { assumidoPor: { $in: ids } }, ...(Number.isInteger(numero) && numero > 0 && numero < 1e9 ? [{ numero }] : [])];
		}
		const [lista, total] = await Promise.all([tickets.find(f).sort({ numero: -1 }).skip((pagina - 1) * POR_PAGINA).limit(POR_PAGINA).lean(), tickets.countDocuments(f)]);
		const ids = [...new Set(lista.flatMap((t) => [t.userID, t.assumidoPor, t.fechadoPor].filter(Boolean)))];
		const pessoas = new Map((await infoDosIds(client, guild, ids)).map((p) => [p.id, p]));
		const pessoa = (id) => (id ? pessoas.get(id) || { id, nome: id, avatar: null, bot: false, noServidor: false } : null);
		res.json({
			sucesso: true,
			tickets: lista.map((t) => ({
				id: String(t._id),
				numero: t.numero,
				status: t.status,
				categoria: t.categoriaNome,
				departamento: t.departamento || "",
				prioridade: t.prioridade || "normal",
				usuario: pessoa(t.userID),
				assumido: pessoa(t.assumidoPor),
				fechado_por: pessoa(t.fechadoPor),
				motivo: t.motivo,
				mensagens: t.mensagens || 0,
				nota: t.avaliacao?.nota ?? null,
				aberto_em: t.abertoEm,
				fechado_em: t.fechadoEm,
				resposta_ms: t.primeiraRespostaEm ? new Date(t.primeiraRespostaEm) - new Date(t.abertoEm) : null,
				respostas: t.respostas || [],
				link: `https://discord.com/channels/${guild.id}/${t.threadId}`,
				tem_transcript: !!(t.transcriptMsg?.id || t.transcriptUrl),
			})),
			paginacao: { total_items: total, total_paginas: Math.max(1, Math.ceil(total / POR_PAGINA)) },
		});
	})
);

const doId = async (req, guild, filtro = {}) => {
	if (!/^[a-f0-9]{24}$/.test(req.params.id)) throw erro400("ID inválido.");
	const ticket = await tickets.findOne({ _id: req.params.id, guildID: guild.id, ...filtro });
	if (!ticket) throw erro400("Ticket não encontrado ou já fechado.", 404);
	return ticket;
};

router.get(
	"/api/tickets/:id/transcript",
	forceAuth,
	tratar("TICKETS", async (req, res, guild) => {
		const t = await doId(req, guild);
		const msg = t.transcriptMsg?.id ? await guild.channels.cache.get(t.transcriptMsg.canal)?.messages.fetch(t.transcriptMsg.id).catch(() => null) : null;
		const url = msg?.attachments.first()?.url || t.transcriptUrl;
		if (!url) throw erro400("Este ticket não tem transcript salvo.", 404);
		res.json({ sucesso: true, url });
	})
);

router.patch(
	"/api/tickets/:id",
	forceAuth,
	tratar("TICKETS", async (req, res, guild) => {
		const ticket = await doId(req, guild, { status: "aberto" });
		const { atendente, prioridade, departamento } = req.body || {};
		const falhar = (e) => {
			throw erro400(e.message);
		};
		if (departamento) await E.transferir(guild, ticket, String(departamento), req.user.id).catch(falhar);
		if (prioridade) await E.mudarPrioridade(guild, ticket, String(prioridade), req.user.id).catch(falhar);
		if (atendente) {
			const member = idOuVazio(atendente) ? await guild.members.fetch(atendente).catch(() => null) : null;
			if (!member || member.user.bot) throw erro400("Essa pessoa não está no servidor.");
			if (!E.ehSuporte(await E.obterConfig(guild.id), member, ticket)) throw erro400(`${member.displayName} não faz parte da equipe deste ticket.`);
			if (ticket.assumidoPor !== member.id) await E.definirAtendente(guild, ticket, member, req.user.id);
		}
		res.json({ sucesso: true });
	})
);

router.post(
	"/api/tickets/:id/fechar",
	forceAuth,
	tratar("TICKETS", async (req, res, guild) => {
		const ticket = await doId(req, guild, { status: "aberto" });
		await E.fecharTicket(guild, ticket, req.user.id, texto(req.body?.motivo, 500) || "Fechado pela Dashboard");
		res.json({ sucesso: true });
	})
);

module.exports = router;
