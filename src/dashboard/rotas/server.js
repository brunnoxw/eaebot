const router = require("express").Router();
const client = require("../../index");
const Servidor = require("../../database/models/servidor");

const {
	buscarUsuarios,
	infoDosIds,
	limparIds,
} = require("../../utils/buscarUsuarios");

const MAX_ISENTOS = 100;
function getTipoCanal(type) {
	const tipos = {
		0: "texto",
		2: "voz",
		4: "categoria",
		5: "anuncio",
		10: "thread_anuncio",
		11: "thread_publico",
		12: "thread_privado",
		13: "palco",
		15: "forum",
	};
	return tipos[type] || "desconhecido";
}

router.get("/api/server/info", forceAuth, async (req, res) => {
	try {
		const server = await client.guilds.cache.get(process.env.ID_SERVIDOR);

		if (!server) {
			return res.status(404).json({
				success: false,
				message: "Servidor não encontrado.",
			});
		}

		res.json({
			success: true,
			data: {
				id: server.id,
				name: server.name,
				iconURL: server.iconURL({ dynamic: true, size: 256 }),
				memberCount: server.memberCount,
				ownerId: server.ownerId,
				createdTimestamp: server.createdTimestamp,
			},
		});
	} catch (error) {
		console.error("[SERVER INFO] Erro ao buscar informações do servidor:", error);
		res.status(500).json({
			success: false,
			message: "Erro ao buscar informações do servidor",
		});
	}
});

