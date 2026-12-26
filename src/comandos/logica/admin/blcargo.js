const textoBot = require("../../../utils/textos").registrar("Blacklist de cargos", {
	blcargo__adicionado_por: "**{start}.** <@{membro_id}> — adicionado por <@{user_id}> em <t:{timestamp}:f>",
	blcargo__blacklist_cargos_pagina_total: "## {guild_name} - Blacklist de Cargos\n\n{linhas}\n\n-# Página {page} de {total_pages} • Total: {entries_length} membros",
	blcargo__comando_limite_cargos_esta: "> {emoji:erro} O comando de limite de cargos está `desativado`, use a Dashboard para ativar o sistema.",
	blcargo__voce_esta_lista_permissao: "> {emoji:erro} Você está na lista de permissão de usuários, mas não possui algum cargo configurado para usar este comando.",
	blcargo__voce_nao_tem_permissao: "> {emoji:erro} Você não tem permissão para usar o comando de blacklist de cargos.",
	blcargo__blacklist_cargos: "## {guild_name} - Blacklist de Cargos",
	blcargo__use_botoes_abaixo_para: "> Use os botões abaixo para adicionar/remover membros ou cargos na blacklist.\n\n-# {valor} \n",
	blcargo__use_botoes_abaixo_para_2: "> Use os botões abaixo para adicionar/remover membros ou cargos na blacklist.\n\n-# {valor} \n",
	blcargo__voce_esta_uma_interacao: "> {emoji:erro} Você já está em uma interação ativa, por favor aguarde a interação anterior ser concluída.",
	blcargo__nenhum_membro_selecionado: "> {emoji:erro} Nenhum membro selecionado.",
	blcargo__este_membro_esta_blacklist: "> {emoji:erro} Este membro já está na blacklist de cargos.",
	blcargo__voce_nao_pode_adicionar: "> {emoji:erro} Você não pode adicionar usuários com cargo igual ou superior ao seu.",
	blcargo__voce_nao_pode_adicionar_2: "> {emoji:erro} Você não pode adicionar você mesmo à blacklist de cargos.",
	blcargo__voce_nao_pode_adicionar_3: "> {emoji:erro} Você não pode adicionar o posse do servidor à blacklist de cargos.",
	blcargo__membro_adicionado_blacklist_cargos: "> {emoji:certo} Membro <@{membro_id}> adicionado à blacklist de cargos.",
	blcargo__ocorreu_erro_adicionar_membro: "> {emoji:erro} Ocorreu um erro ao adicionar o membro.",
	blcargo__este_membro_nao_esta: "> {emoji:info} Este membro não está na blacklist de cargos.",
	blcargo__membro_removido_blacklist_cargos: "> {emoji:certo} Membro <@{membro_id}> removido da blacklist de cargos.",
	blcargo__ocorreu_erro_remover_membro: "> {emoji:erro} Ocorreu um erro ao remover o membro.",
	blcargo__nenhum_membro_blacklist_cargos: "> {emoji:info} Nenhum membro na blacklist de cargos.",
	blcargo__ocorreu_erro_listar_blacklist: "> {emoji:erro} Ocorreu um erro ao listar a blacklist.",
	blcargo__ocorreu_erro_executar_comando: "> {emoji:erro} Ocorreu um erro ao executar o comando.",
});

