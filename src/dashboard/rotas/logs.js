const { log } = require("../../terminal");
const express = require("express");
const { ChannelType, PermissionFlagsBits } = require("discord.js");
const { marcarAcaoBot } = require("../../utils/antinuke");
const router = express.Router();
const Servidor = require("../../database/models/servidor");

const PERMISSOES_LOG = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks];

function juntarConfig(atual, recebida) {
	const nova = {};
	for (const [cat, eventos] of Object.entries(EVENTOS_POR_CATEGORIA)) {
		nova[cat] = {};
		for (const ev of eventos) {
			const x = recebida?.[cat]?.[ev] || atual?.[cat]?.[ev];
			const channelID = /^\d{17,20}$/.test(x?.channelID) ? x.channelID : "";
			nova[cat][ev] = { ativo: !!(x?.ativo && channelID), channelID };
		}
	}
	return nova;
}

router.get("/api/logs/config", forceAuth, async (req, res) => {
	try {
		const guildID = process.env.ID_SERVIDOR;
		if (!guildID) {
			return res.status(400).json({ error: "Guild ID não fornecido" });
		}
		console.log(`[LOGS] Buscando configurações para guild ${guildID}`);
		let servidor = await Servidor.findOne({ guildID });
		if (!servidor) {
			console.log(`[LOGS] Criando configuração padrão para guild ${guildID}`);
			servidor = await Servidor.create({
				guildID,
				protecao: {
					logs_servidor: {
						geral: {},
						membros: {},
						mensagens: {},
						moderacao: {},
						voz: {},
						protecao: {},
					},
				},
			});
		}
		if (!servidor.protecao) {
			servidor.protecao = {};
		}
		if (!servidor.protecao.logs_servidor) {
			servidor.protecao.logs_servidor = {
				geral: {},
				membros: {},
				mensagens: {},
				moderacao: {},
				voz: {},
				protecao: {},
			};
		}
		console.log(`[LOGS] Configurações encontradas para guild ${guildID}`);
		res.json(servidor.protecao.logs_servidor);
	} catch (error) {
		console.error("[LOGS] Erro ao buscar configurações:", error);
		res.status(500).json({
			error: "Erro ao buscar configurações de logs",
			details: error.message,
		});
	}
});
router.put("/api/logs/config", forceAuth, async (req, res) => {
	try {
		const guildID = process.env.ID_SERVIDOR;
		if (!guildID) return res.status(400).json({ error: "Guild ID não fornecido" });
		const servidor = (await Servidor.findOne({ guildID })) || (await Servidor.create({ guildID }));
		if (!servidor.protecao) servidor.protecao = {};
		servidor.protecao.logs_servidor = juntarConfig(servidor.protecao.logs_servidor, req.body);
		servidor.markModified("protecao.logs_servidor");
		await servidor.save();
		res.json({ success: true, logs: servidor.protecao.logs_servidor });
	} catch (error) {
		console.error("[LOGS] Erro ao atualizar configurações:", error);
		res.status(500).json({ error: "Erro ao atualizar configurações de logs" });
	}
});
router.get("/api/logs/eventos/:categoria", forceAuth, async (req, res) => {
	try {
		const guildID = process.env.ID_SERVIDOR;
		const { categoria } = req.params;
		if (!guildID) {
			return res.status(400).json({ error: "Guild ID não fornecido" });
		}
		console.log(
			`[LOGS] Buscando eventos da categoria ${categoria} para guild ${guildID}`
		);
		const servidor = await Servidor.findOne({ guildID });
		if (!servidor?.protecao?.logs_servidor) {
			return res.json({});
		}
		const eventos = servidor.protecao.logs_servidor[categoria] || {};
		res.json(eventos);
	} catch (error) {
		console.error("[LOGS] Erro ao buscar eventos:", error);
		res.status(500).json({
			error: "Erro ao buscar eventos",
			details: error.message,
		});
	}
});
router.put("/api/logs/eventos/:categoria", forceAuth, async (req, res) => {
	try {
		const guildID = process.env.ID_SERVIDOR;
		const { categoria } = req.params;
		if (!guildID) {
			return res.status(400).json({ error: "Guild ID não fornecido" });
		}
		console.log(
			`[LOGS] Atualizando eventos da categoria ${categoria} para guild ${guildID}:`,
			req.body
		);
		let servidor = await Servidor.findOne({ guildID });
		if (!servidor) {
			servidor = await Servidor.create({ guildID });
		}
		if (!servidor.protecao) servidor.protecao = {};
		if (!servidor.protecao.logs_servidor) {
			servidor.protecao.logs_servidor = {
				geral: {},
				membros: {},
				mensagens: {},
				moderacao: {},
				voz: {},
				protecao: {},
			};
		}
		servidor.protecao.logs_servidor[categoria] = req.body;
		servidor.markModified("protecao.logs_servidor");
		await servidor.save();
		console.log(
			`[LOGS] Eventos da categoria ${categoria} atualizados para guild ${guildID}`
		);
		res.json({
			success: true,
			eventos: servidor.protecao.logs_servidor[categoria],
		});
	} catch (error) {
		console.error("[LOGS] Erro ao atualizar eventos:", error);
		res.status(500).json({
			error: "Erro ao atualizar eventos",
			details: error.message,
		});
	}
});
router.put("/api/logs/eventos", forceAuth, async (req, res) => {
	try {
		const guildID = process.env.ID_SERVIDOR;
		if (!guildID) {
			return res.status(400).json({ error: "Guild ID não fornecido" });
		}
		console.log(`[LOGS] Atualizando todos os eventos para guild ${guildID}`);
		let servidor = await Servidor.findOne({ guildID });
		if (!servidor) {
			servidor = await Servidor.create({ guildID });
		}
		if (!servidor.protecao) servidor.protecao = {};
		servidor.protecao.logs_servidor = req.body;
		servidor.markModified("protecao.logs_servidor");
		await servidor.save();
		console.log(`[LOGS] Todos os eventos atualizados para guild ${guildID}`);
		res.json({ success: true, eventos: servidor.protecao.logs_servidor });
	} catch (error) {
		console.error("[LOGS] Erro ao atualizar eventos:", error);
		res.status(500).json({
			error: "Erro ao atualizar eventos",
			details: error.message,
		});
	}
});
router.get("/api/logs/channels", forceAuth, (req, res) => {
	const guild = req.app.locals.client.guilds.cache.get(process.env.ID_SERVIDOR);
	if (!guild) return res.status(404).json({ error: "Servidor não encontrado" });
	const eu = guild.members.me;
	const ordem = (c) => [c.parent?.rawPosition ?? -1, c.rawPosition ?? 0];
	const canais = [...guild.channels.cache.values()]
		.filter((c) => [ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(c.type))
		.sort((a, b) => ordem(a)[0] - ordem(b)[0] || ordem(a)[1] - ordem(b)[1])
		.map((c) => ({ id: c.id, nome: c.name, podeEnviar: !!(eu && c.permissionsFor(eu)?.has(PERMISSOES_LOG)) }));
	res.json({ canais });
});
router.get("/api/logs/stats", forceAuth, async (req, res) => {
	try {
		const guildID = process.env.ID_SERVIDOR;
		if (!guildID) {
			return res.status(400).json({ error: "Guild ID não fornecido" });
		}
		console.log(`[LOGS] Buscando estatísticas para guild ${guildID}`);
		const servidor = await Servidor.findOne({ guildID });
		let totalEventosAtivos = 0;
		const canaisUnicos = new Set();
		if (servidor?.protecao?.logs_servidor) {
			const categorias = ["geral", "membros", "mensagens", "moderacao", "voz", "protecao"];
			categorias.forEach((categoria) => {
				if (servidor.protecao.logs_servidor[categoria]) {
					Object.values(servidor.protecao.logs_servidor[categoria]).forEach(
						(evento) => {
							if (evento?.ativo) {
								totalEventosAtivos++;
							}
							if (evento?.channelID && evento.channelID !== "") {
								canaisUnicos.add(evento.channelID);
							}
						}
					);
				}
			});
		}
		const stats = {
			totalLogs: 0,
			todayLogs: 0,
			channels: canaisUnicos.size,
			storage: "0 MB",
			eventosAtivos: totalEventosAtivos,
		};
		console.log(`[LOGS] Estatísticas calculadas para guild ${guildID}:`, stats);
		res.json(stats);
	} catch (error) {
		console.error("[LOGS] Erro ao buscar estatísticas:", error);
		res.status(500).json({
			error: "Erro ao buscar estatísticas",
			details: error.message,
		});
	}
});
const CATEGORIAS_LOG = ["geral", "membros", "mensagens", "moderacao", "voz", "protecao"];

const EVENTOS_POR_CATEGORIA = {
	geral: [
		"log_atualizacao_servidor",
		"log_canal_criado",
		"log_canal_deletado",
		"log_canal_atualizado",
		"log_cargo_criado",
		"log_cargo_deletado",
		"log_cargo_atualizado",
	],
	membros: [
		"membro_entrou",
		"membro_saiu",
		"membro_atualizado",
		"cargo_adicionado",
		"cargo_removido",
		"apelido_alterado",
	],
	mensagens: [
		"mensagem_deletada",
		"mensagem_editada",
		"mensagens_em_massa",
		"reacao_adicionada",
		"reacao_removida",
	],
	moderacao: [
		"membro_banido",
		"membro_desbanido",
		"membro_expulso",
		"membro_em_timeout",
		"membro_advertido",
	],
	voz: [
		"entrou_call",
		"saiu_call",
		"movido_call",
		"desconectado_call",
		"mutado_desmutado",
		"ensurdecido",
		"inicio_fim_stream",
		"camera_ligada_desligada",
	],
	protecao: [
		"cargo_restaurado",
		"cargo_revertido",
		"canal_restaurado",
		"canal_revertido",
		"criacao_bloqueada",
		"punicao_aplicada",
		"limite_bans",
		"desconexao",
		"acoes_em_massa",
	],
};

const todosDe = (...cats) =>
	cats.flatMap((c) => EVENTOS_POR_CATEGORIA[c].map((e) => `${c}.${e}`));

const LAYOUTS_LOG = {
	unico: {
		nome: "Tudo em um canal",
		descricao: "Um único canal recebe todos os registros do servidor.",
		canais: [
			{
				nome: "📋・logs",
				topico: "Todos os registros do servidor.",
				eventos: todosDe(...CATEGORIAS_LOG),
			},
		],
	},
	agrupado: {
		nome: "Agrupado",
		descricao: "Logs parecidas juntas: mensagens, membros, punições, voz e servidor.",
		recomendado: true,
		canais: [
			{
				nome: "💬・log-mensagens",
				topico: "Mensagens apagadas, editadas, em massa e reações.",
				eventos: todosDe("mensagens"),
			},
			{
				nome: "📥・log-entradas",
				topico: "Membros que entraram e saíram do servidor.",
				eventos: ["membros.membro_entrou", "membros.membro_saiu"],
			},
			{
				nome: "👤・log-membros",
				topico: "Cargos, apelidos e alterações de membros.",
				eventos: [
					"membros.membro_atualizado",
					"membros.cargo_adicionado",
					"membros.cargo_removido",
					"membros.apelido_alterado",
				],
			},
			{
				nome: "🔨・log-punicoes",
				topico: "Banimentos, expulsões, castigos e advertências.",
				eventos: todosDe("moderacao"),
			},
			{
				nome: "🔊・log-voz",
				topico: "Entradas, saídas, movimentações e estado de voz.",
				eventos: todosDe("voz"),
			},
			{
				nome: "⚙️・log-servidor",
				topico: "Canais, cargos e configurações do servidor.",
				eventos: todosDe("geral"),
			},
			{
				nome: "🛡️・log-protecao",
				topico: "Anti-Nuke e Sistema de Recriação: reversões, recriações e punições.",
				eventos: todosDe("protecao"),
			},
		],
	},
	detalhado: {
		nome: "Detalhado",
		descricao: "Um canal para cada tipo de registro, para servidores grandes.",
		canais: [
			{
				nome: "🗑️・msg-apagadas",
				topico: "Mensagens apagadas, inclusive em massa.",
				eventos: ["mensagens.mensagem_deletada", "mensagens.mensagens_em_massa"],
			},
			{
				nome: "✏️・msg-editadas",
				topico: "Mensagens editadas (antes e depois).",
				eventos: ["mensagens.mensagem_editada"],
			},
			{
				nome: "💬・reacoes",
				topico: "Reações adicionadas e removidas.",
				eventos: ["mensagens.reacao_adicionada", "mensagens.reacao_removida"],
			},
			{
				nome: "📥・entradas-saidas",
				topico: "Membros que entraram e saíram do servidor.",
				eventos: ["membros.membro_entrou", "membros.membro_saiu"],
			},
			{
				nome: "🏷️・cargos-membros",
				topico: "Cargos adicionados e removidos de membros.",
				eventos: ["membros.cargo_adicionado", "membros.cargo_removido"],
			},
			{
				nome: "👤・perfil-membros",
				topico: "Apelidos e alterações de perfil.",
				eventos: ["membros.membro_atualizado", "membros.apelido_alterado"],
			},
			{
				nome: "🔨・banimentos",
				topico: "Banimentos, desbanimentos e expulsões.",
				eventos: [
					"moderacao.membro_banido",
					"moderacao.membro_desbanido",
					"moderacao.membro_expulso",
				],
			},
			{
				nome: "⏳・castigos",
				topico: "Timeouts e advertências.",
				eventos: ["moderacao.membro_em_timeout", "moderacao.membro_advertido"],
			},
			{
				nome: "🔊・entradas-call",
				topico: "Entrou, saiu, foi movido ou desconectado de call.",
				eventos: [
					"voz.entrou_call",
					"voz.saiu_call",
					"voz.movido_call",
					"voz.desconectado_call",
				],
			},
			{
				nome: "🎙️・estado-voz",
				topico: "Mute, surdo, transmissão e câmera.",
				eventos: [
					"voz.mutado_desmutado",
					"voz.ensurdecido",
					"voz.inicio_fim_stream",
					"voz.camera_ligada_desligada",
				],
			},
			{
				nome: "📁・canais",
				topico: "Canais criados, apagados e editados.",
				eventos: [
					"geral.log_canal_criado",
					"geral.log_canal_deletado",
					"geral.log_canal_atualizado",
				],
			},
			{
				nome: "🎭・cargos-servidor",
				topico: "Cargos criados, apagados e editados.",
				eventos: [
					"geral.log_cargo_criado",
					"geral.log_cargo_deletado",
					"geral.log_cargo_atualizado",
				],
			},
			{
				nome: "⚙️・servidor",
				topico: "Alterações nas configurações do servidor.",
				eventos: ["geral.log_atualizacao_servidor"],
			},
			{
				nome: "🛡️・antinuke",
				topico: "Edições revertidas e criações bloqueadas pelo Anti-Nuke.",
				eventos: [
					"protecao.cargo_revertido",
					"protecao.canal_revertido",
					"protecao.criacao_bloqueada",
				],
			},
			{
				nome: "♻️・recriacao",
				topico: "Cargos, canais e categorias recriados pelo Sistema de Recriação.",
				eventos: ["protecao.cargo_restaurado", "protecao.canal_restaurado"],
			},
			{
				nome: "⚖️・antinuke-punicoes",
				topico: "Punições do Anti-Nuke e bans bloqueados pelo limite de bans.",
				eventos: [
					"protecao.punicao_aplicada",
					"protecao.limite_bans",
					"protecao.desconexao",
					"protecao.acoes_em_massa",
				],
			},
		],
	},
};

function montarCanaisDoLayout(modo, categorias) {
	const layout = LAYOUTS_LOG[modo];
	if (!layout) return null;
	const permitidas = new Set(categorias);
	return layout.canais
		.map((canal) => ({
			...canal,
			eventos: canal.eventos.filter((ev) => permitidas.has(ev.split(".")[0])),
		}))
		.filter((canal) => canal.eventos.length > 0);
}

router.get("/api/logs/auto-setup/layouts", forceAuth, (req, res) => {
	res.json({ layouts: LAYOUTS_LOG, categorias: CATEGORIAS_LOG });
});

router.post("/api/logs/auto-setup", forceAuth, async (req, res) => {
	const guildID = process.env.ID_SERVIDOR;
	const {
		modo = "agrupado",
		categoriaId = null,
		nomeNovaCategoria = "📋 Logs",
		apagarCanais = false,
		categorias = CATEGORIAS_LOG,
	} = req.body || {};

	try {
		if (!guildID) {
			return res.status(400).json({ error: "Guild ID não fornecido" });
		}
		const discordClient = req.app?.locals?.client || require("../../index");
		const guild = discordClient?.guilds?.cache.get(guildID);
		if (!guild) {
			return res.status(404).json({ error: "Servidor não encontrado" });
		}

		const cats = (Array.isArray(categorias) ? categorias : []).filter((c) =>
			CATEGORIAS_LOG.includes(c)
		);
		if (cats.length === 0) {
			return res
				.status(400)
				.json({ error: "Escolha pelo menos um tipo de log para configurar." });
		}
		const canaisPlanejados = montarCanaisDoLayout(modo, cats);
		if (!canaisPlanejados) {
			return res.status(400).json({ error: "Modo de organização inválido." });
		}

		const me = guild.members.me;
		if (!me?.permissions.has(PermissionFlagsBits.ManageChannels)) {
			return res.status(403).json({
				error: "O bot precisa da permissão Gerenciar Canais para fazer o setup.",
			});
		}

		const motivo = "Setup automático de logs (dashboard)";
		const falhas = [];
		const apagadosIds = new Set();

		const permsBot = [
			PermissionFlagsBits.ViewChannel,
			PermissionFlagsBits.SendMessages,
			PermissionFlagsBits.EmbedLinks,
			PermissionFlagsBits.AttachFiles,
			PermissionFlagsBits.ReadMessageHistory,
		];

		let categoria;
		if (categoriaId) {
			categoria = guild.channels.cache.get(categoriaId);
			if (!categoria || categoria.type !== ChannelType.GuildCategory) {
				return res.status(404).json({ error: "Categoria não encontrada." });
			}
			if (apagarCanais) {
				const protegidos = new Set(
					[
						guild.rulesChannelId,
						guild.publicUpdatesChannelId,
						guild.safetyAlertsChannelId,
					].filter(Boolean)
				);
				const filhos = guild.channels.cache.filter(
					(c) => c.parentId === categoria.id
				);
				for (const canal of filhos.values()) {
					if (protegidos.has(canal.id)) {
						falhas.push(`#${canal.name}: canal protegido pelo Discord, mantido`);
						continue;
					}
					try {
						marcarAcaoBot(canal.id);
						await canal.delete(motivo);
						apagadosIds.add(canal.id);
					} catch (err) {
						falhas.push(`#${canal.name}: não foi possível apagar (${err.message})`);
					}
				}
			}
		} else {
			const nome = String(nomeNovaCategoria || "📋 Logs").slice(0, 100);
			categoria = await guild.channels.create({
				name: nome,
				type: ChannelType.GuildCategory,
				reason: motivo,
				permissionOverwrites: [
					{ id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
					{ id: me.id, allow: permsBot },
				],
			});
		}

		const overwritesBase = categoria.permissionOverwrites.cache
			.filter((ow) => ow.id !== me.id)
			.map((ow) => ({
				id: ow.id,
				type: ow.type,
				allow: ow.allow.bitfield,
				deny: ow.deny.bitfield,
			}));
		const overwrites = [...overwritesBase, { id: me.id, type: 1, allow: permsBot }];

		const eventoParaCanal = {};
		const criados = [];
		for (const plano of canaisPlanejados) {
			try {
				const canal = await guild.channels.create({
					name: plano.nome,
					type: ChannelType.GuildText,
					parent: categoria.id,
					topic: plano.topico,
					permissionOverwrites: overwrites,
					reason: motivo,
				});
				for (const ev of plano.eventos) eventoParaCanal[ev] = canal.id;
				criados.push({ id: canal.id, nome: canal.name, eventos: plano.eventos });
			} catch (err) {
				falhas.push(`${plano.nome}: não foi possível criar (${err.message})`);
			}
		}
		if (criados.length === 0) {
			return res.status(500).json({
				error: "Nenhum canal pôde ser criado.",
				falhas,
			});
		}

		let servidor = await Servidor.findOne({ guildID });
		if (!servidor) servidor = await Servidor.create({ guildID });
		if (!servidor.protecao) servidor.protecao = {};
		const atual = servidor.protecao.logs_servidor || {};
		const canalExiste = (id) =>
			!!id && !apagadosIds.has(id) && guild.channels.cache.has(id);

		const novaConfig = {};
		for (const cat of CATEGORIAS_LOG) {
			novaConfig[cat] = {};
			for (const ev of EVENTOS_POR_CATEGORIA[cat]) {
				const chave = `${cat}.${ev}`;
				if (eventoParaCanal[chave]) {
					novaConfig[cat][ev] = { ativo: true, channelID: eventoParaCanal[chave] };
					continue;
				}
				const antigo = atual?.[cat]?.[ev];
				novaConfig[cat][ev] =
					antigo && canalExiste(antigo.channelID)
						? { ativo: !!antigo.ativo, channelID: antigo.channelID }
						: { ativo: false, channelID: "" };
			}
		}

		servidor.protecao.logs_servidor = novaConfig;
		servidor.markModified("protecao.logs_servidor");
		await servidor.save();

		log.info(
			"logs",
			`Setup automático (${modo}) em ${guild.name}: ${criados.length} canais criados, ${apagadosIds.size} apagados`
		);
		res.json({
			success: true,
			categoria: { id: categoria.id, nome: categoria.name },
			criados,
			apagados: apagadosIds.size,
			falhas,
			logs: novaConfig,
		});
	} catch (error) {
		console.error("[LOGS] Erro no setup automático:", error);
		res.status(500).json({
			error: "Erro ao configurar logs automaticamente",
			details: error.message,
		});
	}
});

module.exports = router;
module.exports.juntarConfig = juntarConfig;
module.exports.EVENTOS_POR_CATEGORIA = EVENTOS_POR_CATEGORIA;