router.get("/api/server/channels", forceAuth, async (req, res) => {
	const server = await client.guilds.cache.get(process.env.ID_SERVIDOR);
	if (!server) {
		return res.status(404).json({
			sucesso: false,
			erro: "Servidor não encontrado.",
		});
	}
	const channels = server.channels.cache.map((channel) => ({
		id: channel.id,
		nome: channel.name,
		tipo: getTipoCanal(channel.type),
		position: channel.position,
		rawPosition: channel.rawPosition,
		createdTimestamp: channel.createdTimestamp,
		createdAt: channel.createdAt,
		categoria: channel.parent
			? {
					id: channel.parent.id,
					nome: channel.parent.name,
				}
			: null,
		topico: channel.topic,
		nsfw: channel.nsfw,
		bitrate: channel.bitrate,
		userLimit: channel.userLimit,
		permissionOverwrites: channel.permissionOverwrites
			? channel.permissionOverwrites.cache.map((perm) => ({
					id: perm.id,
					type: perm.type,
					allow: perm.allow.toArray(),
					deny: perm.deny.toArray(),
				}))
			: [],
	}));
	res.json({
		sucesso: true,
		canais: channels,
	});
});
router.get("/api/server/bots", forceAuth, async (req, res) => {
	const server = await client.guilds.cache.get(process.env.ID_SERVIDOR);
	if (!server) {
		return res.status(404).json({
			sucesso: false,
			erro: "Servidor não encontrado.",
		});
	}
	const bots = server.members.cache
		.filter((member) => member.user.bot)
		.map((bot) => ({
			id: bot.user.id,
			username: bot.user.username,
			discriminator: bot.user.discriminator,
			avatar: bot.user.displayAvatarURL({ dynamic: true, size: 64 }),
			displayName: bot.displayName,
			joinedTimestamp: bot.joinedTimestamp,
			joinedAt: bot.joinedAt,
			roles: bot.roles.cache.map((role) => ({
				id: role.id,
				name: role.name,
				color: role.hexColor,
			})),
			permissions: bot.permissions.toArray(),
			presence: bot.presence
				? {
						status: bot.presence.status,
						activities: bot.presence.activities,
					}
				: null,
		}));
	res.json({
		sucesso: true,
		bots: bots,
	});
});
router.get("/api/server/protection", forceAuth, async (req, res) => {
	try {
		const server = await client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!server) {
			return res.status(404).json({
				sucesso: false,
				erro: "Servidor não encontrado.",
			});
		}
		let servidorConfig = await Servidor.findOne({
			guildID: process.env.ID_SERVIDOR,
		});
		if (!servidorConfig) {
			const configPadrao = {
				ativo: false,
				bots: {
					isentar_bots: false,
					isentar_todos_bots: true,
					bots_isentos: [],
					anti_bots_ativado: false,
					acao_bot: "ban",
				},
				anti_contas_fakes: {
					ativo: false,
					idade_minima_conta: 7,
					acao: "kick",
				},
				protecao_chat: {
					anti_spam: {
						ativo: false,
						max_mensagens: 5,
						tempo_limite: 10,
						acao: "mute",
						cargo_mute: "",
						usuarios_mutados: [],
					},
					anti_mencao: {
						ativo: false,
						max_mencoes: 3,
						acao: "mute",
					},
				},
				protecao_estrutura: {
					canais: {
						anti_criar: false,
						max_criar: 3,
						tempo_criar: 60,
						anti_deletar: false,
						max_deletar: 3,
						tempo_deletar: 60,
						acao: "ban",
					},
					cargos: {
						anti_criar: false,
						max_criar: 2,
						tempo_criar: 60,
						anti_deletar: false,
						max_deletar: 2,
						tempo_deletar: 60,
						acao: "ban",
						cargos_congelados: [],
					},
					anti_perms: {
						ativo: false,
						acao: "ban",
					},
				},
				logs: {
					canal_logs: "",
					privatizar_bans: false,
				},
				lockdown: {
					ativo: false,
					motivo: "Ativado automaticamente",
				},
			};
			servidorConfig = new Servidor({
				guildID: process.env.ID_SERVIDOR,
				protecao: configPadrao,
			});
			await servidorConfig.save();
		}
		const protecaoCompleta = {
			ativo: servidorConfig.protecao?.ativo || false,
			bots: {
				isentar_bots: servidorConfig.protecao?.bots?.isentar_bots || false,
				isentar_todos_bots:
					servidorConfig.protecao?.bots?.isentar_todos_bots !== undefined
						? servidorConfig.protecao.bots.isentar_todos_bots
						: true,
				bots_isentos: servidorConfig.protecao?.bots?.bots_isentos || [],
				usuarios_isentos: servidorConfig.protecao?.bots?.usuarios_isentos || [],
				anti_bots_ativado:
					servidorConfig.protecao?.bots?.anti_bots_ativado || false,
				acao_bot: servidorConfig.protecao?.bots?.acao_bot || "ban",
			},
			anti_contas_fakes: {
				ativo: servidorConfig.protecao?.anti_contas_fakes?.ativo || false,
				idade_minima_conta:
					servidorConfig.protecao?.anti_contas_fakes?.idade_minima_conta || 7,
				acao: servidorConfig.protecao?.anti_contas_fakes?.acao || "kick",
			},
			protecao_chat: {
				anti_spam: {
					ativo:
						servidorConfig.protecao?.protecao_chat?.anti_spam?.ativo || false,
					max_mensagens:
						servidorConfig.protecao?.protecao_chat?.anti_spam?.max_mensagens ||
						5,
					tempo_limite:
						servidorConfig.protecao?.protecao_chat?.anti_spam?.tempo_limite ||
						10,
					acao:
						servidorConfig.protecao?.protecao_chat?.anti_spam?.acao || "mute",
					cargo_mute:
						servidorConfig.protecao?.protecao_chat?.anti_spam?.cargo_mute || "",
					usuarios_mutados:
						servidorConfig.protecao?.protecao_chat?.anti_spam
							?.usuarios_mutados || [],
				},
				anti_mencao: {
					ativo:
						servidorConfig.protecao?.protecao_chat?.anti_mencao?.ativo || false,
					max_mencoes:
						servidorConfig.protecao?.protecao_chat?.anti_mencao?.max_mencoes ||
						3,
					acao:
						servidorConfig.protecao?.protecao_chat?.anti_mencao?.acao || "mute",
				},
			},
			protecao_estrutura: {
				canais: {
					anti_criar:
						servidorConfig.protecao?.protecao_estrutura?.canais?.anti_criar ||
						false,
					max_criar:
						servidorConfig.protecao?.protecao_estrutura?.canais?.max_criar || 3,
					tempo_criar:
						servidorConfig.protecao?.protecao_estrutura?.canais?.tempo_criar ||
						60,
					anti_deletar:
						servidorConfig.protecao?.protecao_estrutura?.canais?.anti_deletar ||
						false,
					max_deletar:
						servidorConfig.protecao?.protecao_estrutura?.canais?.max_deletar ||
						3,
					tempo_deletar:
						servidorConfig.protecao?.protecao_estrutura?.canais
							?.tempo_deletar || 60,
					acao:
						servidorConfig.protecao?.protecao_estrutura?.canais?.acao || "ban",
				},
				cargos: {
					anti_criar:
						servidorConfig.protecao?.protecao_estrutura?.cargos?.anti_criar ||
						false,
					max_criar:
						servidorConfig.protecao?.protecao_estrutura?.cargos?.max_criar || 2,
					tempo_criar:
						servidorConfig.protecao?.protecao_estrutura?.cargos?.tempo_criar ||
						60,
					anti_deletar:
						servidorConfig.protecao?.protecao_estrutura?.cargos?.anti_deletar ||
						false,
					max_deletar:
						servidorConfig.protecao?.protecao_estrutura?.cargos?.max_deletar ||
						2,
					tempo_deletar:
						servidorConfig.protecao?.protecao_estrutura?.cargos
							?.tempo_deletar || 60,
					acao:
						servidorConfig.protecao?.protecao_estrutura?.cargos?.acao || "ban",
					cargos_congelados:
						servidorConfig.protecao?.protecao_estrutura?.cargos
							?.cargos_congelados || [],
				},
				anti_perms: {
					ativo:
						servidorConfig.protecao?.protecao_estrutura?.anti_perms?.ativo ||
						false,
					acao:
						servidorConfig.protecao?.protecao_estrutura?.anti_perms?.acao ||
						"ban",
				},
			},
			logs: {
				canal_logs: servidorConfig.protecao?.logs?.canal_logs || "",
				privatizar_bans:
					servidorConfig.protecao?.logs?.privatizar_bans || false,
			},
			lockdown: {
				ativo: servidorConfig.protecao?.lockdown?.ativo || false,
				motivo:
					servidorConfig.protecao?.lockdown?.motivo ||
					"Ativado automaticamente",
				data_ativacao: servidorConfig.protecao?.lockdown?.data_ativacao || null,
			},
		};
		const isentosInfo = await infoDosIds(
			client,
			server,
			protecaoCompleta.bots.usuarios_isentos.slice(0, MAX_ISENTOS)
		);
		res.json({
			sucesso: true,
			configuracoes: protecaoCompleta,
			isentos_info: isentosInfo,
		});
	} catch (error) {
		console.error("Erro ao buscar configurações de proteção:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro interno do servidor.",
		});
	}
});
router.get("/api/server/protection/usuarios", forceAuth, async (req, res) => {
	try {
		const server = client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!server) {
			return res.status(404).json({ sucesso: false, erro: "Servidor não encontrado." });
		}
		res.json({ sucesso: true, usuarios: await buscarUsuarios(client, server, req.query.q) });
	} catch (error) {
		console.error("Erro ao buscar usuários para isenção:", error);
		res.status(500).json({ sucesso: false, erro: "Erro interno do servidor." });
	}
});
router.post("/api/server/protection", forceAuth, async (req, res) => {
	try {
		const server = await client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!server) {
			return res.status(404).json({
				sucesso: false,
				erro: "Servidor não encontrado.",
			});
		}
		const configuracoes = req.body;
		console.log(
			"Configurações recebidas para salvar:",
			JSON.stringify(configuracoes, null, 2)
		);
		if (!configuracoes || typeof configuracoes !== "object") {
			return res.status(400).json({
				sucesso: false,
				erro: "Dados de configuração inválidos.",
			});
		}
		function validarConfiguracoes(configs) {
			const erros = [];
			const booleanFields = [
				"ativo",
				"bots.isentar_bots",
				"bots.isentar_todos_bots",
				"bots.anti_bots_ativado",
				"anti_contas_fakes.ativo",
				"protecao_chat.anti_spam.ativo",
				"protecao_chat.anti_mencao.ativo",
				"protecao_estrutura.canais.anti_criar",
				"protecao_estrutura.canais.anti_deletar",
				"protecao_estrutura.cargos.anti_criar",
				"protecao_estrutura.cargos.anti_deletar",
				"protecao_estrutura.anti_perms.ativo",
				"logs.privatizar_bans",
				"lockdown.ativo",
			];
			for (const field of booleanFields) {
				const value = getNestedValue(configs, field);
				if (value !== undefined && typeof value !== "boolean") {
					erros.push(`Campo '${field}' deve ser boolean.`);
				}
			}
			const numberFields = [
				{ field: "anti_contas_fakes.idade_minima_conta", min: 1, max: 365 },
				{ field: "protecao_chat.anti_spam.max_mensagens", min: 2, max: 50 },
				{ field: "protecao_chat.anti_spam.tempo_limite", min: 5, max: 300 },
				{ field: "protecao_chat.anti_mencao.max_mencoes", min: 1, max: 20 },
				{ field: "protecao_estrutura.canais.max_criar", min: 1, max: 20 },
				{ field: "protecao_estrutura.canais.tempo_criar", min: 1, max: 60 },
				{ field: "protecao_estrutura.canais.max_deletar", min: 1, max: 20 },
				{
					field: "protecao_estrutura.canais.tempo_deletar",
					min: 1,
					max: 60,
				},
				{ field: "protecao_estrutura.cargos.max_criar", min: 1, max: 15 },
				{ field: "protecao_estrutura.cargos.tempo_criar", min: 1, max: 60 },
				{ field: "protecao_estrutura.cargos.max_deletar", min: 1, max: 15 },
				{
					field: "protecao_estrutura.cargos.tempo_deletar",
					min: 1,
					max: 60,
				},
			];
			for (const { field, min, max } of numberFields) {
				const value = getNestedValue(configs, field);
				if (
					value !== undefined &&
					(Number.isNaN(Number(value)) || value < min || value > max)
				) {
					erros.push(
						`Campo '${field}' deve ser um número entre ${min} e ${max}.`
					);
				}
			}
			const acaoFields = [
				"bots.acao_bot",
				"anti_contas_fakes.acao",
				"protecao_chat.anti_spam.acao",
				"protecao_chat.anti_mencao.acao",
				"protecao_estrutura.canais.acao",
				"protecao_estrutura.cargos.acao",
				"protecao_estrutura.anti_perms.acao",
			];
			const acoesValidas = ["warn", "mute", "kick", "ban"];
			for (const field of acaoFields) {
				const value = getNestedValue(configs, field);
				if (value !== undefined && !acoesValidas.includes(value)) {
					erros.push(
						`Campo '${field}' deve ser uma das ações válidas: ${acoesValidas.join(", ")}.`
					);
				}
			}
			return erros;
		}
		function getNestedValue(obj, path) {
			return path
				.split(".")
				.reduce((current, key) => current?.[key], obj);
		}
		if (configuracoes.bots && typeof configuracoes.bots === "object") {
			configuracoes.bots.usuarios_isentos = limparIds(
				configuracoes.bots.usuarios_isentos,
				MAX_ISENTOS
			);
		}
		const errosValidacao = validarConfiguracoes(configuracoes);
		if (errosValidacao.length > 0) {
			return res.status(400).json({
				sucesso: false,
				erro: "Dados inválidos",
				detalhes: errosValidacao,
			});
		}
		let servidorConfig = await Servidor.findOne({
			guildID: process.env.ID_SERVIDOR,
		});
		if (!servidorConfig) {
			servidorConfig = new Servidor({
				guildID: process.env.ID_SERVIDOR,
				protecao: configuracoes,
			});
		} else {
			const mutadosAtuais = (
				servidorConfig.protecao?.protecao_chat?.anti_spam?.usuarios_mutados ||
				[]
			).map((m) => ({ id: m.id, timestamp: m.timestamp }));
			const atual = servidorConfig.protecao?.toObject
				? servidorConfig.protecao.toObject()
				: servidorConfig.protecao || {};
			const { logs_servidor: _ls, logs_panela: _lp, ...recebidas } = configuracoes;
			servidorConfig.protecao = {
				...atual,
				...recebidas,
				logs_servidor: atual.logs_servidor,
				logs_panela: atual.logs_panela,
			};
			if (servidorConfig.protecao?.protecao_chat?.anti_spam) {
				servidorConfig.protecao.protecao_chat.anti_spam.usuarios_mutados =
					mutadosAtuais;
			}
		}
		servidorConfig.markModified("protecao");
		await servidorConfig.save();
		console.log(
			"Configurações salvas com sucesso:",
			JSON.stringify(servidorConfig.protecao, null, 2)
		);
		res.json({
			sucesso: true,
			mensagem: "Configurações de proteção salvas com sucesso!",
			configuracoes: servidorConfig.protecao,
		});
	} catch (error) {
		console.error("Erro ao salvar configurações de proteção:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro interno do servidor.",
			detalhes: error.message,
		});
	}
});
router.get("/api/server/emotes", forceAuth, async (req, res) => {
	try {
		const server = await client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!server) {
			return res.status(404).json({
				sucesso: false,
				erro: "Servidor não encontrado.",
			});
		}
		const emojis = await server.emojis.fetch();
		const objEmojis = emojis.map((emoji) => ({
			id: emoji.id,
			name: emoji.name,
			emojiURL: emoji.url,
			animated: emoji.animated,
			createdAt: emoji.createdAt,
		}));
		res.json({
			sucesso: true,
			emojis: objEmojis,
		});
	} catch (error) {
		console.error("Erro ao buscar emojis do servidor:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro interno do servidor.",
		});
	}
});

