const textoBot = require("../../../utils/textos").registrar("Instagram (influencers)", {
	addinfluencer_slash__este_comando_pode_ser: "> {emoji:erro} Este comando só pode ser usado por membros do servidor!",
	addinfluencer_slash__voce_nao_tem_permissao: "> {emoji:erro} Você não tem permissão para usar este comando! Entre em contato com um administrador para configurar as permissões.",
	addinfluencer_slash__erro_verificar_permissoes_entre: "> {emoji:erro} Erro ao verificar permissões. Entre em contato com um administrador.",
	addinfluencer_slash__usuario_nao_encontrado: "> {emoji:erro} Usuário não encontrado!",
	addinfluencer_slash__voce_nao_pode_selecionar: "> {emoji:erro} Você não pode selecionar um bot como influencer!",
	addinfluencer_slash__usuario_selecionado_nao_membro: "> {emoji:erro} O usuário selecionado não é membro deste servidor!",
	addinfluencer_slash__tipo_arquivo_nao_suportado: "> {emoji:erro} **Tipo de arquivo não suportado!**\n\n**Arquivo enviado:** {media_attachment_name}\n**Formatos aceitos:** JPG, PNG, GIF, MP4, MOV, AVI, WEBM",
	addinfluencer_slash__sistema_instagram: "## Sistema instagram - {guild_name}",
	addinfluencer_slash__utilize_botoes_abaixo_para: "> Utilize os botões abaixo para configurar as redes sociais do influencer",
	addinfluencer_slash__usuario: "\n{emoji:users} **Usuário:** {target_user}(`{displayname}`)",
	addinfluencer_slash__instagram: "{emoji:instagram} **Instagram:** @{instagram_username}",
	addinfluencer_slash__tiktok: "{emoji:tiktok} **TikTok:** @{tiktok_username}",
	addinfluencer_slash__nenhuma_rede_social_configurada: "{emoji:link} **Nenhuma rede social configurada**",
	addinfluencer_slash__sociais_sao_opcionais_dados: "-# {emoji:warn} As sociais são opcionais. Os dados configurados serão preservados automaticamente no banco de dados.",
	addinfluencer_slash__2025_todos_direitos_reservados: "-# © 2025 {guild_name}. Todos os direitos reservados.",
	addinfluencer_slash__apenas_quem_executou_comando: "> {emoji:erro} Apenas quem executou o comando pode usar estes botões!",
	addinfluencer_slash__para_enviar_midia_use: "> {emoji:info} **Para enviar mídia, use a opção 'midia' no comando!**\n\n**Como usar:**\nDigite `/addinfluencer` novamente\nSelecione o usuário no campo 'usuario'\nAnexe sua mídia no campo 'midia'\nExecute o comando\n\n**Formatos suportados:** JPG, PNG, GIF, MP4, MOV, AVI, WEBM",
	addinfluencer_slash__tiktok_com_sucesso_influencer: "> {emoji:certo} **TikTok {valor} com sucesso!**\n{emoji:user2} **Influencer:** {display_name} ({target_user_tag})\n**Usuário:** @{username}",
	addinfluencer_slash__instagram_com_sucesso_influencer: "> {emoji:certo} **Instagram {valor} com sucesso!**\n{emoji:user2} **Influencer:** {display_name} ({target_user_tag})\n**Usuário:** @{username}",
	addinfluencer_slash__midia_obrigatoria_use_campo: "> {emoji:erro} **Mídia obrigatória!** Use o campo 'midia' no comando para anexar uma imagem ou vídeo.",
	addinfluencer_slash__canal_influencers_nao_encontrado: "> {emoji:erro} Canal de influencers não encontrado. Configure o canal nas configurações do servidor.",
	addinfluencer_slash__erro_criar_encontrar_webhook: "> {emoji:erro} Erro ao criar/encontrar webhook.",
	addinfluencer_slash__midia_recusada: "> {emoji:erro} Não consegui usar essa mídia: {motivo}.",
	addinfluencer_slash__post_influencer_com_sucesso: "> {emoji:certo} **Post do influencer {target_user} {action_text} com sucesso!**\n{valor}{valor2}\n{emoji:link} **Post ID:** {post_id}\n{valor3}",
	addinfluencer_slash__erro_finalizar_configuracao_tente: "> {emoji:erro} **Erro ao finalizar configuração!**\n\nTente novamente ou entre em contato com um administrador.",
});

