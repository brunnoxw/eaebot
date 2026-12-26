const router = require("express").Router();
const client = require("../../index");
const { banconfig, limites, bans } = require("../../database/models/banconfig");
const {
	blcargoconfig,
	blcargo,
} = require("../../database/models/blcargoconfig");
const {
	blacklistconfig,
	blacklist,
} = require("../../database/models/blacklistconfig");

router.get("/api/bans/config", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		let config = await banconfig.findOne({ guildID: serverId });
		if (!config) {
			config = await banconfig.create({
				guildID: serverId,
				ativo: false,
				config: {
					limite_infinito: false,
					cargos_perm_ban_antiban: [],
					cargo_antiban: "",
					logs: {
						logs_ativo: false,
						webhook_logs_ban: "",
					},
					proxy: {
						ativo: false,
						servidor_proxy_invite: "",
					},
				},
			});
		}
		res.json({
			sucesso: true,
			config: config,
		});
	} catch (error) {
		console.error("Erro ao buscar configuração de bans:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro interno do servidor",
		});
	}
});
router.put("/api/bans/config", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		const { ativo, config } = req.body;
		console.log("[BACKEND] Recebendo atualização de config de ban:");
		console.log("[BACKEND] - ativo:", ativo);
		console.log(
			"[BACKEND] - config completo:",
			JSON.stringify(config, null, 2)
		);
		console.log(
			"[BACKEND] - cargos_perm_ban_antiban:",
			config?.cargos_perm_ban_antiban
		);
		console.log("[BACKEND] - cargo_antiban:", config?.cargo_antiban);

		const configToSave = {
			limite_infinito: config.limite_infinito || false,
			cargos_perm_ban_antiban: Array.isArray(config.cargos_perm_ban_antiban)
				? config.cargos_perm_ban_antiban
				: [],
			cargo_antiban: config.cargo_antiban || "",
			logs: {
				logs_ativo: config.logs?.logs_ativo || false,
				webhook_logs_ban: config.logs?.webhook_logs_ban || "",
			},
			proxy: {
				ativo: config.proxy?.ativo || false,
				servidor_proxy_invite: config.proxy?.servidor_proxy_invite || "",
			},
		};

		console.log(
			"[BACKEND] - Config a ser salvo:",
			JSON.stringify(configToSave, null, 2)
		);

		const configAtualizada = await banconfig.findOneAndUpdate(
			{ guildID: serverId },
			{
				$set: {
					ativo: ativo,
					config: configToSave,
				},
			},
			{
				new: true,
				upsert: true,
				setDefaultsOnInsert: true,
			}
		);
		console.log(
			"[BACKEND] Config atualizada no banco:",
			JSON.stringify(configAtualizada, null, 2)
		);
		res.json({
			sucesso: true,
			config: configAtualizada,
			mensagem: "Configuração de bans atualizada com sucesso!",
		});
	} catch (error) {
		console.error("Erro ao atualizar configuração de bans:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro ao salvar configurações",
		});
	}
});
router.get("/api/bans/limites", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		let limitesConfig = await limites.findOne({ guildID: serverId });
		if (!limitesConfig) {
			limitesConfig = await limites.create({
				guildID: serverId,
				ultimo_reset: new Date(),
				dias_reset: 7,
				cargos: [],
			});
		}
		res.json({
			sucesso: true,
			limites: limitesConfig,
		});
	} catch (error) {
		console.error("Erro ao buscar limites de bans:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro interno do servidor",
		});
	}
});
router.put("/api/bans/limites", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		const { cargos, dias_reset, bans_manuais, punicao_excesso } = req.body;

		console.log("[BACKEND] Recebendo atualização de limites:");
		console.log("[BACKEND] - dias_reset:", dias_reset);
		console.log("[BACKEND] - cargos:", JSON.stringify(cargos, null, 2));

		const vistos = new Set();
		const cargosToSave = (Array.isArray(cargos) ? cargos : [])
			.filter((cargo) => cargo?.cargoID && !vistos.has(cargo.cargoID) && vistos.add(cargo.cargoID))
			.map((cargo) => ({
				cargoID: String(cargo.cargoID),
				maximo: String(Math.min(9999, Math.max(0, Number.parseInt(cargo.maximo, 10) || 0))),
			}));
		const dias = Number.parseInt(dias_reset, 10);
		const tipoPunicao = ["nenhuma", "remover_cargos", "castigo"].includes(punicao_excesso?.tipo)
			? punicao_excesso.tipo
			: "nenhuma";

		console.log(
			"[BACKEND] - Cargos a serem salvos:",
			JSON.stringify(cargosToSave, null, 2)
		);

		const limitesAtualizados = await limites.findOneAndUpdate(
			{ guildID: serverId },
			{
				$set: {
					cargos: cargosToSave,
					dias_reset: Number.isFinite(dias) ? Math.min(365, Math.max(0, dias)) : 7,
					bans_manuais: {
						contar: bans_manuais?.contar !== false,
						bloquear: bans_manuais?.bloquear !== false,
					},
					punicao_excesso: {
						tipo: tipoPunicao,
						castigo_minutos: Math.min(40320, Math.max(1, Number.parseInt(punicao_excesso?.castigo_minutos, 10) || 60)),
					},
				},
			},
			{
				new: true,
				upsert: true,
				setDefaultsOnInsert: true,
			}
		);

		console.log(
			"[BACKEND] Limites atualizados no banco:",
			JSON.stringify(limitesAtualizados, null, 2)
		);

		res.json({
			sucesso: true,
			limites: limitesAtualizados,
			mensagem: "Limites de bans atualizados com sucesso!",
		});
	} catch (error) {
		console.error("Erro ao atualizar limites de bans:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro ao salvar limites",
		});
	}
});
router.get("/api/bans/lista", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		const page = parseInt(req.query.page) || 1;
		const limit = parseInt(req.query.limit) || 10;
		const skip = (page - 1) * limit;
		const filtro = { guildID: serverId };
		if (/^\d{17,20}$/.test(String(req.query.executor || ""))) filtro.executorID = String(req.query.executor);
		if (/^\d{17,20}$/.test(String(req.query.membro || ""))) filtro.membroID = String(req.query.membro);
		const totalBans = await bans.countDocuments(filtro);
		const listaBans = await bans
			.find(filtro)
			.sort({ data: -1 })
			.skip(skip)
			.limit(limit);
		const server = client.guilds.cache.get(serverId);
		const bansComInfo = await Promise.all(
			listaBans.map(async (ban) => {
				let executorInfo = null;
				let membroInfo = null;
				let desbanidoPorInfo = null;
				try {
					if (ban.executorID) {
						const executor = await client.users
							.fetch(ban.executorID)
							.catch(() => null);
						if (executor) {
							executorInfo = {
								id: executor.id,
								username: executor.username,
								discriminator: executor.discriminator,
								avatar: executor.displayAvatarURL({ dynamic: true }),
							};
						}
					}
					if (ban.membroID) {
						const membro = await client.users
							.fetch(ban.membroID)
							.catch(() => null);
						if (membro) {
							membroInfo = {
								id: membro.id,
								username: membro.username,
								discriminator: membro.discriminator,
								avatar: membro.displayAvatarURL({ dynamic: true }),
							};
						}
					}
					if (ban.desbanido_por) {
						const desbanidor = await client.users
							.fetch(ban.desbanido_por)
							.catch(() => null);
						if (desbanidor) {
							desbanidoPorInfo = {
								id: desbanidor.id,
								username: desbanidor.username,
								discriminator: desbanidor.discriminator,
								avatar: desbanidor.displayAvatarURL({ dynamic: true }),
							};
						}
					}
				} catch (error) {
					console.error("Erro ao buscar informações do usuário:", error);
				}
				return {
					_id: ban._id,
					guildID: ban.guildID,
					executorID: ban.executorID,
					membroID: ban.membroID,
					motivo: ban.motivo,
					data: ban.data,
					data_unban: ban.data_unban,
					desbanido_por: ban.desbanido_por,
					origem: ban.origem || "comando",
					desfeito: !!ban.desfeito,
					executorInfo,
					membroInfo,
					desbanidoPorInfo,
				};
			})
		);
		res.json({
			sucesso: true,
			bans: bansComInfo,
			paginacao: {
				pagina_atual: page,
				total_paginas: Math.ceil(totalBans / limit),
				total_items: totalBans,
				items_por_pagina: limit,
			},
		});
	} catch (error) {
		console.error("Erro ao buscar histórico de bans:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro ao carregar histórico",
		});
	}
});
router.get("/api/blacklist-cargos/config", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		let config = await blcargoconfig.findOne({ guildID: serverId });

		console.log("[BACKEND] 📖 Lendo config de blacklist do banco:");
		console.log(
			"[BACKEND] - Config completa:",
			JSON.stringify(config, null, 2)
		);
		console.log("[BACKEND] - cargos_bloqueados:", config?.cargos_bloqueados);
		console.log(
			"[BACKEND] - cargos_bloqueados Length:",
			config?.cargos_bloqueados?.length
		);

		if (!config) {
			config = await blcargoconfig.create({
				guildID: serverId,
				ativo: false,
				perms_gerenciar: {
					cargos_permitidos: [],
					usuarios_permitidos: [],
				},
				cargos_bloqueados: [],
			});
			console.log("[BACKEND] ➕ Config criada (não existia)");
		}
		res.json({
			sucesso: true,
			config: config,
		});
	} catch (error) {
		console.error("Erro ao buscar configuração de blacklist:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro interno do servidor",
		});
	}
});
router.put("/api/blacklist-cargos/config", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		const { ativo, perms_gerenciar, cargos_bloqueados } = req.body;

		console.log("\n=================== BLACKLIST UPDATE ===================");
		console.log(
			"[BACKEND] 📥 Body completo recebido:",
			JSON.stringify(req.body, null, 2)
		);
		console.log("[BACKEND] - ativo:", ativo, "| Tipo:", typeof ativo);
		console.log(
			"[BACKEND] - perms_gerenciar:",
			JSON.stringify(perms_gerenciar, null, 2)
		);
		console.log("[BACKEND] - cargos_bloqueados RAW:", cargos_bloqueados);
		console.log(
			"[BACKEND] - cargos_bloqueados Tipo:",
			typeof cargos_bloqueados,
			"| Array?",
			Array.isArray(cargos_bloqueados)
		);
		console.log(
			"[BACKEND] - cargos_bloqueados Length:",
			cargos_bloqueados?.length
		);
		console.log(
			"[BACKEND] - cargos_bloqueados JSON:",
			JSON.stringify(cargos_bloqueados, null, 2)
		);

		const permsToSave = {
			cargos_permitidos: Array.isArray(perms_gerenciar?.cargos_permitidos)
				? perms_gerenciar.cargos_permitidos
				: [],
			usuarios_permitidos: Array.isArray(perms_gerenciar?.usuarios_permitidos)
				? perms_gerenciar.usuarios_permitidos
				: [],
		};

		let cargosBloqueadosToSave = [];
		if (Array.isArray(cargos_bloqueados)) {
			cargosBloqueadosToSave = cargos_bloqueados;
		} else if (
			typeof cargos_bloqueados === "string" &&
			cargos_bloqueados.length > 0
		) {
			cargosBloqueadosToSave = [cargos_bloqueados];
			console.log(
				"[BACKEND] ⚠️ ATENÇÃO: cargos_bloqueados veio como string, convertendo para array:",
				cargosBloqueadosToSave
			);
		}

		console.log("\n[BACKEND] 💾 Dados processados para salvar:");
		console.log(
			"- Perms a serem salvas:",
			JSON.stringify(permsToSave, null, 2)
		);
		console.log(
			"- Cargos bloqueados a serem salvos:",
			JSON.stringify(cargosBloqueadosToSave, null, 2)
		);
		console.log("- Cargos bloqueados Length:", cargosBloqueadosToSave.length);

		const configAntes = await blcargoconfig.findOne({ guildID: serverId });
		console.log(
			"\n[BACKEND] 📋 Config ANTES da atualização:",
			JSON.stringify(configAntes, null, 2)
		);

		const configAtualizada = await blcargoconfig.findOneAndUpdate(
			{ guildID: serverId },
			{
				$set: {
					ativo: ativo,
					perms_gerenciar: permsToSave,
					cargos_bloqueados: cargosBloqueadosToSave,
				},
			},
			{
				new: true,
				upsert: true,
				setDefaultsOnInsert: true,
			}
		);

		console.log(
			"\n[BACKEND] ✅ Config DEPOIS da atualização (retornada):",
			JSON.stringify(configAtualizada, null, 2)
		);

		const verificacao = await blcargoconfig.findOne({ guildID: serverId });
		console.log(
			"\n[BACKEND] 🔍 VERIFICAÇÃO - Lendo do banco novamente:",
			JSON.stringify(verificacao, null, 2)
		);
		console.log(
			"[BACKEND] 🔍 cargos_bloqueados na verificação:",
			verificacao.cargos_bloqueados
		);
		console.log(
			"[BACKEND] 🔍 Length na verificação:",
			verificacao.cargos_bloqueados?.length
		);
		console.log("========================================================\n");

		res.json({
			sucesso: true,
			config: configAtualizada,
			mensagem: "Configuração de blacklist atualizada com sucesso!",
		});
	} catch (error) {
		console.error("❌ Erro ao atualizar configuração de blacklist:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro ao salvar configurações",
		});
	}
});
router.get("/api/blacklist-cargos/membros", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		const page = parseInt(req.query.page) || 1;
		const limit = parseInt(req.query.limit) || 10;
		const skip = (page - 1) * limit;
		const totalMembros = await blcargo.countDocuments({ guildID: serverId });
		const listaMembros = await blcargo
			.find({ guildID: serverId })
			.sort({ data: -1 })
			.skip(skip)
			.limit(limit);
		const server = client.guilds.cache.get(serverId);
		const membrosComInfo = await Promise.all(
			listaMembros.map(async (membro) => {
				let userInfo = null;
				let membroInfo = null;
				try {
					if (membro.userID) {
						const user = await client.users
							.fetch(membro.userID)
							.catch(() => null);
						if (user) {
							userInfo = {
								id: user.id,
								username: user.username,
								discriminator: user.discriminator,
								avatar: user.displayAvatarURL({ dynamic: true }),
							};
						}
					}
					if (membro.membroID) {
						const membroUser = await client.users
							.fetch(membro.membroID)
							.catch(() => null);
						if (membroUser) {
							membroInfo = {
								id: membroUser.id,
								username: membroUser.username,
								discriminator: membroUser.discriminator,
								avatar: membroUser.displayAvatarURL({ dynamic: true }),
							};
						}
					}
				} catch (error) {
					console.error("Erro ao buscar informações do usuário:", error);
				}
				return {
					_id: membro._id,
					guildID: membro.guildID,
					userID: membro.userID,
					membroID: membro.membroID,
					data: membro.data,
					userInfo,
					membroInfo,
				};
			})
		);
		res.json({
			sucesso: true,
			membros: membrosComInfo,
			paginacao: {
				pagina_atual: page,
				total_paginas: Math.ceil(totalMembros / limit),
				total_items: totalMembros,
				items_por_pagina: limit,
			},
		});
	} catch (error) {
		console.error("Erro ao buscar membros blacklisted:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro ao carregar membros",
		});
	}
});
router.delete(
	"/api/blacklist-cargos/membros/:id",
	forceAuth,
	async (req, res) => {
		try {
			const { id } = req.params;
			const serverId = process.env.ID_SERVIDOR;
			const membro = await blcargo.findOneAndDelete({
				_id: id,
				guildID: serverId,
			});
			if (!membro) {
				return res.status(404).json({
					sucesso: false,
					erro: "Membro não encontrado na blacklist",
				});
			}
			res.json({
				sucesso: true,
				mensagem: "Membro removido da blacklist com sucesso!",
			});
		} catch (error) {
			console.error("Erro ao remover membro da blacklist:", error);
			res.status(500).json({
				sucesso: false,
				erro: "Erro ao remover membro",
			});
		}
	}
);

