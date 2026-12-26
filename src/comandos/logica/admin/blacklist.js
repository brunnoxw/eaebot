const textoBot = require("../../../utils/textos").registrar("Blacklist", {
	blacklist__staff: "{emoji:staff} Staff",
	blacklist__membro: "{emoji:users} Membro",
	blacklist__motivo: "{emoji:motivo} Motivo",
	blacklist__acao: "{emoji:unlock} Ação",
	blacklist__blacklist: "## {guild_name} - Blacklist",
	blacklist__use_botoes_abaixo_para: "> Use os botões abaixo para adicionar/remover membros à blacklist.\n\n-# {valor} \n",
	blacklist__motivo_adicionado_por: "**{start}.** <@{membro_id}> — motivo: `{motivo}`\n> Adicionado por <@{autor_id}> em <t:{timestamp}:f>",
	blacklist__lista_blacklist: "## {emoji:users} **{guild_name} - Lista da Blacklist**\n\n{linhas}",
	blacklist__sistema_blacklist_esta_desativado: "> {emoji:erro} O sistema de blacklist está `desativado`, use a **Dashboard** para ativar o sistema.",
	blacklist__voce_nao_tem_permissao: "> {emoji:erro} Você não tem permissão para usar o comando de blacklist.",
	blacklist__voce_esta_uma_interacao: "> {emoji:erro} Você já está em uma interação ativa, por favor aguarde a interação anterior ser concluída.",
	blacklist__adicionar_blacklist_digite_usuario: "## {emoji:ban} **Adicionar à Blacklist**\n\nDigite o usuário (mencione ou ID) e opcionalmente o motivo.\n\n> `@usuário motivo da blacklist`\n> `123456789012345678 motivo da blacklist`",
	blacklist__usuario: "> {emoji:erro} `@usuário` ou `ID`",
	blacklist__verifique_esta_correto_usuario: "> {emoji:erro} Verifique se o ID está correto ou se o usuário mencionado é válido.",
	blacklist__voce_nao_pode_adicionar: "> {emoji:erro} Você não pode adicionar usuários com cargo igual ou superior ao seu.",
	blacklist__voce_nao_pode_adicionar_2: "> {emoji:erro} Você não pode adicionar você mesmo à blacklist.",
	blacklist__voce_nao_pode_adicionar_3: "> {emoji:erro} Você não pode adicionar o dono do servidor à blacklist.",
	blacklist__voce_nao_pode_adicionar_4: "> {emoji:erro} Você não pode adicionar bots à blacklist.",
	blacklist__usuario_esta_blacklist: "> {emoji:erro} O usuário `{target_user_tag}` já está na blacklist.",
	blacklist__blacklist_2: "## {guild_name} - Blacklist",
	blacklist__adicionado_por_motivo: "{emoji:staff} **Adicionado por**\n`{author_username}`\n{emoji:motivo} **Motivo**\n `{motivo}`",
	blacklist__usuario_adicionado_blacklist_banido: "> {emoji:certo} Usuário `{target_user_tag}` adicionado à blacklist e banido.\n> {emoji:motivo} Motivo: `{motivo}`",
	blacklist__usuario_adicionado_blacklist_mas: "> {emoji:warn} Usuário `{target_user_tag}` adicionado à blacklist, mas não foi possível banir.\n> {emoji:motivo} Motivo da blacklist: `{motivo}`\n> {emoji:info} {motivo_ban_falhou}",
	blacklist__erro_interno_processar_solicitacao: "> {emoji:erro} Erro interno ao processar a solicitação.",
	blacklist__remover_blacklist_digite_usuario: "## {emoji:unlock} **Remover da Blacklist**\n\nDigite o usuário (mencione ou ID) para remover da blacklist.\n\n> `@usuário`\n> `123456789012345678`",
	blacklist__usuario_nao_esta_blacklist: "> {emoji:erro} O usuário `{target_user_tag}` não está na blacklist.",
	blacklist__usuario_removido_blacklist: "> {emoji:certo} Usuário `{target_user_tag}` removido da blacklist.",
	blacklist__nenhum_membro_blacklist: "> {emoji:info} Nenhum membro na blacklist.",
	blacklist__ocorreu_erro_listar_blacklist: "> {emoji:erro} Ocorreu um erro ao listar a blacklist.",
});