const {
	ApplicationCommandType,
	PermissionFlagsBits,
	ApplicationCommandOptionType,
	ActionRowBuilder,
	ButtonBuilder,
	ButtonStyle,
	ModalBuilder,
	TextInputBuilder,
	TextInputStyle,
	TextDisplayBuilder,
	ThumbnailBuilder,
	SectionBuilder,
	SeparatorBuilder,
	SeparatorSpacingSize,
	MediaGalleryBuilder,
	MediaGalleryItemBuilder,
	ContainerBuilder,
	MessageFlags,
} = require("discord.js");
require("../../../utils/functions");
const { publicarInfluencer } = require("../../../eventos/eventosInfluencer");
const corDefault = 0xffffff;
const convertHexToNumber = (hexString) => {
	if (!hexString) return corDefault;
	const cleanHex = hexString.replace("#", "");
	return parseInt(cleanHex, 16);
};
const cacheManager = require("../../../utils/cache");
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
const criarMensagemSucesso = async (client, mensagem) => {
	return new ContainerBuilder()
		.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
		.addTextDisplayComponents((textDisplay) =>
			textDisplay.setContent(mensagem)
		);
};
function gerarPostId() {
	const chars =
		"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
	let result = "";
	for (let i = 0; i < 12; i++) {
		result += chars.charAt(Math.floor(Math.random() * chars.length));
	}
	return result;
}
module.exports = {
	name: "addinfluencer",
	description: "posta a foto de um influencer do servidor",
	type: ApplicationCommandType.ChatInput,
	options: [
		{
			name: "usuario",
			description: "Selecione o usuário influencer",
			type: ApplicationCommandOptionType.User,
			required: true,
		},
		{
			name: "midia",
			description: "Envie uma imagem, vídeo ou GIF do influencer",
			type: ApplicationCommandOptionType.Attachment,
			required: true,
		},
	],
	run: async (client, interaction) => {
		await interaction.deferReply({ flags: MessageFlags.Ephemeral });
		if (!interaction.member) {
			const containerErro = await criarMensagemErro(
				client,
				textoBot("addinfluencer_slash__este_comando_pode_ser")
			);
			return interaction.editReply({
				components: [containerErro],
				flags: MessageFlags.IsComponentsV2,
			});
		}
		try {
			let influencerConfig = await client.database.influencerconfig.findOne({
				guildID: interaction.guild.id,
			});
			if (!influencerConfig) {
				influencerConfig = new client.database.influencerconfig({
					guildID: interaction.guild.id,
					canal_influencers: "",
					permissoes: {
						tipo_permissao: "usuario",
						usuarios_autorizados: [],
					},
				});
				await influencerConfig.save();
			}
			let temPermissao = false;
			if (influencerConfig && influencerConfig.permissoes) {
				const permissoes = influencerConfig.permissoes;
				const userId = interaction.user.id;
				const userRoles = interaction.member.roles.cache.map((role) => role.id);
				if (permissoes.tipo_permissao === "cargo") {
					if (
						permissoes.cargos_autorizados &&
						permissoes.cargos_autorizados.length > 0
					) {
						temPermissao = permissoes.cargos_autorizados.some((cargoId) =>
							userRoles.includes(cargoId)
						);
					}
				} else if (permissoes.tipo_permissao === "usuario") {
					if (
						permissoes.usuarios_autorizados &&
						permissoes.usuarios_autorizados.length > 0
					) {
						temPermissao = permissoes.usuarios_autorizados.includes(userId);
					}
				}
			}
			if (!temPermissao) {
				const containerErro = await criarMensagemErro(
					client,
					textoBot("addinfluencer_slash__voce_nao_tem_permissao")
				);
				return interaction.editReply({
					components: [containerErro],
					flags: MessageFlags.IsComponentsV2,
				});
			}
		} catch (error) {
			console.error("Erro ao verificar permissão de influencer:", error);
			const containerErro = await criarMensagemErro(
				client,
				textoBot("addinfluencer_slash__erro_verificar_permissoes_entre")
			);
			return interaction.editReply({
				components: [containerErro],
				flags: MessageFlags.IsComponentsV2,
			});
		}
		const targetUser = interaction.options.getUser("usuario");
		const targetMember = interaction.options.getMember("usuario");
		const mediaAttachment = interaction.options.getAttachment("midia");
		if (!targetUser) {
			const containerErro = await criarMensagemErro(
				client,
				textoBot("addinfluencer_slash__usuario_nao_encontrado")
			);
			return interaction.editReply({
				components: [containerErro],
				flags: MessageFlags.IsComponentsV2,
			});
		}
		if (targetUser.bot) {
			const containerErro = await criarMensagemErro(
				client,
				textoBot("addinfluencer_slash__voce_nao_pode_selecionar")
			);
			return interaction.editReply({
				components: [containerErro],
				flags: MessageFlags.IsComponentsV2,
			});
		}
		if (!targetMember) {
			const containerErro = await criarMensagemErro(
				client,
				textoBot("addinfluencer_slash__usuario_selecionado_nao_membro")
			);
			return interaction.editReply({
				components: [containerErro],
				flags: MessageFlags.IsComponentsV2,
			});
		}
		let influencerData = {
			user: targetUser,
			member: targetMember,
			mediaUrl: null,
			mediaFilename: null,
			mediaType: null,
			tiktok: null,
			instagram: null,
		};
		try {
			const existingInfluencer = await client.database.influencer.findOne({
				guildID: interaction.guild.id,
				userID: targetUser.id,
			});
			if (existingInfluencer) {
				if (existingInfluencer.instagram?.username) {
					influencerData.instagram = {
						username: existingInfluencer.instagram.username,
					};
				}
				if (existingInfluencer.tiktok?.username) {
					influencerData.tiktok = {
						username: existingInfluencer.tiktok.username,
					};
				}
			}
		} catch (error) {
			console.error("Erro ao buscar dados existentes do influencer:", error);
		}
		if (mediaAttachment) {
			const supportedTypes = [
				"jpg",
				"jpeg",
				"png",
				"gif",
				"mp4",
				"mov",
				"avi",
				"webm",
			];
			const fileExtension = mediaAttachment.name.split(".").pop().toLowerCase();
			if (!supportedTypes.includes(fileExtension)) {
				const containerErro = await criarMensagemErro(
					client,
					textoBot("addinfluencer_slash__tipo_arquivo_nao_suportado", { media_attachment_name: mediaAttachment.name })
				);
				return interaction.editReply({
					components: [containerErro],
					flags: MessageFlags.IsComponentsV2,
				});
			}
			const videoTypes = ["mp4", "mov", "avi", "webm"];
			const isVideo = videoTypes.includes(fileExtension);

			influencerData.mediaUrl = mediaAttachment.url;
			influencerData.mediaFilename = mediaAttachment.name;
			influencerData.mediaType = isVideo ? "video" : "image";
		}
		let currentMessage = null;
		async function createComponents() {
			const containerBuilder = new ContainerBuilder().setAccentColor(
				convertHexToNumber(await pegarCorEmbed(client))
			);
			containerBuilder.addSectionComponents(
				new SectionBuilder()
					.setThumbnailAccessory(
						new ThumbnailBuilder().setURL(
							targetUser.displayAvatarURL({ dynamic: true, size: 256 })
						)
					)
					.addTextDisplayComponents(
						new TextDisplayBuilder().setContent(
							textoBot("addinfluencer_slash__sistema_instagram", { guild_name: interaction.guild.name })
						),
						new TextDisplayBuilder().setContent(
							textoBot("addinfluencer_slash__utilize_botoes_abaixo_para")
						),
						new TextDisplayBuilder().setContent(
							textoBot("addinfluencer_slash__usuario", { target_user: targetUser, displayname: targetUser?.displayname || targetUser.username })
						)
					)
			);
			containerBuilder.addSeparatorComponents(
				new SeparatorBuilder()
					.setSpacing(SeparatorSpacingSize.Large)
					.setDivider(true)
			);
			if (influencerData.mediaUrl) {
				containerBuilder.addMediaGalleryComponents(
					new MediaGalleryBuilder().addItems(
						new MediaGalleryItemBuilder().setURL(influencerData.mediaUrl)
					)
				);
				containerBuilder.addSeparatorComponents(
					new SeparatorBuilder()
						.setSpacing(SeparatorSpacingSize.Large)
						.setDivider(true)
				);
			}
			const tiktokLabel = influencerData.tiktok
				? `@${influencerData.tiktok.username}`
				: "tiktok nao configurado";
			const instagramLabel = influencerData.instagram
				? `@${influencerData.instagram.username}`
				: "instagram nao definido";
			const tiktokUrl = influencerData.tiktok
				? `https://tiktok.com/@${influencerData.tiktok.username}`
				: "https://google.com";
			const instagramUrl = influencerData.instagram
				? `https://instagram.com/${influencerData.instagram.username}`
				: "https://google.com";
			const redesSociaisStatus = [];
			if (influencerData.instagram) {
				redesSociaisStatus.push(
					textoBot("addinfluencer_slash__instagram", { instagram_username: influencerData.instagram.username })
				);
			}
			if (influencerData.tiktok) {
				redesSociaisStatus.push(
					textoBot("addinfluencer_slash__tiktok", { tiktok_username: influencerData.tiktok.username })
				);
			}
			if (redesSociaisStatus.length === 0) {
				redesSociaisStatus.push(
					textoBot("addinfluencer_slash__nenhuma_rede_social_configurada")
				);
			}
			containerBuilder
				.addTextDisplayComponents(
					new TextDisplayBuilder().setContent(redesSociaisStatus.join("\n"))
				)
				.addSeparatorComponents(
					new SeparatorBuilder()
						.setSpacing(SeparatorSpacingSize.Large)
						.setDivider(true)
				)
				.addActionRowComponents(
					new ActionRowBuilder().addComponents(
						new ButtonBuilder()
							.setStyle(ButtonStyle.Secondary)
							.setLabel("Postar")
							.setEmoji(`${emoji("enviar")}`)
							.setCustomId("finalizar_influencer"),
						new ButtonBuilder()
							.setStyle(ButtonStyle.Secondary)
							.setLabel(
								influencerData.tiktok ? "Editar tiktok" : "Configurar tiktok"
							)
							.setEmoji(
								`${influencerData.tiktok ? emoji("tiktok") : emoji("add")}`
							)
							.setCustomId("436953ae10a84217db5f9763455dce1b"),
						new ButtonBuilder()
							.setStyle(ButtonStyle.Secondary)
							.setLabel(
								influencerData.instagram
									? "Editar instagram"
									: "Configurar instagram"
							)
							.setEmoji(
								`${influencerData.instagram ? emoji("instagram") : emoji("add")}`
							)
							.setCustomId("d9a6394b9f7541a89bf5ff9b0bd1ff94")
					)
				)
				.addActionRowComponents(
					new ActionRowBuilder().addComponents(
						new ButtonBuilder()
							.setStyle(ButtonStyle.Link)
							.setLabel(tiktokLabel)
							.setDisabled(!influencerData.tiktok)
							.setURL(tiktokUrl),
						new ButtonBuilder()
							.setStyle(ButtonStyle.Link)
							.setLabel(instagramLabel)
							.setDisabled(!influencerData.instagram)
							.setURL(instagramUrl)
					)
				)
				.addSeparatorComponents(
					new SeparatorBuilder()
						.setSpacing(SeparatorSpacingSize.Large)
						.setDivider(true)
				)
				.addTextDisplayComponents(
					new TextDisplayBuilder().setContent(
						textoBot("addinfluencer_slash__sociais_sao_opcionais_dados")
					),
					new TextDisplayBuilder().setContent(
						textoBot("addinfluencer_slash__2025_todos_direitos_reservados", { guild_name: interaction.guild.name })
					)
				);
			return [containerBuilder];
		}
		async function updateMessage() {
			const updatedComponents = await createComponents();
			let updateResponse = {
				components: updatedComponents,
				flags: MessageFlags.IsComponentsV2,
			};
			try {
				if (currentMessage) {
					try {
						await interaction.channel.messages.fetch(currentMessage.id);
						await currentMessage.edit(updateResponse);
						return true;
					} catch (fetchError) {
						if (fetchError.code === 10008) {
							currentMessage = await interaction.editReply(updateResponse);
							return true;
						}
						throw fetchError;
					}
				}
				return false;
			} catch (error) {
				try {
					currentMessage = await interaction.editReply(updateResponse);
					return true;
				} catch (recreateError) {
					return false;
				}
			}
		}
		const components = await createComponents();
		const response = {
			components: components,
			flags: MessageFlags.IsComponentsV2,
		};
		currentMessage = await interaction.editReply(response);
		const collector = currentMessage.createMessageComponentCollector({
			time: 300000,
		});
		const messageCheckInterval = setInterval(async () => {
			if (!currentMessage) return;
			try {
				await interaction.channel.messages.fetch(currentMessage.id);
			} catch (error) {
				if (error.code === 10008) {
					try {
						const recreateResponse = {
							components: await createComponents(),
							flags: MessageFlags.IsComponentsV2,
						};
						currentMessage = await interaction.editReply(recreateResponse);
					} catch (recreateError) {
						collector.stop("message_deleted");
						clearInterval(messageCheckInterval);
					}
				}
			}
		}, 10000);
		collector.on("end", (collected, reason) => {
			clearInterval(messageCheckInterval);
		});
		collector.on("collect", async (buttonInteraction) => {
			if (buttonInteraction.user.id !== interaction.user.id) {
				const containerErro = await criarMensagemErro(
					client,
					textoBot("addinfluencer_slash__apenas_quem_executou_comando")
				);
				return buttonInteraction.reply({
					components: [containerErro],
					flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
				});
			}
			if (buttonInteraction.customId === "9f8dbe44be954545ca6604503ddef3d0") {
				const containerInfo = await criarMensagemSucesso(
					client,
					textoBot("addinfluencer_slash__para_enviar_midia_use")
				);
				await buttonInteraction.reply({
					components: [containerInfo],
					flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
				});
			}
			if (buttonInteraction.customId === "436953ae10a84217db5f9763455dce1b") {
				const modal = new ModalBuilder()
					.setCustomId("tiktok_modal")
					.setTitle(
						influencerData.tiktok ? "Editar TikTok" : "Configurar TikTok"
					);
				const usernameInput = new TextInputBuilder()
					.setCustomId("tiktok_username")
					.setLabel("TikTok (usuário ou link)")
					.setPlaceholder("@usuario, usuario, ou https://tiktok.com/@usuario")
					.setStyle(TextInputStyle.Short)
					.setRequired(true);
				if (influencerData.tiktok?.username) {
					usernameInput.setValue(influencerData.tiktok.username);
				}
				const actionRow1 = new ActionRowBuilder().addComponents(usernameInput);
				modal.addComponents(actionRow1);
				await buttonInteraction.showModal(modal);
				try {
					const modalSubmit = await buttonInteraction.awaitModalSubmit({
						time: 120000,
						filter: (i) =>
							i.customId === "tiktok_modal" &&
							i.user.id === buttonInteraction.user.id,
					});
					await modalSubmit.deferReply({ flags: MessageFlags.Ephemeral });
					let rawInput = modalSubmit.fields
						.getTextInputValue("tiktok_username")
						.trim();
					let username = "";
					if (rawInput.includes("tiktok.com/")) {
						const match = rawInput.match(/tiktok\.com\/@?([^/?&\s]+)/i);
						username = match ? match[1] : rawInput;
					} else {
						username = rawInput.replace(/^@+/, "");
					}
					const wasEditing = influencerData.tiktok !== null;
					influencerData.tiktok = {
						username: username,
					};
					await updateMessage();
					const containerSucesso = await criarMensagemSucesso(
						client,
						textoBot("addinfluencer_slash__tiktok_com_sucesso_influencer", { valor: wasEditing ? "atualizado" : "configurado", display_name: targetUser.displayName, target_user_tag: targetUser.tag, username })
					);
					await modalSubmit.editReply({
						components: [containerSucesso],
						flags: MessageFlags.IsComponentsV2,
					});
				} catch (error) {}
			}
			if (buttonInteraction.customId === "d9a6394b9f7541a89bf5ff9b0bd1ff94") {
				const modal = new ModalBuilder()
					.setCustomId("instagram_modal")
					.setTitle(
						influencerData.instagram
							? "Editar Instagram"
							: "Configurar Instagram"
					);
				const usernameInput = new TextInputBuilder()
					.setCustomId("instagram_username")
					.setLabel("Instagram (usuário ou link)")
					.setPlaceholder("@usuario, usuario, ou https://instagram.com/usuario")
					.setStyle(TextInputStyle.Short)
					.setRequired(true);
				if (influencerData.instagram?.username) {
					usernameInput.setValue(influencerData.instagram.username);
				}
				const actionRow1 = new ActionRowBuilder().addComponents(usernameInput);
				modal.addComponents(actionRow1);
				await buttonInteraction.showModal(modal);
				try {
					const modalSubmit = await buttonInteraction.awaitModalSubmit({
						time: 120000,
						filter: (i) =>
							i.customId === "instagram_modal" &&
							i.user.id === buttonInteraction.user.id,
					});
					await modalSubmit.deferReply({ flags: MessageFlags.Ephemeral });
					let rawInput = modalSubmit.fields
						.getTextInputValue("instagram_username")
						.trim();
					let username = "";
					if (
						rawInput.includes("instagram.com/") ||
						rawInput.includes("instagr.am/")
					) {
						const match = rawInput.match(
							/(?:instagram\.com|instagr\.am)\/([^/?&\s]+)/i
						);
						username = match ? match[1] : rawInput;
					} else {
						username = rawInput.replace(/^@+/, "");
					}
					const wasEditing = influencerData.instagram !== null;
					influencerData.instagram = {
						username: username,
					};
					await updateMessage();
					const containerSucesso = await criarMensagemSucesso(
						client,
						textoBot("addinfluencer_slash__instagram_com_sucesso_influencer", { valor: wasEditing ? "atualizado" : "configurado", display_name: targetUser.displayName, target_user_tag: targetUser.tag, username })
					);
					await modalSubmit.editReply({
						components: [containerSucesso],
						flags: MessageFlags.IsComponentsV2,
					});
				} catch (error) {}
			}
			if (buttonInteraction.customId === "finalizar_influencer") {
				await buttonInteraction.deferReply({ flags: MessageFlags.Ephemeral });
				try {
					const influencerConfig =
						await client.database.influencerconfig.findOne({
							guildID: interaction.guild.id,
						});
					if (!influencerData.mediaUrl) {
						const containerErro = await criarMensagemErro(
							client,
							textoBot("addinfluencer_slash__midia_obrigatoria_use_campo")
						);
						return buttonInteraction.editReply({
							components: [containerErro],
							flags: MessageFlags.IsComponentsV2,
						});
					}
					const existingInfluencer = await client.database.influencer.findOne({
						guildID: interaction.guild.id,
						userID: targetUser.id,
					});
					const canalInfluencersId =
						influencerConfig?.canal_influencers;
					const influencerChannel =
						interaction.guild.channels.cache.get(canalInfluencersId);
					if (!influencerChannel) {
						const containerErro = await criarMensagemErro(
							client,
							textoBot("addinfluencer_slash__canal_influencers_nao_encontrado")
						);
						return buttonInteraction.editReply({
							components: [containerErro],
							flags: MessageFlags.IsComponentsV2,
						});
					}
					let webhooks = await influencerChannel
						.fetchWebhooks()
						.catch(() => []);
					console.log(
						`[DEBUG] Webhooks encontrados: ${webhooks.size || webhooks.length}`
					);
					const webhookConfig = influencerConfig?.webhook_config || {};
					const prefixoNome = webhookConfig.prefixo_nome_webhook || "";
					const usarAvatarUsuario = webhookConfig.usar_avatar_usuario !== false;
					const webhookName = prefixoNome
						? `${prefixoNome}${targetUser.username}`
						: targetUser.username;
					const webhookArray =
						webhooks instanceof Map ? Array.from(webhooks.values()) : webhooks;
					let webhook = webhookArray.find((w) => w.token) || null;
					console.log(
						`[DEBUG] Webhook existente encontrado: ${webhook ? "SIM" : "NÃO"}`
					);
					if (!webhook) {
						console.log(`[DEBUG] Criando novo webhook: ${webhookName}`);
						const avatarUrl = usarAvatarUsuario
							? targetUser.displayAvatarURL({ dynamic: false })
							: null;
						webhook = await influencerChannel
							.createWebhook({
								name: webhookName,
								avatar: avatarUrl,
							})
							.catch(() => null);
					} else {
						console.log(
							`[DEBUG] Editando webhook existente: ${webhook.name} -> ${webhookName}`
						);
						const avatarUrl = usarAvatarUsuario
							? targetUser.displayAvatarURL({ dynamic: false })
							: null;
						webhook = await webhook
							.edit({
								name: webhookName,
								avatar: avatarUrl,
							})
							.catch((error) => {
								console.error(
									`[DEBUG] Erro ao editar webhook: ${error.message}`
								);
								return webhook;
							});
					}
					if (!webhook) {
						const containerErro = await criarMensagemErro(
							client,
							textoBot("addinfluencer_slash__erro_criar_encontrar_webhook")
						);
						return buttonInteraction.editReply({
							components: [containerErro],
							flags: MessageFlags.IsComponentsV2,
						});
					}
					let postId = gerarPostId();
					const existPostID = await client.database.influencer.findOne({
						"posts.postID": postId,
					});
					if (existPostID) {
						postId = gerarPostId();
					}
					let instaUsername = null;
					if (influencerData.instagram?.username) {
						instaUsername = influencerData.instagram.username.replace("@", "");
					}
					let tiktokUsername = null;
					if (influencerData.tiktok?.username) {
						tiktokUsername = influencerData.tiktok.username.replace("@", "");
					}
					const publicado = await publicarInfluencer({
						guild: interaction.guild,
						webhook,
						alvo: targetMember,
						userID: targetUser.id,
						postID: postId,
						urlMidia: influencerData.mediaUrl,
						instagram: instaUsername,
						tiktok: tiktokUsername,
					});
					const newPost = {
						postID: postId,
						...publicado,
						curtidas: 0,
						usuariosCurtiram: [],
						createdBy: interaction.user.id,
						createdAt: new Date(),
					};
					if (existingInfluencer) {
						const updateData = {
							$set: {
								username: targetUser.username,
								displayName: targetUser.displayName,
								tag: targetUser.tag,
								isActive: true,
								updatedAt: new Date(),
							},
							$push: { posts: newPost },
							$inc: { totalPosts: 1 },
						};
						if (instaUsername) {
							updateData.$set["instagram.username"] = instaUsername;
						}
						if (tiktokUsername) {
							updateData.$set["tiktok.username"] = tiktokUsername;
						}
						await client.database.influencer.findOneAndUpdate(
							{ guildID: interaction.guild.id, userID: targetUser.id },
							updateData
						);
					} else {
						await client.database.influencer.create({
							guildID: interaction.guild.id,
							userID: targetUser.id,
							username: targetUser.username,
							displayName: targetUser.displayName,
							tag: targetUser.tag,
							instagram: {
								username: instaUsername,
							},
							tiktok: {
								username: tiktokUsername,
							},
							posts: [newPost],
							totalPosts: 1,
							totalCurtidas: 0,
							isActive: true,
							createdBy: interaction.user.id,
						});
					}
					const isUpdate = existingInfluencer !== null;
					const actionText = isUpdate ? "atualizado" : "criado";
					const containerSucesso = await criarMensagemSucesso(
						client,
						textoBot("addinfluencer_slash__post_influencer_com_sucesso", { target_user: targetUser, action_text: actionText, valor: instaUsername ? `${emoji("instagram")} **Instagram:** @${instaUsername}` : "", valor2: tiktokUsername ? `\n${emoji("tiktok")} **TikTok:** @${tiktokUsername}` : "", post_id: postId, valor3: isUpdate ? `${emoji("info")} **Dados das redes sociais preservados quando não alterados**` : "" })
					);
					await buttonInteraction.editReply({
						components: [containerSucesso],
						flags: MessageFlags.IsComponentsV2,
					});
					collector.stop("completed");
				} catch (error) {
					console.error("Erro ao finalizar influencer:", error);
					const containerErro = await criarMensagemErro(
						client,
						error.codigo
							? textoBot("addinfluencer_slash__midia_recusada", { motivo: error.message })
							: textoBot("addinfluencer_slash__erro_finalizar_configuracao_tente")
					);
					await buttonInteraction.editReply({
						components: [containerErro],
						flags: MessageFlags.IsComponentsV2,
					});
				}
			}
		});
		collector.on("end", (collected, reason) => {
			clearInterval(messageCheckInterval);
		});
	},
};