router.get("/api/server/members/:userId", forceAuth, async (req, res) => {
	try {
		const { userId } = req.params;
		const server = await client.guilds.cache.get(process.env.ID_SERVIDOR);

		if (!server) {
			return res.status(404).json({
				sucesso: false,
				erro: "Servidor não encontrado.",
			});
		}

		const member = await server.members.fetch(userId).catch(() => null);

		if (!member) {
			return res.status(404).json({
				sucesso: false,
				erro: "Membro não encontrado.",
			});
		}

		const memberData = {
			id: member.id,
			username: member.user.username,
			displayName: member.displayName || member.user.username,
			discriminator: member.user.discriminator,
			tag: member.user.tag,
			avatar: member.user.avatar
				? `https://cdn.discordapp.com/avatars/${member.user.id}/${member.user.avatar}.${member.user.avatar?.startsWith("a_") ? "gif" : "png"}?size=128`
				: `https://cdn.discordapp.com/embed/avatars/${Number.parseInt(member.user.id) % 5}.png`,
			bot: member.user.bot,
			joinedAt: member.joinedAt,
			roles: member.roles.cache.map((role) => ({
				id: role.id,
				name: role.name,
				color: role.hexColor,
			})),
		};

		res.json({
			sucesso: true,
			success: true,
			member: memberData,
			data: memberData,
		});
	} catch (error) {
		console.error("Erro ao buscar membro do servidor:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro interno do servidor.",
			error: error.message,
		});
	}
});

module.exports = router;