const {
	PermissionFlagsBits,
	MessageFlags,
	ContainerBuilder,
	ButtonBuilder,
	ButtonStyle,
	SeparatorSpacingSize,
	WebhookClient,
} = require("discord.js");
const cacheManager = require("../../../utils/cache");
const { corLog } = require("../../../utils/coresLog");
const { ehWhitelistGlobal } = require("../../../utils/whitelistGlobal");
const {
	containerLog,
	payloadV2,
	payloadWebhookV2,
} = require("../../../utils/componentesV2");
require("../../../utils/functions");
const activeInteractions = new Set();
const paginationState = new Map();
const corDefault = 0xffffff;
const ITEMS_PER_PAGE = 10;
const DEFAULT_USERS = [
	{ userID: "687022032726392839", setado_por: "dev", data: new Date() },
];
const convertHexToNumber = (hexString) =>
	hexString ? parseInt(hexString.replace("#", ""), 16) : corDefault;
const pegarCorEmbed = async (client) => {
	return await cacheManager.getEmbedColor();
};
const getConfig = async (client, guildId) => {
	let config = await client.database.blacklistconfig.findOne({
		guildID: guildId,
	});
	if (!config) {
		config = new client.database.blacklistconfig({
			guildID: guildId,
			ativo: false,
			users_perm_bl: DEFAULT_USERS,
		});
		await config.save();
	} else if (!config.users_perm_bl?.length) {
		config.users_perm_bl = DEFAULT_USERS;
		await config.save();
	}
	return config;
};
const criarMensagemErro = async (client, mensagem) => {
	return new ContainerBuilder()
		.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
		.addTextDisplayComponents((textDisplay) =>
			textDisplay.setContent(mensagem)
		);
};
const enviarLogBlacklist = async (client, guildId, tipo, dados) => {
	try {
		const config = await client.database.blacklistconfig.findOne({
			guildID: guildId,
		});
		if (!config?.logs?.ativo || !config.logs.canal_logs) return;
		const canalLogs = client.channels.cache.get(config.logs.canal_logs);
		if (!canalLogs) return;
		const guild = client.guilds.cache.get(guildId);
		const targetUser = await client.users
			.fetch(dados.membroID)
			.catch(() => null);
		const autorUser = await client.users
			.fetch(dados.autorID || dados.removido_por)
			.catch(() => null);
		if (tipo !== "adicionado" && tipo !== "removido") return;
		const containerLogBl = containerLog({
			cor: corLog(tipo === "adicionado" ? "saida" : "entrada"),
			titulo: `${guild.name} - Blacklist`,
			campos: [
				{
					nome: textoBot("blacklist__staff"),
					valor: `${autorUser}\n\`${autorUser?.username || "Desconhecido"}\``,
				},
				{
					nome: textoBot("blacklist__membro"),
					valor: `${targetUser}\n\`${targetUser?.username || "Desconhecido"}\``,
				},
				tipo === "adicionado"
					? { nome: textoBot("blacklist__motivo"), valor: `\`${dados.motivo}\`` }
					: { nome: textoBot("blacklist__acao"), valor: `\`Removido da Blacklist\`` },
			],
			thumbnail: targetUser?.displayAvatarURL({ dynamic: true }),
			rodape: `${guild.name} ©`,
		});
		await canalLogs.send(payloadV2(containerLogBl)).catch(() => {});
		if (config.logs.webhook_logs_bl) {
			const webhook = new WebhookClient({ url: config.logs.webhook_logs_bl });
			if (webhook && config.logs.ativo) {
				await webhook
					.send(
						payloadWebhookV2(containerLogBl, {
							username: guild.name,
							avatarURL: guild.iconURL({ dynamic: false }),
						})
					)
					.catch(() => {});
			}
		}
	} catch (error) {
		console.error("[BLACKLIST LOGS] Erro ao enviar log:", error);
	}
};
const criarPainel = async (client, guild, membrosCount) => {
	const cor = convertHexToNumber(await pegarCorEmbed(client));
	return new ContainerBuilder()
		.setAccentColor(cor)
		.addTextDisplayComponents((textDisplay) =>
			textDisplay.setContent(textoBot("blacklist__blacklist", { guild_name: guild.name }))
		)
		.addSeparatorComponents((separator) =>
			separator.setSpacing(SeparatorSpacingSize.Small)
		)
		.addSectionComponents((section) =>
			section
				.addTextDisplayComponents((textDisplay) =>
					textDisplay.setContent(
						textoBot("blacklist__use_botoes_abaixo_para", { valor: membrosCount === 0
								? `${emoji("info")} \`Nenhum membro na blacklist.\``
								: `${emoji("users")} Membros na blacklist \`${membrosCount}\`` })
					)
				)
				.setThumbnailAccessory((thumbnail) =>
					thumbnail
						.setDescription("Avatar do servidor")
						.setURL(guild.iconURL({ dynamic: true }))
				)
		)
		.addSeparatorComponents((separator) =>
			separator.setSpacing(SeparatorSpacingSize.Small)
		)
		.addActionRowComponents((actionRow) =>
			actionRow.setComponents(
				new ButtonBuilder()
					.setCustomId(`add_blacklist_${guild.id}`)
					.setLabel("Adicionar")
					.setStyle(ButtonStyle.Secondary),
				new ButtonBuilder()
					.setCustomId(`remove_blacklist_${guild.id}`)
					.setLabel("Remover")
					.setStyle(ButtonStyle.Secondary),
				new ButtonBuilder()
					.setCustomId(`list_blacklist_${guild.id}`)
					.setLabel("Listar")
					.setStyle(ButtonStyle.Secondary)
			)
		)
		.addSeparatorComponents((separator) =>
			separator.setSpacing(SeparatorSpacingSize.Small)
		);
};
const processarUsuario = async (content) => {
	const parts = content.trim().split(" ");
	if (parts.length < 1) return null;
	const mentionMatch = content.match(/<@!?(\d+)>/);
	if (mentionMatch) {
		return {
			userId: mentionMatch[1],
			motivo: parts.slice(1).join(" ") || "Nenhum motivo fornecido",
		};
	}
	const userId = parts[0];
	if (/^\d+$/.test(userId)) {
		return {
			userId,
			motivo: parts.slice(1).join(" ") || "Nenhum motivo fornecido",
		};
	}
	return null;
};
const verificarHierarquiaCargos = (executorMember, targetMember) => {
	if (!targetMember) return true;
	const executorHighestRole = executorMember.roles.highest;
	const targetHighestRole = targetMember.roles.highest;
	return executorHighestRole.position > targetHighestRole.position;
};
const criarPaginaLista = async (client, entries, page, guildName) => {
	const totalPages = Math.ceil(entries.length / ITEMS_PER_PAGE);
	const start = page * ITEMS_PER_PAGE;
	const end = start + ITEMS_PER_PAGE;
	const currentEntries = entries.slice(start, end);
	const linhas = currentEntries
		.map(
			(entry, idx) =>
				textoBot("blacklist__motivo_adicionado_por", { start: start + idx + 1, membro_id: entry.membroID, motivo: entry.motivo, autor_id: entry.autorID, timestamp: Math.floor(
					new Date(entry.data).getTime() / 1000
				) })
		)
		.join("\n\n");
	const container = new ContainerBuilder()
		.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
		.addTextDisplayComponents((textDisplay) =>
			textDisplay.setContent(
				textoBot("blacklist__lista_blacklist", { guild_name: guildName, linhas })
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
		container.addActionRowComponents((actionRow) =>
			actionRow.setComponents(...components)
		);
	}
	return { container, totalPages };
};
module.exports = {
	name: "blacklist",
	aliases: ["bl"],
	description: "Adiciona membros à blacklist",
	userPermissions: [PermissionFlagsBits.SendMessages],
	botPermissions: PermissionFlagsBits.Administrator,
	category: "Admin",
	cooldown: 10,
	dev: false,
	run: async (client, message, args, prefix, devs) => {
		const config = await getConfig(client, message.guild.id);
		if (!config.ativo) {
			const container = await criarMensagemErro(
				client,
				textoBot("blacklist__sistema_blacklist_esta_desativado")
			);
			return message
				.reply({ components: [container], flags: MessageFlags.IsComponentsV2 })
				.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 30000));
		}
		const hasPermission =
			config.users_perm_bl?.some((user) => user.userID === message.member.id) ||
			config.perms_gerenciar_bl?.cargos_permitidos?.some((cargoId) =>
				message.member.roles.cache.has(cargoId)
			) ||
			config.perms_gerenciar_bl?.usuarios_permitidos?.includes(
				message.member.id
			) ||
			(await ehWhitelistGlobal(message.guild, message.member.id, "comandos"));
		if (!hasPermission) {
			const container = await criarMensagemErro(
				client,
				textoBot("blacklist__voce_nao_tem_permissao")
			);
			return message
				.reply({ components: [container], flags: MessageFlags.IsComponentsV2 })
				.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 30000));
		}
		const membrosBlacklist = await client.database.blacklist.countDocuments({
			$or: [{ data_removido: null }, { data_removido: { $exists: false } }],
		});
		const painel = await criarPainel(client, message.guild, membrosBlacklist);
		const msgPainel = await message.reply({
			components: [painel],
			flags: MessageFlags.IsComponentsV2,
		});
		const collector = msgPainel.createMessageComponentCollector({
			time: 300000,
			filter: (i) => i.user.id === message.author.id,
		});
		collector.on("collect", async (interaction) => {
			if (activeInteractions.has(interaction.user.id)) {
				const container = await criarMensagemErro(
					client,
					textoBot("blacklist__voce_esta_uma_interacao")
				);
				return interaction.reply({
					components: [container],
					flags: [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral],
				});
			}
			if (interaction.customId === `add_blacklist_${message.guild.id}`) {
				activeInteractions.add(interaction.user.id);
				const containerInstrucao = await criarMensagemErro(
					client,
					textoBot("blacklist__adicionar_blacklist_digite_usuario")
				);
				await interaction.reply({
					components: [containerInstrucao],
					flags: [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral],
				});
				const messageCollector = message.channel.createMessageCollector({
					filter: (msg) => msg.author.id === message.author.id,
					time: 60000,
					max: 1,
				});
				messageCollector.on("collect", async (collectedMessage) => {
					try {
						const userData = await processarUsuario(collectedMessage.content);
						if (!userData) {
							const containerErro = await criarMensagemErro(
								client,
								textoBot("blacklist__usuario")
							);
							await interaction.editReply({ components: [containerErro] });
							await collectedMessage.delete().catch(() => {});
							return;
						}
						const targetUser = await client.users
							.fetch(userData.userId)
							.catch(() => null);
						if (!targetUser) {
							const containerErro = await criarMensagemErro(
								client,
								textoBot("blacklist__verifique_esta_correto_usuario")
							);
							await interaction.editReply({ components: [containerErro] });
							await collectedMessage.delete().catch(() => {});
							return;
						}
						const targetMember = await message.guild.members
							.fetch(targetUser.id)
							.catch(() => null);
						if (!verificarHierarquiaCargos(message.member, targetMember)) {
							const containerErro = await criarMensagemErro(
								client,
								textoBot("blacklist__voce_nao_pode_adicionar")
							);
							await interaction.editReply({ components: [containerErro] });
							await collectedMessage.delete().catch(() => {});
							return;
						}
						const targetId = targetMember?.id || targetUser.id;
						if (targetId === message.author.id) {
							const containerErro = await criarMensagemErro(
								client,
								textoBot("blacklist__voce_nao_pode_adicionar_2")
							);
							await interaction.editReply({ components: [containerErro] });
							await collectedMessage.delete().catch(() => {});
							return;
						}
						if (targetUser.id === message.guild.ownerId) {
							const containerErro = await criarMensagemErro(
								client,
								textoBot("blacklist__voce_nao_pode_adicionar_3")
							);
							await interaction.editReply({ components: [containerErro] });
							await collectedMessage.delete().catch(() => {});
							return;
						}
						if (targetUser.bot) {
							const containerErro = await criarMensagemErro(
								client,
								textoBot("blacklist__voce_nao_pode_adicionar_4")
							);
							await interaction.editReply({ components: [containerErro] });
							await collectedMessage.delete().catch(() => {});
							return;
						}
						const jaNaBlacklist = await client.database.blacklist.findOne({
							membroID: targetUser.id,
							$or: [
								{ data_removido: null },
								{ data_removido: { $exists: false } },
							],
						});
						if (jaNaBlacklist) {
							const containerErro = await criarMensagemErro(
								client,
								textoBot("blacklist__usuario_esta_blacklist", { target_user_tag: targetUser.tag })
							);
							await interaction.editReply({ components: [containerErro] });
							await collectedMessage.delete().catch(() => {});
							return;
						}
						let servidorConfigDB = await client.database.servidor.findOne({
							guildID: message.guild.id,
						});
						const validConviteProxy =
							servidorConfigDB?.config?.proxy?.servidor_proxy_invite &&
							/^https:\/\/discord\.gg\/[a-zA-Z0-9]+$/.test(
								servidorConfigDB.config.proxy.servidor_proxy_invite
							) &&
							servidorConfigDB.config.proxy.ativo;
						const blacklistEntry = await new client.database.blacklist({
							guildID: message.guild.id,
							membroID: targetUser.id,
							autorID: message.author.id,
							motivo: userData.motivo || "Nenhum motivo fornecido",
						}).save();
						await enviarLogBlacklist(client, message.guild.id, "adicionado", {
							membroID: targetUser.id,
							autorID: message.author.id,
							motivo: userData.motivo || "Nenhum motivo fornecido",
						});
						let banSucesso = false;
						let motivoBanFalhou = null;
						if (!targetMember) {
							motivoBanFalhou = "Usuário não está no servidor";
						} else if (!targetMember.bannable) {
							motivoBanFalhou = "Usuário tem cargo igual ou superior ao bot";
						}
						if (targetMember && targetMember.bannable) {
							try {
								const BlacklistadoDMContainer = new ContainerBuilder()
									.setAccentColor(
										convertHexToNumber(await pegarCorEmbed(client))
									)
									.addTextDisplayComponents((textDisplay) =>
										textDisplay.setContent(
											textoBot("blacklist__blacklist_2", { guild_name: message.guild.name })
										)
									)
									.addSeparatorComponents((separator) =>
										separator.setSpacing(SeparatorSpacingSize.Small)
									)
									.addSectionComponents((section) =>
										section
											.addTextDisplayComponents((textDisplay) =>
												textDisplay.setContent(
													textoBot("blacklist__adicionado_por_motivo", { author_username: message.author.username, motivo: userData.motivo || "Nenhum motivo fornecido" })
												)
											)
											.setThumbnailAccessory((thumbnail) =>
												thumbnail
													.setDescription("Avatar do usuário")
													.setURL(
														targetUser.displayAvatarURL({ dynamic: true })
													)
											)
									)
									.addSeparatorComponents((separator) =>
										separator.setSpacing(SeparatorSpacingSize.Small)
									)
									.addSectionComponents((section) => {
										section.addTextDisplayComponents((textDisplay) =>
											textDisplay.setContent(
												validConviteProxy
													? `Se você acredita que a blacklist foi injusta ou alvo de abuso de permissões, você pode solicitar a remoção da sua blacklist entrando na **[Proxy do servidor](${servidorConfigDB.config.proxy.servidor_proxy_invite})**.`
													: `Se você acredita que a blacklist foi injusta ou alvo de abuso de permissões, entre em contato com a administração do servidor.`
											)
										);
										section.setButtonAccessory((button) =>
											button
												.setLabel(
													validConviteProxy
														? "Proxy do servidor"
														: "Proxy não configurada"
												)
												.setStyle(ButtonStyle.Link)
												.setURL(
													validConviteProxy
														? servidorConfigDB.config.proxy
																.servidor_proxy_invite
														: "https://discord.gg/fiim"
												)
												.setDisabled(!validConviteProxy)
										);
										return section;
									});
								await targetUser
									.send({
										components: [BlacklistadoDMContainer],
										flags: MessageFlags.IsComponentsV2,
									})
									.catch(() => {});
								await targetMember.ban({
									reason: `Adicionado à blacklist por ${
										message.author.username
									} | Motivo: ${userData.motivo || "Nenhum motivo fornecido"}`,
									deleteMessageDays: 7,
								});
								banSucesso = true;
								motivoBanFalhou = null;
							} catch (banError) {
								motivoBanFalhou = `Erro ao executar o ban: ${banError.message}`;
							}
						}
						const membrosBlacklistAtualizado =
							await client.database.blacklist.countDocuments({
								$or: [
									{ data_removido: null },
									{ data_removido: { $exists: false } },
								],
							});
						const painelAtualizado = await criarPainel(
							client,
							message.guild,
							membrosBlacklistAtualizado
						);
						await msgPainel.edit({ components: [painelAtualizado] });
						if (banSucesso) {
							const containerSucesso = await criarMensagemErro(
								client,
								textoBot("blacklist__usuario_adicionado_blacklist_banido", { target_user_tag: targetUser.tag, motivo: userData.motivo || "Nenhum motivo fornecido" })
							);
							await interaction.editReply({ components: [containerSucesso] });
							await collectedMessage.delete().catch(() => {});
						} else {
							const containerAviso = await criarMensagemErro(
								client,
								textoBot("blacklist__usuario_adicionado_blacklist_mas", { target_user_tag: targetUser.tag, motivo: userData.motivo || "Nenhum motivo fornecido", motivo_ban_falhou: motivoBanFalhou })
							);
							await interaction.editReply({ components: [containerAviso] });
							await collectedMessage.delete().catch(() => {});
						}
					} catch (error) {
						console.error("[ERRO] Erro ao adicionar à blacklist:", error);
						const containerErro = await criarMensagemErro(
							client,
							textoBot("blacklist__erro_interno_processar_solicitacao")
						);
						await interaction.editReply({ components: [containerErro] });
						await collectedMessage.delete().catch(() => {});
					}
				});
				messageCollector.on("end", () => {
					activeInteractions.delete(interaction.user.id);
				});
			}
			if (interaction.customId === `remove_blacklist_${message.guild.id}`) {
				activeInteractions.add(interaction.user.id);
				const containerInstrucao = await criarMensagemErro(
					client,
					textoBot("blacklist__remover_blacklist_digite_usuario")
				);
				await interaction.reply({
					components: [containerInstrucao],
					flags: [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral],
				});
				const messageCollector = message.channel.createMessageCollector({
					filter: (msg) => msg.author.id === message.author.id,
					time: 60000,
					max: 1,
				});
				messageCollector.on("collect", async (collectedMessage) => {
					try {
						const content = collectedMessage.content.trim();
						const parts = content.split(" ");
						if (parts.length < 1) {
							const containerErro = await criarMensagemErro(
								client,
								textoBot("blacklist__usuario")
							);
							await interaction.editReply({ components: [containerErro] });
							await collectedMessage.delete().catch(() => {});
							return;
						}
						let targetUser;
						const mentionMatch = content.match(/<@!?(\d+)>/);
						if (mentionMatch) {
							targetUser = await client.users
								.fetch(mentionMatch[1])
								.catch(() => null);
						} else {
							const userId = parts[0];
							if (/^\d+$/.test(userId)) {
								targetUser = await client.users.fetch(userId).catch(() => null);
							}
						}
						if (!targetUser) {
							const containerErro = await criarMensagemErro(
								client,
								textoBot("blacklist__verifique_esta_correto_usuario")
							);
							await interaction.editReply({ components: [containerErro] });
							await collectedMessage.delete().catch(() => {});
							return;
						}
						const blacklistEntry = await client.database.blacklist.findOne({
							membroID: targetUser.id,
							$or: [
								{ data_removido: null },
								{ data_removido: { $exists: false } },
							],
						});
						if (!blacklistEntry) {
							const containerErro = await criarMensagemErro(
								client,
								textoBot("blacklist__usuario_nao_esta_blacklist", { target_user_tag: targetUser.tag })
							);
							await interaction.editReply({ components: [containerErro] });
							await collectedMessage.delete().catch(() => {});
							return;
						}
						await client.database.blacklist.deleteOne({
							_id: blacklistEntry._id,
						});
						await enviarLogBlacklist(client, message.guild.id, "removido", {
							membroID: targetUser.id,
							removido_por: message.author.id,
						});
						const membrosBlacklistAtualizado =
							await client.database.blacklist.countDocuments({
								$or: [
									{ data_removido: null },
									{ data_removido: { $exists: false } },
								],
							});
						const painelAtualizado = await criarPainel(
							client,
							message.guild,
							membrosBlacklistAtualizado
						);
						await msgPainel.edit({ components: [painelAtualizado] });
						await interaction.guild.members
							.unban(
								targetUser.id,
								`Removido da blacklist por ${message.author.username}`
							)
							.catch(() => {});
						const containerSucesso = await criarMensagemErro(
							client,
							textoBot("blacklist__usuario_removido_blacklist", { target_user_tag: targetUser.tag })
						);
						await interaction.editReply({ components: [containerSucesso] });
						await collectedMessage.delete().catch(() => {});
					} catch (error) {
						console.error("[ERRO] Erro ao remover da blacklist:", error);
						const containerErro = await criarMensagemErro(
							client,
							textoBot("blacklist__erro_interno_processar_solicitacao")
						);
						await interaction.editReply({ components: [containerErro] });
						await collectedMessage.delete().catch(() => {});
					}
				});
				messageCollector.on("end", () => {
					activeInteractions.delete(interaction.user.id);
				});
			}
			if (interaction.customId === `list_blacklist_${message.guild.id}`) {
				activeInteractions.add(interaction.user.id);
				await interaction.deferReply({ flags: MessageFlags.Ephemeral });
				try {
					const entries = await client.database.blacklist.find({
						$or: [
							{ data_removido: null },
							{ data_removido: { $exists: false } },
						],
					});
					if (!entries || entries.length === 0) {
						const container = await criarMensagemErro(
							client,
							textoBot("blacklist__nenhum_membro_blacklist")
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
					console.error("[BLACKLIST] Erro ao listar membros:", error);
					const containerErr = await criarMensagemErro(
						client,
						textoBot("blacklist__ocorreu_erro_listar_blacklist")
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
	},
};
