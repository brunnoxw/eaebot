const { fuso } = require("../../utils/configBot");
const router = require("express").Router();
const client = require("../../index");
const { ChannelType } = require("discord.js");
const { banconfig, bans } = require("../../database/models/banconfig");
const { blacklistconfig, blacklist } = require("../../database/models/blacklistconfig");
const { blcargoconfig, blcargo } = require("../../database/models/blcargoconfig");
const { buscarUsuarios, infoDosIds, ehId } = require("../../utils/buscarUsuarios");
const {
	DIA_MS,
	num,
	obterLimites,
	cicloAtual,
	limiteDoMembro,
	inicioDaContagem,
	contarBans,
	contarResets,
	resetarUsuario,
	resetarTodos,
} = require("../../utils/limiteBans");

const MAX_RANKING = 100;
const MAX_RELATORIO = 5000;
const guildAtual = () => client.guilds.cache.get(process.env.ID_SERVIDOR);

const PERIODOS = {
	ciclo: "Ciclo atual",
	7: "Últimos 7 dias",
	30: "Últimos 30 dias",
	total: "Desde o início",
};

function inicioDoPeriodo(periodo, ciclo) {
	if (periodo === "7") return Date.now() - 7 * DIA_MS;
	if (periodo === "30") return Date.now() - 30 * DIA_MS;
	if (periodo === "total") return 0;
	return ciclo.inicio;
}

const tratar = (fn) => async (req, res) => {
	try {
		const guild = guildAtual();
		if (!guild) return res.status(404).json({ sucesso: false, erro: "Servidor não encontrado" });
		await fn(req, res, guild);
	} catch (erro) {
		console.error("[LIMITE-BANS] Erro na rota:", erro);
		res.status(500).json({ sucesso: false, erro: erro.message || "Erro interno do servidor" });
	}
};

async function montarRanking(guild, periodo) {
	const [doc, cfgBan] = await Promise.all([obterLimites(guild.id), banconfig.findOne({ guildID: guild.id }).lean()]);
	const ciclo = await cicloAtual(doc);
	const desde = new Date(inicioDoPeriodo(periodo, ciclo));
	const filtro = { guildID: guild.id, data: { $gte: desde } };

	const [grupos, totais] = await Promise.all([
		bans.aggregate([
			{ $match: { ...filtro, desfeito: { $ne: true } } },
			{
				$group: {
					_id: "$executorID",
					total: { $sum: 1 },
					ultimo: { $max: "$data" },
					pelo_discord: { $sum: { $cond: [{ $eq: ["$origem", "discord"] }, 1, 0] } },
				},
			},
			{ $sort: { total: -1, ultimo: -1 } },
			{ $limit: MAX_RANKING },
		]),
		bans.aggregate([
			{ $match: filtro },
			{
				$group: {
					_id: null,
					total: { $sum: { $cond: [{ $ne: ["$desfeito", true] }, 1, 0] } },
					bloqueados: { $sum: { $cond: [{ $eq: ["$desfeito", true] }, 1, 0] } },
					pelo_discord: { $sum: { $cond: [{ $and: [{ $eq: ["$origem", "discord"] }, { $ne: ["$desfeito", true] }] }, 1, 0] } },
					desbanidos: { $sum: { $cond: [{ $and: [{ $ne: ["$data_unban", null] }, { $ne: ["$desfeito", true] }] }, 1, 0] } },
				},
			},
		]),
	]);

	const resets = contarResets(doc, desde.getTime());
	const pessoas = new Map((await infoDosIds(client, guild, grupos.map((g) => g._id))).map((p) => [p.id, p]));
	const ranking = await Promise.all(
		grupos.map(async (g, i) => {
			const membro = guild.members.cache.get(g._id) || null;
			const lim = limiteDoMembro(membro, doc, cfgBan);
			const reset = (doc.resets || []).find((r) => r.userID === g._id);
			const usados = await contarBans(guild.id, g._id, inicioDaContagem(doc, g._id, ciclo));
			const cargo = lim.cargoID ? guild.roles.cache.get(lim.cargoID) : null;
			return {
				posicao: i + 1,
				usuario: pessoas.get(g._id) || { id: g._id, nome: g._id, avatar: null, bot: false, noServidor: !!membro },
				total: g.total,
				pelo_discord: g.pelo_discord,
				ultimo: g.ultimo,
				no_servidor: !!membro,
				ciclo: {
					usados,
					limite: lim.permitido && !lim.ilimitado ? lim.limite : null,
					ilimitado: !!lim.ilimitado,
					sem_cargo: !lim.permitido,
					cargo: cargo ? { id: cargo.id, nome: cargo.name, cor: cargo.hexColor } : null,
				},
				resetado_em: reset?.data || null,
				resets: resets.porUsuario.get(g._id) || 0,
			};
		})
	);
	const t = totais[0] || { total: 0, bloqueados: 0, pelo_discord: 0, desbanidos: 0 };
	return {
		doc,
		cfgBan,
		ciclo: { inicio: new Date(ciclo.inicio), fim: ciclo.fim ? new Date(ciclo.fim) : null, dias: ciclo.dias },
		periodo,
		ranking,
		estatisticas: {
			total: t.total,
			bloqueados: t.bloqueados,
			pelo_discord: t.pelo_discord,
			pelo_comando: t.total - t.pelo_discord,
			desbanidos: t.desbanidos,
			staff: ranking.length,
			no_limite: ranking.filter((r) => r.ciclo.limite !== null && r.ciclo.usados >= r.ciclo.limite).length,
		},
		resets: {
			automaticos: resets.automaticos,
			todos: resets.todos,
			usuarios: resets.usuarios,
			total: resets.automaticos + resets.todos + resets.usuarios,
			lista: resets.lista,
		},
	};
}