router.get("/api/blacklist/config", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		let config = await blacklistconfig.findOne({ guildID: serverId });

		console.log("[BACKEND] 📖 Lendo config de blacklist de usuários do banco:");
		console.log(
			"[BACKEND] - Config completa:",
			JSON.stringify(config, null, 2)
		);

		if (!config) {
			config = await blacklistconfig.create({
				guildID: serverId,
				ativo: false,
				users_perm_bl: [],
				perms_gerenciar_bl: {
					cargos_permitidos: [],
					usuarios_permitidos: [],
				},
				logs: {
					ativo: false,
					canal_logs: "",
					webhook_logs_bl: "",
				},
			});
			console.log("[BACKEND] ➕ Config de blacklist criada (não existia)");
		} else if (!config.perms_gerenciar_bl) {
			config.perms_gerenciar_bl = {
				cargos_permitidos: [],
				usuarios_permitidos: [],
			};
			await config.save();
			console.log("[BACKEND] 🔄 Campo perms_gerenciar_bl inicializado");
		}

		res.json({
			sucesso: true,
			config: config,
		});
	} catch (error) {
		console.error("Erro ao buscar configuração de blacklist:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro interno do servidor",
		});
	}
});

router.put("/api/blacklist/config", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		const { ativo, perms_gerenciar_bl, logs } = req.body;

		console.log(
			"\n=================== BLACKLIST USUÁRIOS UPDATE ==================="
		);
		console.log(
			"[BACKEND] 📥 Body completo recebido:",
			JSON.stringify(req.body, null, 2)
		);
		console.log("[BACKEND] - ativo:", ativo, "| Tipo:", typeof ativo);
		console.log(
			"[BACKEND] - perms_gerenciar_bl:",
			JSON.stringify(perms_gerenciar_bl, null, 2)
		);
		console.log("[BACKEND] - logs:", JSON.stringify(logs, null, 2));

		const permsToSave = {
			cargos_permitidos: Array.isArray(perms_gerenciar_bl?.cargos_permitidos)
				? perms_gerenciar_bl.cargos_permitidos
				: [],
			usuarios_permitidos: Array.isArray(
				perms_gerenciar_bl?.usuarios_permitidos
			)
				? perms_gerenciar_bl.usuarios_permitidos
				: [],
		};

		const logsToSave = {
			ativo: logs?.ativo || false,
			canal_logs: logs?.canal_logs || "",
			webhook_logs_bl: logs?.webhook_logs_bl || "",
		};

		console.log("\n[BACKEND] 💾 Dados processados para salvar:");
		console.log(
			"- Perms a serem salvas:",
			JSON.stringify(permsToSave, null, 2)
		);
		console.log("- Logs a serem salvos:", JSON.stringify(logsToSave, null, 2));

		const configAtualizada = await blacklistconfig.findOneAndUpdate(
			{ guildID: serverId },
			{
				$set: {
					ativo: ativo,
					perms_gerenciar_bl: permsToSave,
					logs: logsToSave,
				},
			},
			{
				new: true,
				upsert: true,
				setDefaultsOnInsert: true,
			}
		);

		console.log(
			"\n[BACKEND] ✅ Config DEPOIS da atualização:",
			JSON.stringify(configAtualizada, null, 2)
		);
		console.log("========================================================\n");

		res.json({
			sucesso: true,
			config: configAtualizada,
			mensagem: "Configuração de blacklist atualizada com sucesso!",
		});
	} catch (error) {
		console.error("❌ Erro ao atualizar configuração de blacklist:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro ao salvar configurações",
		});
	}
});