const {
	PermissionFlagsBits,
	MessageFlags,
	ContainerBuilder,
	ButtonBuilder,
	ButtonStyle,
	SeparatorSpacingSize,
	UserSelectMenuBuilder,
	ActionRowBuilder,
} = require("discord.js");
require("../../../utils/functions");
const corDefault = 0xffffff;
const activeInteractions = new Set();
const ITEMS_PER_PAGE = 10;
const convertHexToNumber = (hexString) => {
	if (!hexString) return corDefault;
	const cleanHex = hexString.replace("#", "");
	return parseInt(cleanHex, 16);
};
const cacheManager = require("../../../utils/cache");
const { ehWhitelistGlobal } = require("../../../utils/whitelistGlobal");
const pegarCorEmbed = async (client) => {
	return await cacheManager.getEmbedColor();
};
const criarMensagemErro = async (client, mensagem) => {
	return new ContainerBuilder()
		.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
		.addTextDisplayComponents((textDisplay) =>
			textDisplay.setContent(mensagem)
		);
};
const criarPaginaLista = async (client, entries, page, guildName) => {
	const totalPages = Math.ceil(entries.length / ITEMS_PER_PAGE);
	const start = page * ITEMS_PER_PAGE;
	const end = start + ITEMS_PER_PAGE;
	const currentEntries = entries.slice(start, end);
	const linhas = currentEntries
		.map(
			(e, idx) =>
				textoBot("blcargo__adicionado_por", { start: start + idx + 1, membro_id: e.membroID, user_id: e.userID, timestamp: Math.floor(new Date(e.data).getTime() / 1000) })
		)
		.join("\n");
	const container = new ContainerBuilder()
		.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
		.addTextDisplayComponents((text) =>
			text.setContent(
				textoBot("blcargo__blacklist_cargos_pagina_total", { guild_name: guildName, linhas, page: page + 1, total_pages: totalPages, entries_length: entries.length })
			)
		)
		.addSeparatorComponents((separator) =>
			separator.setSpacing(SeparatorSpacingSize.Small)
		);
	if (totalPages > 1) {
		const components = [];
		components.push(
			new ButtonBuilder()
				.setCustomId(`list_prev_page_${page}`)
				.setEmoji(`${emoji("setacurtae")}`)
				.setStyle(ButtonStyle.Secondary)
				.setDisabled(page === 0)
		);
		components.push(
			new ButtonBuilder()
				.setCustomId(`list_page_info_${page}`)
				.setLabel(`${page + 1}/${totalPages}`)
				.setStyle(ButtonStyle.Secondary)
				.setDisabled(true)
		);
		components.push(
			new ButtonBuilder()
				.setCustomId(`list_next_page_${page}`)
				.setEmoji(`${emoji("setacurtad")}`)
				.setStyle(ButtonStyle.Secondary)
				.setDisabled(page >= totalPages - 1)
		);
		const actionRow = new ActionRowBuilder().addComponents(...components);
		container.addActionRowComponents(() => actionRow);
	}
	return { container, totalPages };
};
module.exports = {
	name: "blcargo",
	aliases: ["blc"],
	description: "Limita membros a receber cargos configurados",
	userPermissions: [PermissionFlagsBits.SendMessages],
	botPermissions: PermissionFlagsBits.Administrator,
	category: "Admin",
	cooldown: 10,
	dev: false,
	run: async (client, message, args, prefix, devs) => {
		try {
			const isDev = devs && devs.includes(message.author.id);
			const wlGlobal = await ehWhitelistGlobal(message.guild, message.author.id, "comandos");
			let blcargoconfig = await client.database.blcargoconfig.findOne({
				guildID: message.guild.id,
			});
			if (!blcargoconfig) {
				blcargoconfig = await new client.database.blcargoconfig({
					guildID: message.guild.id,
					ativo: false,
				}).save();
			}
			let blacklists = await client.database.blcargo.find({
				guildID: message.guild.id,
			});
			const executorMember = message.member;
			if (!blcargoconfig.ativo && !isDev) {
				const containerAviso = await criarMensagemErro(
					client,
					textoBot("blcargo__comando_limite_cargos_esta")
				);
				return message
					.reply({
						components: [containerAviso],
						flags: MessageFlags.IsComponentsV2,
					})
					.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 30000));
			}
			const temPermissaoGerenciarPorCargo = executorMember.roles.cache.some(
				(role) =>
					blcargoconfig.perms_gerenciar.cargos_permitidos.includes(role.id)
			);
			const temPermissaoGerenciarPorUsuario =
				blcargoconfig.perms_gerenciar.usuarios_permitidos.includes(
					executorMember.id
				);
			if (
				temPermissaoGerenciarPorUsuario &&
				!temPermissaoGerenciarPorCargo &&
				!isDev &&
				!wlGlobal
			) {
				const containerAviso = await criarMensagemErro(
					client,
					textoBot("blcargo__voce_esta_lista_permissao")
				);
				return message
					.reply({
						components: [containerAviso],
						flags: MessageFlags.IsComponentsV2,
					})
					.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 30000));
			}
			const permissaoGerenciar =
				isDev ||
				wlGlobal ||
				temPermissaoGerenciarPorCargo ||
				temPermissaoGerenciarPorUsuario;
			if (!permissaoGerenciar) {
				const containerAviso = await criarMensagemErro(
					client,
					textoBot("blcargo__voce_nao_tem_permissao")
				);
				return message
					.reply({
						components: [containerAviso],
						flags: MessageFlags.IsComponentsV2,
					})
					.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 30000));
			}
			const painel = new ContainerBuilder()
				.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
				.addTextDisplayComponents((textDisplay) =>
					textDisplay.setContent(
						textoBot("blcargo__blacklist_cargos", { guild_name: message.guild.name })
					)
				)
				.addSeparatorComponents((separator) =>
					separator.setSpacing(SeparatorSpacingSize.Small)
				)
				.addSectionComponents((section) =>
					section
						.addTextDisplayComponents((textDisplay) =>
							textDisplay.setContent(
								textoBot("blcargo__use_botoes_abaixo_para", { valor: blacklists.length <= 0
										? `${emoji("info")} \`Nenhum membro na blacklist de cargos.\``
										: `${emoji("users")} Membros na blacklist de cargos \`${blacklists.length}\`` })
							)
						)
						.setThumbnailAccessory((thumbnail) =>
							thumbnail
								.setDescription("Avatar do servidor")
								.setURL(message.guild.iconURL({ dynamic: true }))
						)
				)
				.addSeparatorComponents((separator) =>
					separator.setSpacing(SeparatorSpacingSize.Small)
				)
				.addActionRowComponents((actionRow) =>
					actionRow.setComponents(
						new ButtonBuilder()
							.setCustomId(`add_blcargo_${message.guild.id}`)
							.setLabel("Adicionar")
							.setStyle(ButtonStyle.Secondary),
						new ButtonBuilder()
							.setCustomId(`remove_blcargo_${message.guild.id}`)
							.setLabel("Remover")
							.setStyle(ButtonStyle.Secondary),
						new ButtonBuilder()
							.setCustomId(`list_blcargo_${message.guild.id}`)
							.setLabel("Listar")
							.setStyle(ButtonStyle.Secondary)
					)
				)
				.addSeparatorComponents((separator) =>
					separator.setSpacing(SeparatorSpacingSize.Small)
				);
			const msgPainel = await message.reply({
				components: [painel],
				flags: MessageFlags.IsComponentsV2,
			});
			const atualizarPainelPrincipal = async () => {
				try {
					const blacklistsAtualizada = await client.database.blcargo.find({
						guildID: message.guild.id,
					});
					const painelAtualizado = new ContainerBuilder()
						.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
						.addTextDisplayComponents((textDisplay) =>
							textDisplay.setContent(
								textoBot("blcargo__blacklist_cargos", { guild_name: message.guild.name })
							)
						)
						.addSeparatorComponents((separator) =>
							separator.setSpacing(SeparatorSpacingSize.Small)
						)
						.addSectionComponents((section) =>
							section
								.addTextDisplayComponents((textDisplay) =>
									textDisplay.setContent(
										textoBot("blcargo__use_botoes_abaixo_para_2", { valor: blacklistsAtualizada.length <= 0
												? `${emoji("info")} \`Nenhum membro na blacklist\``
												: `${emoji("users")} Membros na blacklist \`${blacklistsAtualizada.length}\`` })
									)
								)
								.setThumbnailAccessory((thumbnail) =>
									thumbnail
										.setDescription("Avatar do servidor")
										.setURL(message.guild.iconURL({ dynamic: true }))
								)
						)
						.addSeparatorComponents((separator) =>
							separator.setSpacing(SeparatorSpacingSize.Small)
						)
						.addActionRowComponents((actionRow) =>
							actionRow.setComponents(
								new ButtonBuilder()
									.setCustomId(`add_blcargo_${message.guild.id}`)
									.setLabel("Adicionar")
									.setStyle(ButtonStyle.Secondary),
								new ButtonBuilder()
									.setCustomId(`remove_blcargo_${message.guild.id}`)
									.setLabel("Remover")
									.setStyle(ButtonStyle.Secondary),
								new ButtonBuilder()
									.setCustomId(`list_blcargo_${message.guild.id}`)
									.setLabel("Listar")
									.setStyle(ButtonStyle.Secondary)
							)
						)
						.addSeparatorComponents((separator) =>
							separator.setSpacing(SeparatorSpacingSize.Small)
						);
					await msgPainel.edit({
						components: [painelAtualizado],
						flags: MessageFlags.IsComponentsV2,
					});
				} catch (error) {
					console.error("[BLCARGO] Erro ao atualizar painel principal:", error);
				}
			};
			const collector = msgPainel.createMessageComponentCollector({
				time: 300000,
				filter: (i) => i.user.id === message.author.id,
			});
			const paginationState = new Map();
			collector.on("collect", async (interaction) => {
				if (activeInteractions.has(interaction.user.id)) {
					const containerAviso = await criarMensagemErro(
						client,
						textoBot("blcargo__voce_esta_uma_interacao")
					);
					return interaction.reply({
						components: [containerAviso],
						flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
					});
				}
				if (
					interaction.customId.startsWith("list_prev_page_") ||
					interaction.customId.startsWith("list_next_page_")
				) {
					const currentPage = parseInt(interaction.customId.split("_").pop());
					const newPage = interaction.customId.startsWith("list_prev_page_")
						? currentPage - 1
						: currentPage + 1;
					const entries = paginationState.get(interaction.message.id);
					if (!entries) return;
					const { container } = await criarPaginaLista(
						client,
						entries,
						newPage,
						message.guild.name
					);
					await interaction.update({
						components: [container],
						flags: MessageFlags.IsComponentsV2,
					});
					return;
				}
				if (interaction.customId === `add_blcargo_${message.guild.id}`) {
					activeInteractions.add(interaction.user.id);
					await interaction.deferReply({ flags: MessageFlags.Ephemeral });
					const userSelectMenu = new UserSelectMenuBuilder()
						.setCustomId(`add_user_blcargo_${message.guild.id}`)
						.setPlaceholder("Selecione o membro para adicionar na blacklist")
						.setMinValues(1)
						.setMaxValues(1);
					const row = new ActionRowBuilder().addComponents(userSelectMenu);
					const reply = await interaction.editReply({ components: [row] });
					const selectCollector = reply.createMessageComponentCollector({
						time: 120000,
						filter: (i) =>
							i.user.id === interaction.user.id &&
							i.customId === `add_user_blcargo_${message.guild.id}`,
						max: 1,
					});
					selectCollector.on("collect", async (selectInteraction) => {
						try {
							const membroId = selectInteraction.values?.[0];
							if (!membroId) {
								const container = await criarMensagemErro(
									client,
									textoBot("blcargo__nenhum_membro_selecionado")
								);
								await selectInteraction.update({
									components: [container],
									flags: MessageFlags.IsComponentsV2,
								});
								return;
							}
							const jaExiste = await client.database.blcargo.findOne({
								guildID: message.guild.id,
								membroID: membroId,
							});
							if (jaExiste) {
								const container = await criarMensagemErro(
									client,
									textoBot("blcargo__este_membro_esta_blacklist")
								);
								await selectInteraction.update({
									components: [container],
									flags: MessageFlags.IsComponentsV2,
								});
								return;
							}
							const targetMember = await message.guild.members.fetch(membroId);
							if (targetMember && !isDev) {
								const executorMember = await message.guild.members.fetch(
									interaction.user.id
								);
								const executorHighestRole = executorMember.roles.highest;
								const targetHighestRole = targetMember.roles.highest;
								if (
									executorHighestRole.position <= targetHighestRole.position
								) {
									const container = await criarMensagemErro(
										client,
										textoBot("blcargo__voce_nao_pode_adicionar")
									);
									await selectInteraction.update({
										components: [container],
										flags: MessageFlags.IsComponentsV2,
									});
									return;
								}
							}
							await client.database.blcargo.create({
								guildID: message.guild.id,
								userID: selectInteraction.user.id,
								membroID: membroId,
							});
							if (membroId === interaction.user.id && !isDev) {
								const container = await criarMensagemErro(
									client,
									textoBot("blcargo__voce_nao_pode_adicionar_2")
								);
								await selectInteraction.update({
									components: [container],
									flags: MessageFlags.IsComponentsV2,
								});
								return;
							}
							if (membroId === message.guild.ownerId && !isDev) {
								const container = await criarMensagemErro(
									client,
									textoBot("blcargo__voce_nao_pode_adicionar_3")
								);
								await selectInteraction.update({
									components: [container],
									flags: MessageFlags.IsComponentsV2,
								});
								return;
							}
							try {
								const membro = await message.guild.members.fetch(membroId);
								if (membro) {
									const cargosBloqueados =
										blcargoconfig.cargos_bloqueados || [];
									const cargosParaRemover = membro.roles.cache
										.filter((role) => cargosBloqueados.includes(role.id))
										.map((role) => role.id);
									if (cargosParaRemover.length > 0) {
										await membro.roles.remove(
											cargosParaRemover,
											`[BLCARGO] Adicionado na blacklist de cargos por ${interaction.user.tag}`
										);
									}
								}
							} catch (err) {
								console.error(
									"[BLCARGO] Erro ao remover cargos bloqueados do membro:",
									err
								);
							}
							const containerOk = new ContainerBuilder()
								.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
								.addTextDisplayComponents((text) =>
									text.setContent(
										textoBot("blcargo__membro_adicionado_blacklist_cargos", { membro_id: membroId })
									)
								);
							await selectInteraction.update({
								components: [containerOk],
								flags: MessageFlags.IsComponentsV2,
							});
							await atualizarPainelPrincipal();
						} catch (error) {
							console.error(
								"[BLCARGO] Erro ao adicionar membro (collector):",
								error
							);
							const containerErr = await criarMensagemErro(
								client,
								textoBot("blcargo__ocorreu_erro_adicionar_membro")
							);
							try {
								await selectInteraction.update({
									components: [containerErr],
									flags: MessageFlags.IsComponentsV2,
								});
							} catch {}
						} finally {
							activeInteractions.delete(interaction.user.id);
						}
					});
					selectCollector.on("end", (collected, reason) => {
						if (reason === "time") {
							activeInteractions.delete(interaction.user.id);
						}
					});
				}
				if (interaction.customId === `remove_blcargo_${message.guild.id}`) {
					activeInteractions.add(interaction.user.id);
					await interaction.deferReply({ flags: MessageFlags.Ephemeral });
					const userSelectMenu = new UserSelectMenuBuilder()
						.setCustomId(`remove_user_blcargo_${message.guild.id}`)
						.setPlaceholder("Selecione o membro para remover da blacklist")
						.setMinValues(1)
						.setMaxValues(1);
					const row = new ActionRowBuilder().addComponents(userSelectMenu);
					const reply = await interaction.editReply({ components: [row] });
					const selectCollector = reply.createMessageComponentCollector({
						time: 120000,
						filter: (i) =>
							i.user.id === interaction.user.id &&
							i.customId === `remove_user_blcargo_${message.guild.id}`,
						max: 1,
					});
					selectCollector.on("collect", async (selectInteraction) => {
						try {
							const membroId = selectInteraction.values?.[0];
							if (!membroId) {
								const container = await criarMensagemErro(
									client,
									textoBot("blcargo__nenhum_membro_selecionado")
								);
								await selectInteraction.update({
									components: [container],
									flags: MessageFlags.IsComponentsV2,
								});
								return;
							}
							const existe = await client.database.blcargo.findOne({
								guildID: message.guild.id,
								membroID: membroId,
							});
							if (!existe) {
								const container = await criarMensagemErro(
									client,
									textoBot("blcargo__este_membro_nao_esta")
								);
								await selectInteraction.update({
									components: [container],
									flags: MessageFlags.IsComponentsV2,
								});
								return;
							}
							await client.database.blcargo.deleteOne({
								guildID: message.guild.id,
								membroID: membroId,
							});
							const containerOk = new ContainerBuilder()
								.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
								.addTextDisplayComponents((text) =>
									text.setContent(
										textoBot("blcargo__membro_removido_blacklist_cargos", { membro_id: membroId })
									)
								);
							await selectInteraction.update({
								components: [containerOk],
								flags: MessageFlags.IsComponentsV2,
							});
							await atualizarPainelPrincipal();
						} catch (error) {
							console.error(
								"[BLCARGO] Erro ao remover membro (collector):",
								error
							);
							const containerErr = await criarMensagemErro(
								client,
								textoBot("blcargo__ocorreu_erro_remover_membro")
							);
							try {
								await selectInteraction.update({
									components: [containerErr],
									flags: MessageFlags.IsComponentsV2,
								});
							} catch {}
						} finally {
							activeInteractions.delete(interaction.user.id);
						}
					});
					selectCollector.on("end", (collected, reason) => {
						if (reason === "time") {
							activeInteractions.delete(interaction.user.id);
						}
					});
				}
				if (interaction.customId === `list_blcargo_${message.guild.id}`) {
					activeInteractions.add(interaction.user.id);
					await interaction.deferReply({ flags: MessageFlags.Ephemeral });
					try {
						const entries = await client.database.blcargo.find({
							guildID: message.guild.id,
						});
						if (!entries || entries.length === 0) {
							const container = await criarMensagemErro(
								client,
								textoBot("blcargo__nenhum_membro_blacklist_cargos")
							);
							await interaction.editReply({
								components: [container],
								flags: MessageFlags.IsComponentsV2,
							});
							activeInteractions.delete(interaction.user.id);
							return;
						}
						const { container } = await criarPaginaLista(
							client,
							entries,
							0,
							message.guild.name
						);
						const reply = await interaction.editReply({
							components: [container],
							flags: MessageFlags.IsComponentsV2,
						});
						paginationState.set(reply.id, entries);
						const paginationCollector = reply.createMessageComponentCollector({
							time: 120000,
							filter: (i) => i.user.id === interaction.user.id,
						});
						paginationCollector.on("collect", async (pageInteraction) => {
							if (
								pageInteraction.customId.startsWith("list_prev_page_") ||
								pageInteraction.customId.startsWith("list_next_page_")
							) {
								const currentPage = parseInt(
									pageInteraction.customId.split("_").pop()
								);
								const newPage = pageInteraction.customId.startsWith(
									"list_prev_page_"
								)
									? currentPage - 1
									: currentPage + 1;
								const { container: newContainer } = await criarPaginaLista(
									client,
									entries,
									newPage,
									message.guild.name
								);
								await pageInteraction.update({
									components: [newContainer],
									flags: MessageFlags.IsComponentsV2,
								});
							}
						});
						paginationCollector.on("end", () => {
							paginationState.delete(reply.id);
						});
					} catch (error) {
						console.error("[BLCARGO] Erro ao listar membros:", error);
						const containerErr = await criarMensagemErro(
							client,
							textoBot("blcargo__ocorreu_erro_listar_blacklist")
						);
						await interaction
							.editReply({
								components: [containerErr],
								flags: MessageFlags.IsComponentsV2,
							})
							.catch(() => {});
					} finally {
						activeInteractions.delete(interaction.user.id);
					}
				}
			});
			collector.on("end", () => {
				msgPainel.delete().catch(() => {});
			});
		} catch (error) {
			console.error("[BLCARGO] Erro geral no comando:", error);
			const containerErr = await criarMensagemErro(
				client,
				textoBot("blcargo__ocorreu_erro_executar_comando")
			);
			return message
				.reply({
					components: [containerErr],
					flags: MessageFlags.IsComponentsV2,
				})
				.catch(() => {});
		}
	},
};