router.get(
	"/api/bans/painel",
	forceAuth,
	tratar(async (req, res, guild) => {
		const periodo = PERIODOS[req.query.periodo] ? String(req.query.periodo) : "ciclo";
		const r = await montarRanking(guild, periodo);
		const [blUsers, blCargos, totalBl, totalBlCargo] = await Promise.all([
			blacklistconfig.findOne({ guildID: guild.id }).lean(),
			blcargoconfig.findOne({ guildID: guild.id }).lean(),
			blacklist.countDocuments({ guildID: guild.id }),
			blcargo.countDocuments({ guildID: guild.id }),
		]);
		const idsUsuarios = [
			...(blUsers?.perms_gerenciar_bl?.usuarios_permitidos || []),
			...(blCargos?.perms_gerenciar?.usuarios_permitidos || []),
		].filter(ehId);
		res.json({
			sucesso: true,
			cargos: guild.roles.cache
				.filter((x) => x.id !== guild.id && !x.managed)
				.sort((a, b) => b.position - a.position)
				.map((x) => ({ id: x.id, nome: x.name, cor: x.hexColor, membros: x.members.size })),
			canais: guild.channels.cache
				.filter((c) => c.type === ChannelType.GuildText || c.type === ChannelType.GuildAnnouncement)
				.sort((a, b) => a.rawPosition - b.rawPosition)
				.map((c) => ({ id: c.id, nome: c.name, tipo: c.type })),
			usuarios: await infoDosIds(client, guild, [...new Set(idsUsuarios)]),
			bans: {
				ativo: !!r.cfgBan?.ativo,
				config: {
					limite_infinito: !!r.cfgBan?.config?.limite_infinito,
					cargos_perm_ban_antiban: r.cfgBan?.config?.cargos_perm_ban_antiban || [],
					cargo_antiban: r.cfgBan?.config?.cargo_antiban || "",
					logs: {
						logs_ativo: !!r.cfgBan?.config?.logs?.logs_ativo,
						webhook_logs_ban: r.cfgBan?.config?.logs?.webhook_logs_ban || "",
					},
					proxy: {
						ativo: !!r.cfgBan?.config?.proxy?.ativo,
						servidor_proxy_invite: r.cfgBan?.config?.proxy?.servidor_proxy_invite || "",
					},
				},
			},
			limites: {
				dias_reset: Number(r.doc.dias_reset) || 0,
				cargos: (r.doc.cargos || [])
					.filter((c) => c.cargoID)
					.map((c) => ({ cargoID: c.cargoID, maximo: num(c.maximo) })),
				bans_manuais: {
					contar: r.doc.bans_manuais?.contar !== false,
					bloquear: r.doc.bans_manuais?.bloquear !== false,
				},
				punicao_excesso: {
					tipo: r.doc.punicao_excesso?.tipo || "nenhuma",
					castigo_minutos: r.doc.punicao_excesso?.castigo_minutos ?? 60,
				},
			},
			ciclo: r.ciclo,
			ranking: r.ranking,
			estatisticas: r.estatisticas,
			resets: { ...r.resets, lista: undefined },
			blacklist_usuarios: {
				ativo: !!blUsers?.ativo,
				perms_gerenciar_bl: {
					cargos_permitidos: blUsers?.perms_gerenciar_bl?.cargos_permitidos || [],
					usuarios_permitidos: blUsers?.perms_gerenciar_bl?.usuarios_permitidos || [],
				},
				logs: {
					ativo: !!blUsers?.logs?.ativo,
					canal_logs: blUsers?.logs?.canal_logs || "",
					webhook_logs_bl: blUsers?.logs?.webhook_logs_bl || "",
				},
				total: totalBl,
			},
			blacklist_cargos: {
				ativo: !!blCargos?.ativo,
				perms_gerenciar: {
					cargos_permitidos: blCargos?.perms_gerenciar?.cargos_permitidos || [],
					usuarios_permitidos: blCargos?.perms_gerenciar?.usuarios_permitidos || [],
				},
				cargos_bloqueados: blCargos?.cargos_bloqueados || [],
				total: totalBlCargo,
			},
		});
	})
);