router.get("/api/blacklist/membros", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		const page = parseInt(req.query.page) || 1;
		const limit = parseInt(req.query.limit) || 10;
		const skip = (page - 1) * limit;

		const totalMembros = await blacklist.countDocuments({ guildID: serverId });
		const listaMembros = await blacklist
			.find({ guildID: serverId })
			.sort({ data: -1 })
			.skip(skip)
			.limit(limit);

		const membrosComInfo = await Promise.all(
			listaMembros.map(async (membro) => {
				let autorInfo = null;
				let membroInfo = null;

				try {
					if (membro.autorID) {
						const autor = await client.users
							.fetch(membro.autorID)
							.catch(() => null);
						if (autor) {
							autorInfo = {
								id: autor.id,
								username: autor.username,
								discriminator: autor.discriminator,
								avatar: autor.displayAvatarURL({ dynamic: true }),
							};
						}
					}

					if (membro.membroID) {
						const membroUser = await client.users
							.fetch(membro.membroID)
							.catch(() => null);
						if (membroUser) {
							membroInfo = {
								id: membroUser.id,
								username: membroUser.username,
								discriminator: membroUser.discriminator,
								avatar: membroUser.displayAvatarURL({ dynamic: true }),
							};
						}
					}
				} catch (error) {
					console.error("Erro ao buscar informações do usuário:", error);
				}

				return {
					_id: membro._id,
					guildID: membro.guildID,
					membroID: membro.membroID,
					autorID: membro.autorID,
					motivo: membro.motivo,
					data: membro.data,
					autorInfo,
					membroInfo,
				};
			})
		);

		res.json({
			sucesso: true,
			membros: membrosComInfo,
			paginacao: {
				pagina_atual: page,
				total_paginas: Math.ceil(totalMembros / limit),
				total_items: totalMembros,
				items_por_pagina: limit,
			},
		});
	} catch (error) {
		console.error("Erro ao buscar membros blacklisted:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro ao carregar membros",
		});
	}
});

router.delete("/api/blacklist/membros/:id", forceAuth, async (req, res) => {
	try {
		const { id } = req.params;
		const serverId = process.env.ID_SERVIDOR;

		const membro = await blacklist.findOneAndDelete({
			_id: id,
			guildID: serverId,
		});

		if (!membro) {
			return res.status(404).json({
				sucesso: false,
				erro: "Membro não encontrado na blacklist",
			});
		}

		res.json({
			sucesso: true,
			mensagem: "Membro removido da blacklist com sucesso!",
		});
	} catch (error) {
		console.error("Erro ao remover membro da blacklist:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro ao remover membro",
		});
	}
});

module.exports = router;