router.get(
	"/api/bans/ranking",
	forceAuth,
	tratar(async (req, res, guild) => {
		const periodo = PERIODOS[req.query.periodo] ? String(req.query.periodo) : "ciclo";
		const r = await montarRanking(guild, periodo);
		res.json({
			sucesso: true,
			ciclo: r.ciclo,
			ranking: r.ranking,
			estatisticas: r.estatisticas,
			resets: { ...r.resets, lista: undefined },
		});
	})
);

router.get(
	"/api/bans/usuarios",
	forceAuth,
	tratar(async (req, res, guild) => {
		res.json({ sucesso: true, usuarios: await buscarUsuarios(client, guild, req.query.q) });
	})
);

router.post(
	"/api/bans/limites/resetar",
	forceAuth,
	tratar(async (req, res, guild) => {
		const { userID, todos } = req.body || {};
		if (todos === true) {
			await resetarTodos(guild.id, req.user?.id || null);
			return res.json({ sucesso: true, mensagem: "Ciclo reiniciado: todos voltaram para 0." });
		}
		if (!ehId(userID)) return res.status(400).json({ sucesso: false, erro: "Usuário inválido" });
		await resetarUsuario(guild.id, userID, req.user?.id || null);
		res.json({ sucesso: true, mensagem: "Limite do usuário zerado." });
	})
);

const dataBR = (d) =>
	d
		? new Date(d).toLocaleString("pt-BR", {
				timeZone: fuso(),
				day: "2-digit",
				month: "2-digit",
				year: "numeric",
				hour: "2-digit",
				minute: "2-digit",
			})
		: "-";
const nomeCache = (guild, id) => {
	if (!id) return "-";
	const m = guild.members.cache.get(id);
	const u = m?.user || client.users.cache.get(id);
	return u ? `${m?.displayName || u.globalName || u.username} (@${u.username}, ${id})` : id;
};
const linha = (t = "") => `${t}\n`;
const titulo = (t) => `\n${t}\n${"=".repeat(t.length)}\n`;

async function gerarRelatorio(guild, tipo, periodo, autorId) {
	const r = await montarRanking(guild, periodo);
	const desde = new Date(inicioDoPeriodo(periodo, { inicio: r.ciclo.inicio.getTime() }));
	const e = r.estatisticas;
	let txt = "";
	txt += linha(`RELATÓRIO DE BANIMENTOS (${tipo === "completo" ? "COMPLETO" : "RESUMIDO"})`);
	txt += linha(`Servidor: ${guild.name}`);
	txt += linha(`Gerado em: ${dataBR(new Date())}${autorId ? ` por ${nomeCache(guild, autorId)}` : ""}`);
	txt += linha(`Período: ${PERIODOS[periodo]}${periodo === "total" ? "" : ` (desde ${dataBR(desde)})`}`);

	txt += titulo("Configuração");
	txt += linha(`Sistema de ban: ${r.cfgBan?.ativo ? "ativo" : "desligado"}`);
	txt += linha(
		r.cfgBan?.config?.limite_infinito
			? "Limite: infinito (ninguém tem limite)"
			: `Limite: por cargo, ${r.ciclo.dias ? `renova a cada ${r.ciclo.dias} dia(s)` : "nunca renova"}`
	);
	txt += linha(`Ciclo atual: desde ${dataBR(r.ciclo.inicio)}${r.ciclo.fim ? `, renova em ${dataBR(r.ciclo.fim)}` : ""}`);
	txt += linha("Limites por cargo:");
	const cargos = (r.doc.cargos || []).filter((c) => c.cargoID);
	if (!cargos.length) txt += linha("  (nenhum cargo configurado)");
	for (const c of cargos) {
		txt += linha(`  - ${guild.roles.cache.get(c.cargoID)?.name || `cargo apagado (${c.cargoID})`}: ${num(c.maximo)} ban(s) por ciclo`);
	}
	txt += linha(
		`Bans pelo Discord: ${r.doc.bans_manuais?.contar === false ? "não contam" : "contam no limite"}${
			r.doc.bans_manuais?.contar !== false && r.doc.bans_manuais?.bloquear !== false ? ", e acima do limite são desfeitos" : ""
		}`
	);

	txt += titulo("Números");
	txt += linha(`Bans no período: ${e.total}`);
	txt += linha(`  Pelo comando: ${e.pelo_comando}`);
	txt += linha(`  Pelo Discord: ${e.pelo_discord}`);
	txt += linha(`Desbanidos depois: ${e.desbanidos}`);
	txt += linha(`Bans bloqueados pelo limite: ${e.bloqueados}`);
	txt += linha(`Staff que baniu: ${e.staff}`);
	txt += linha(`Staff no limite agora: ${e.no_limite}`);

	const rs = r.resets;
	txt += titulo("Resets do limite");
	txt += linha(`Total de resets no período: ${rs.total}`);
	txt += linha(`  Renovações automáticas do ciclo: ${rs.automaticos}`);
	txt += linha(`  "Zerar todos" pelo painel: ${rs.todos}`);
	txt += linha(`  Resets de um usuário específico: ${rs.usuarios}`);
	if (rs.usuarios) {
		const porUsuario = [...r.ranking.filter((p) => p.resets > 0)].sort((a, b) => b.resets - a.resets);
		const fora = rs.usuarios - porUsuario.reduce((t, p) => t + p.resets, 0);
		txt += linha("  Quem teve o limite zerado:");
		for (const p of porUsuario) txt += linha(`    - ${nomeCache(guild, p.usuario.id)}: ${p.resets} vez(es)`);
		if (fora > 0) txt += linha(`    - ${fora} reset(s) de quem não baniu no período`);
	}

	txt += titulo("Ranking de quem mais baniu");
	if (!r.ranking.length) txt += linha("Ninguém baniu no período.");
	for (const p of r.ranking) {
		const lim = p.ciclo.ilimitado
			? "sem limite"
			: p.ciclo.sem_cargo
				? "sem cargo com limite"
				: `ciclo ${p.ciclo.usados}/${p.ciclo.limite}`;
		txt += linha(
			`${String(p.posicao).padStart(3)}. ${nomeCache(guild, p.usuario.id)} - ${p.total} ban(s) · ${lim} · último em ${dataBR(p.ultimo)}${
				p.resets ? ` · limite zerado ${p.resets} vez(es)` : ""
			}${p.resetado_em ? ` (último reset em ${dataBR(p.resetado_em)})` : ""}`
		);
	}

	if (tipo === "completo") {
		const registros = await bans
			.find({ guildID: guild.id, data: { $gte: desde } })
			.sort({ data: -1 })
			.limit(MAX_RELATORIO)
			.lean();
		txt += titulo(`Todos os banimentos (${registros.length}${registros.length === MAX_RELATORIO ? ", limitado aos mais recentes" : ""})`);
		for (const b of registros) {
			txt += linha(`[${dataBR(b.data)}] ${nomeCache(guild, b.membroID)}`);
			txt += linha(`    Banido por: ${nomeCache(guild, b.executorID)} · via ${b.origem === "discord" ? "Discord" : "comando"}`);
			txt += linha(`    Motivo: ${String(b.motivo || "-").replace(/\s+/g, " ")}`);
			if (b.desfeito) txt += linha("    Situação: DESFEITO pelo bot (passou do limite ou sem permissão)");
			else if (b.data_unban) txt += linha(`    Desbanido em ${dataBR(b.data_unban)} por ${nomeCache(guild, b.desbanido_por)}`);
			txt += linha();
		}

		txt += titulo(`Histórico de resets (${rs.lista.length})`);
		if (!rs.lista.length) txt += linha("Nenhum reset no período.");
		for (const x of [...rs.lista].reverse()) {
			const oque =
				x.tipo === "automatico"
					? `Ciclo renovou sozinho${x.quantidade > 1 ? ` (${x.quantidade} ciclos de uma vez)` : ""}`
					: x.tipo === "todos"
						? "Zerou o limite de todos"
						: `Zerou o limite de ${nomeCache(guild, x.userID)}`;
			txt += linha(`[${dataBR(x.data)}] ${oque}${x.por ? ` · por ${nomeCache(guild, x.por)}` : ""}`);
		}

		txt += titulo("Por staff");
		const porStaff = new Map();
		for (const b of registros) {
			if (b.desfeito) continue;
			if (!porStaff.has(b.executorID)) porStaff.set(b.executorID, []);
			porStaff.get(b.executorID).push(b);
		}
		for (const [id, lista] of porStaff) {
			txt += linha(`${nomeCache(guild, id)} - ${lista.length} ban(s)`);
			for (const b of lista) txt += linha(`    ${dataBR(b.data)} · ${nomeCache(guild, b.membroID)} · ${String(b.motivo || "-").replace(/\s+/g, " ").slice(0, 120)}`);
			txt += linha();
		}
	}
	return txt;
}

router.get(
	"/api/bans/relatorio",
	forceAuth,
	tratar(async (req, res, guild) => {
		const tipo = req.query.tipo === "completo" ? "completo" : "resumido";
		const periodo = PERIODOS[req.query.periodo] ? String(req.query.periodo) : "ciclo";
		const conteudo = await gerarRelatorio(guild, tipo, periodo, req.user?.id);
		const hoje = new Date().toISOString().slice(0, 10);
		res.json({ sucesso: true, nome: `bans-${tipo}-${periodo}-${hoje}.txt`, conteudo });
	})
);

module.exports = router;
