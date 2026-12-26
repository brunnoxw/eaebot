const textoBot = require("../../../utils/textos").registrar("Instagram (configuração)", {
	instaconfig__instagram_config: "# {guild_name} - Instagram Config",
	instaconfig__tiktok: "### {emoji:tiktok} TikTok:",
	instaconfig__seguidores_seguindo_videos_curtidas: "> {emoji:follower} - Seguidores: `{seguidores}`\n> {emoji:following} - Seguindo: `{seguindo}`\n> {emoji:gallery} - Vídeos: `{videos}`\n> {emoji:curtir} - Curtidas: `{curtidas_formatado}`",
	instaconfig__nome_status_nao_foi: "**Nome:** `{tiktok_username}`\n**Status:** {emoji:warn} Não foi possível carregar os dados",
	instaconfig__instagram: "### {emoji:instagram} Instagram:",
	instaconfig__seguidores_seguindo_posts_engajamento: "> {emoji:follower} - Seguidores: `{seguidores}`\n> {emoji:following} - Seguindo: `{seguindo}`\n> {emoji:gallery} - Posts: `{posts}`\n> {emoji:heart} - Engajamento: `{taxa_engajamento}`",
	instaconfig__nome_status_nao_foi_2: "**Nome:** `{instagram_username}`\n**Status:** {emoji:warn} Não foi possível carregar os dados",
	instaconfig__visibilidade_dos_dados: "### {emoji:view} Visibilidade dos Dados",
	instaconfig__status_visivel: "**Status:** {emoji:toggle_on} Visível",
	instaconfig__status_oculto: "**Status:** {emoji:toggle_off} Oculto",
	instaconfig__voce_desativar_visibilidade_apenas: "-# Se você desativar a visibilidade, apenas os links das suas redes sociais serão exibidos. As informações do perfil, estatísticas, fotos de perfil e seus últimos 3 posts do Instagram não serão mostrados para outros usuários.",
	instaconfig__sistema_nao_configurado: "# {emoji:erro} Sistema Não Configurado",
	instaconfig__sistema_instagram_ainda_nao: "> {emoji:config} O sistema de Instagram ainda não foi configurado neste servidor!\n\n> Um administrador precisa configurar o canal do Instagram primeiro.",
	instaconfig__acesso_negado: "# {emoji:erro} Acesso Negado",
	instaconfig__voce_precisa_ter_cargo: "> {emoji:lock} Você precisa ter o cargo **{role_name}** para usar este comando!\n\n> Este é o mesmo cargo necessário para postar imagens no canal de Instagram.",
	instaconfig__tiktok_removido_com_sucesso: "{emoji:certo} TikTok removido com sucesso!",
	instaconfig__instagram_removido_com_sucesso: "{emoji:certo} Instagram removido com sucesso!",
	instaconfig__ocorreu_erro_processar_sua: "{emoji:erro} Ocorreu um erro ao processar sua solicitação.",
	instaconfig__ocorreu_erro_executar_comando: "{emoji:erro} Ocorreu um erro ao executar o comando. Tente novamente mais tarde.",
});

const {
	PermissionFlagsBits,
	MessageFlags,
	ContainerBuilder,
	SectionBuilder,
	TextDisplayBuilder,
	ThumbnailBuilder,
	SeparatorBuilder,
	SeparatorSpacingSize,
	ActionRowBuilder,
	ButtonBuilder,
	ButtonStyle,
	ModalBuilder,
	TextInputBuilder,
	TextInputStyle,
} = require("discord.js");
const {
	Instagram,
	InstagramConfig,
} = require("../../../database/models/instagram");
require("../../../utils/functions");
function extractUsername(input, platform) {
	if (!input) return null;
	input = input.trim();
	const tiktokLinkRegex =
		/(?:https?:\/\/)?(?:www\.)?tiktok\.com\/@?([a-zA-Z0-9._]{1,30})/i;
	const instagramLinkRegex =
		/(?:https?:\/\/)?(?:www\.)?instagram\.com\/([a-zA-Z0-9._]{1,30})/i;
	if (platform === "tiktok") {
		const match = input.match(tiktokLinkRegex);
		if (match) return match[1];
	} else if (platform === "instagram") {
		const match = input.match(instagramLinkRegex);
		if (match) return match[1];
	}
	const username = input.replace(/^@/, "");
	if (/^[a-zA-Z0-9._]{1,30}$/.test(username)) {
		return username;
	}
	return null;
}
function buildContainer(message, userInstagram, instagramData, tiktokData) {
	const container = new ContainerBuilder()
		.addTextDisplayComponents(
			new TextDisplayBuilder().setContent(
				textoBot("instaconfig__instagram_config", { guild_name: message.guild.name })
			)
		)
		.addTextDisplayComponents(
			new TextDisplayBuilder().setContent(
				"> Utilize os botões abaixo para gerenciar e configurar suas redes sociais. Lembrando que as redes sociais só vão funcionar caso sejam válidas."
			)
		)
		.addSeparatorComponents(
			new SeparatorBuilder()
				.setSpacing(SeparatorSpacingSize.Large)
				.setDivider(true)
		);
	const tiktokSection = new SectionBuilder();
	if (tiktokData && tiktokData.sucesso && tiktokData.perfil?.avatar) {
		tiktokSection.setThumbnailAccessory(
			new ThumbnailBuilder()
				.setURL(tiktokData.perfil.avatar)
				.setDescription(
					tiktokData.perfil?.nome_exibicao || "Foto de perfil do TikTok"
				)
		);
	} else {
		tiktokSection.setThumbnailAccessory(
			new ThumbnailBuilder()
				.setURL("https://cdn-icons-png.flaticon.com/512/3046/3046121.png")
				.setDescription("Ícone do TikTok")
		);
	}
	tiktokSection.addTextDisplayComponents(
		new TextDisplayBuilder().setContent(textoBot("instaconfig__tiktok"))
	);
	if (tiktokData && tiktokData.sucesso) {
		const perfil = tiktokData.perfil;
		const stats = tiktokData.estatisticas;
		tiktokSection.addTextDisplayComponents(
			new TextDisplayBuilder().setContent(
				`### ${emoji("staff")} \`${perfil.nome_usuario}\` ${
					perfil.nome_exibicao ? `(${perfil.nome_exibicao})` : ""
				} ${perfil.verificado ? `${emoji("verificado")}` : ""}`
			),
			new TextDisplayBuilder().setContent(
				textoBot("instaconfig__seguidores_seguindo_videos_curtidas", { seguidores: stats.seguidores.toLocaleString(
					"pt-BR"
				), seguindo: stats.seguindo.toLocaleString("pt-BR"), videos: stats.videos, curtidas_formatado: stats.curtidas_formatado })
			)
		);
	} else if (userInstagram.tiktokUsername) {
		tiktokSection.addTextDisplayComponents(
			new TextDisplayBuilder().setContent(
				textoBot("instaconfig__nome_status_nao_foi", { tiktok_username: userInstagram.tiktokUsername })
			)
		);
	} else {
		tiktokSection.addTextDisplayComponents(
			new TextDisplayBuilder().setContent("**Status:** Não configurado")
		);
	}
	container.addSectionComponents(tiktokSection);
	const tiktokRow = new ActionRowBuilder().addComponents(
		new ButtonBuilder()
			.setStyle(ButtonStyle.Secondary)
			.setLabel("Configurar TikTok")
			.setCustomId(`config_tiktok_${message.author.id}`)
	);
	if (tiktokData && tiktokData.sucesso) {
		tiktokRow.addComponents(
			new ButtonBuilder()
				.setStyle(ButtonStyle.Link)
				.setLabel("Ver Perfil")
				.setURL(
					tiktokData.links?.perfil ||
						`https://www.tiktok.com/@${userInstagram.tiktokUsername}`
				),
			new ButtonBuilder()
				.setStyle(ButtonStyle.Danger)
				.setLabel("Remover")
				.setCustomId(`remove_tiktok_${message.author.id}`)
		);
	} else {
		tiktokRow.addComponents(
			new ButtonBuilder()
				.setStyle(ButtonStyle.Link)
				.setLabel("Não configurado")
				.setDisabled(true)
				.setURL("https://google.com")
		);
	}
	container.addActionRowComponents(tiktokRow);
	container.addSeparatorComponents(
		new SeparatorBuilder()
			.setSpacing(SeparatorSpacingSize.Large)
			.setDivider(true)
	);
	const instagramSection = new SectionBuilder();
	if (
		instagramData &&
		instagramData.sucesso &&
		instagramData.perfil?.foto_perfil_hd
	) {
		instagramSection.setThumbnailAccessory(
			new ThumbnailBuilder()
				.setURL(instagramData.perfil.foto_perfil_hd)
				.setDescription(
					instagramData.perfil?.nome_completo || "Foto de perfil do Instagram"
				)
		);
	} else {
		instagramSection.setThumbnailAccessory(
			new ThumbnailBuilder()
				.setURL("https://cdn-icons-png.flaticon.com/512/174/174855.png")
				.setDescription("Ícone do Instagram")
		);
	}
	instagramSection.addTextDisplayComponents(
		new TextDisplayBuilder().setContent(textoBot("instaconfig__instagram"))
	);
	if (instagramData && instagramData.sucesso) {
		const perfil = instagramData.perfil;
		const stats = instagramData.estatisticas;
		instagramSection.addTextDisplayComponents(
			new TextDisplayBuilder().setContent(
				`### ${emoji("staff")} \`${perfil.nome_usuario}\` ${
					perfil.nome_completo ? `(${perfil.nome_completo})` : ""
				} ${perfil.verificado ? `${emoji("verificado")}` : ""}`
			),
			new TextDisplayBuilder().setContent(
				textoBot("instaconfig__seguidores_seguindo_posts_engajamento", { seguidores: stats.seguidores.toLocaleString(
					"pt-BR"
				), seguindo: stats.seguindo.toLocaleString("pt-BR"), posts: stats.posts, taxa_engajamento: stats.taxa_engajamento })
			)
		);
	} else if (userInstagram.instagramUsername) {
		instagramSection.addTextDisplayComponents(
			new TextDisplayBuilder().setContent(
				textoBot("instaconfig__nome_status_nao_foi_2", { instagram_username: userInstagram.instagramUsername })
			)
		);
	} else {
		instagramSection.addTextDisplayComponents(
			new TextDisplayBuilder().setContent("**Status:** Não configurado")
		);
	}
	container.addSectionComponents(instagramSection);
	const instagramRow = new ActionRowBuilder().addComponents(
		new ButtonBuilder()
			.setStyle(ButtonStyle.Secondary)
			.setLabel("Configurar Instagram")
			.setCustomId(`config_instagram_${message.author.id}`)
	);
	if (instagramData && instagramData.sucesso) {
		instagramRow.addComponents(
			new ButtonBuilder()
				.setStyle(ButtonStyle.Link)
				.setLabel("Ver Perfil")
				.setURL(
					instagramData.links?.perfil ||
						`https://www.instagram.com/${userInstagram.instagramUsername}`
				),
			new ButtonBuilder()
				.setStyle(ButtonStyle.Danger)
				.setLabel("Remover")
				.setCustomId(`remove_instagram_${message.author.id}`)
		);
	} else {
		instagramRow.addComponents(
			new ButtonBuilder()
				.setStyle(ButtonStyle.Link)
				.setLabel("Não configurado")
				.setDisabled(true)
				.setURL("https://google.com/")
		);
	}
	container.addActionRowComponents(instagramRow);
	container.addSeparatorComponents(
		new SeparatorBuilder()
			.setSpacing(SeparatorSpacingSize.Large)
			.setDivider(true)
	);
	const visibilitySection = new SectionBuilder();
	visibilitySection.setThumbnailAccessory(
		new ThumbnailBuilder()
			.setURL("https://cdn-icons-png.flaticon.com/512/159/159604.png")
			.setDescription("Ícone de Visibilidade")
	);
	visibilitySection.addTextDisplayComponents(
		new TextDisplayBuilder().setContent(
			textoBot("instaconfig__visibilidade_dos_dados")
		)
	);
	const isVisible = userInstagram.dataVisibility !== false;
	const statusText = isVisible
		? textoBot("instaconfig__status_visivel")
		: textoBot("instaconfig__status_oculto");
	visibilitySection.addTextDisplayComponents(
		new TextDisplayBuilder().setContent(statusText),
		new TextDisplayBuilder().setContent(
			textoBot("instaconfig__voce_desativar_visibilidade_apenas")
		)
	);
	container.addSectionComponents(visibilitySection);
	const visibilityRow = new ActionRowBuilder().addComponents(
		new ButtonBuilder()
			.setStyle(isVisible ? ButtonStyle.Success : ButtonStyle.Danger)
			.setLabel(isVisible ? "Ativada" : "Desativada")
			.setCustomId(`toggle_visibility_${message.author.id}`)
	);
	container.addActionRowComponents(visibilityRow);
	container.addSeparatorComponents(
		new SeparatorBuilder()
			.setSpacing(SeparatorSpacingSize.Small)
			.setDivider(true)
	);
	container.addTextDisplayComponents(
		new TextDisplayBuilder().setContent("- Todos os direitos reservados")
	);
	return container;
}
module.exports = {
	name: "instaconfig",
	aliases: ["configig", "igconfig"],
	description: "configura as sociais do usuario para postar no instagram",
	userPermissions: [],
	botPermissions: PermissionFlagsBits.Administrator,
	category: "Config",
	cooldown: 10,
	dev: false,
	run: async (client, message) => {
		try {
			const instagramConfig = await InstagramConfig.findOne({
				guildID: message.guild.id,
			});
			if (!instagramConfig?.canalInstagram) {
				const errorContainer = new ContainerBuilder()
					.addTextDisplayComponents(
						new TextDisplayBuilder().setContent(
							textoBot("instaconfig__sistema_nao_configurado")
						)
					)
					.addSeparatorComponents(
						new SeparatorBuilder()
							.setSpacing(SeparatorSpacingSize.Small)
							.setDivider(true)
					)
					.addTextDisplayComponents(
						new TextDisplayBuilder().setContent(
							textoBot("instaconfig__sistema_instagram_ainda_nao")
						)
					);
				return await message.reply({
					components: [errorContainer],
					flags: MessageFlags.IsComponentsV2,
				});
			}
			const member = message.guild.members.cache.get(message.author.id);
			if (instagramConfig.cargoNecessario && !member?.roles.cache.has(instagramConfig.cargoNecessario)) {
				const role = message.guild.roles.cache.get(
					instagramConfig.cargoNecessario
				);
				const roleName = role ? role.name : "Instagram";
				const errorContainer = new ContainerBuilder()
					.addTextDisplayComponents(
						new TextDisplayBuilder().setContent(
							textoBot("instaconfig__acesso_negado")
						)
					)
					.addSeparatorComponents(
						new SeparatorBuilder()
							.setSpacing(SeparatorSpacingSize.Small)
							.setDivider(true)
					)
					.addTextDisplayComponents(
						new TextDisplayBuilder().setContent(
							textoBot("instaconfig__voce_precisa_ter_cargo", { role_name: roleName })
						)
					);
				return await message.reply({
					components: [errorContainer],
					flags: MessageFlags.IsComponentsV2,
				});
			}
			let userInstagram = await Instagram.findOne({
				guildID: message.guild.id,
				userID: message.author.id,
			});
			if (!userInstagram) {
				userInstagram = new Instagram({
					guildID: message.guild.id,
					userID: message.author.id,
					instagramUsername: null,
					tiktokUsername: null,
					posts: [],
					isActive: true,
				});
				await userInstagram.save();
			}
			let instagramData = null;
			let tiktokData = null;
			if (userInstagram.instagramUsername) {
				const igResult = await checkSocial(
					"insta",
					userInstagram.instagramUsername
				);
				if (igResult.success) {
					instagramData = igResult.data;
				}
			}
			if (userInstagram.tiktokUsername) {
				const tkResult = await checkSocial(
					"tiktok",
					userInstagram.tiktokUsername
				);
				if (tkResult.success) {
					tiktokData = tkResult.data;
				}
			}
			const container = buildContainer(
				message,
				userInstagram,
				instagramData,
				tiktokData
			);
			const reply = await message.reply({
				components: [container],
				flags: MessageFlags.IsComponentsV2,
			});
			const collector = reply.createMessageComponentCollector({
				filter: (i) => i.user.id === message.author.id,
				time: 300000,
			});
			collector.on("collect", async (interaction) => {
				try {
					if (interaction.customId.startsWith("config_tiktok_")) {
						const modal = new ModalBuilder()
							.setCustomId(`modal_tiktok_${message.author.id}`)
							.setTitle("Configurar TikTok");
						const usernameInput = new TextInputBuilder()
							.setCustomId("tiktok_username")
							.setLabel("Nome de usuário do TikTok")
							.setStyle(TextInputStyle.Short)
							.setPlaceholder("Exemplo: @neymarjr ou neymarjr")
							.setRequired(true)
							.setMaxLength(100);
						if (userInstagram.tiktokUsername) {
							usernameInput.setValue(userInstagram.tiktokUsername);
						}
						modal.addComponents(
							new ActionRowBuilder().addComponents(usernameInput)
						);
						await interaction.showModal(modal);
					} else if (interaction.customId.startsWith("config_instagram_")) {
						const modal = new ModalBuilder()
							.setCustomId(`modal_instagram_${message.author.id}`)
							.setTitle("Configurar Instagram");
						const usernameInput = new TextInputBuilder()
							.setCustomId("instagram_username")
							.setLabel("Nome de usuário do Instagram")
							.setStyle(TextInputStyle.Short)
							.setPlaceholder("Exemplo: @neymarjr ou neymarjr")
							.setRequired(true)
							.setMaxLength(100);
						if (userInstagram.instagramUsername) {
							usernameInput.setValue(userInstagram.instagramUsername);
						}
						modal.addComponents(
							new ActionRowBuilder().addComponents(usernameInput)
						);
						await interaction.showModal(modal);
					} else if (interaction.customId.startsWith("remove_tiktok_")) {
						await interaction.deferUpdate();
						await Instagram.updateOne(
							{ guildID: message.guild.id, userID: message.author.id },
							{ $set: { tiktokUsername: null } }
						);
						userInstagram.tiktokUsername = null;
						tiktokData = null;
						const updatedContainer = await buildContainer(
							message,
							userInstagram,
							instagramData,
							null
						);
						await reply.edit({
							components: [updatedContainer],
							flags: MessageFlags.IsComponentsV2,
						});
						await interaction.followUp({
							content: textoBot("instaconfig__tiktok_removido_com_sucesso"),
							flags: MessageFlags.Ephemeral,
						});
					} else if (interaction.customId.startsWith("remove_instagram_")) {
						await interaction.deferUpdate();
						userInstagram.instagramUsername = null;
						await userInstagram.save();
						instagramData = null;
						const updatedContainer = await buildContainer(
							message,
							userInstagram,
							null,
							tiktokData
						);
						await reply.edit({
							components: [updatedContainer],
							flags: MessageFlags.IsComponentsV2,
						});
						await interaction.followUp({
							content: textoBot("instaconfig__instagram_removido_com_sucesso"),
							flags: MessageFlags.Ephemeral,
						});
					} else if (interaction.customId.startsWith("toggle_visibility_")) {
						await interaction.deferUpdate();
						userInstagram.dataVisibility = !userInstagram.dataVisibility;
						await userInstagram.save();
						const updatedContainer = await buildContainer(
							message,
							userInstagram,
							instagramData,
							tiktokData
						);
						await reply.edit({
							components: [updatedContainer],
							flags: MessageFlags.IsComponentsV2,
						});
						const newStatus = userInstagram.dataVisibility
							? "ativada"
							: "desativada";
						await interaction.followUp({
							content: `Visibilidade dos dados ${newStatus}!`,
							flags: MessageFlags.Ephemeral,
						});
					}
				} catch (error) {
					console.error("[InstaConfig] Erro ao processar interação:", error);
					if (!interaction.replied && !interaction.deferred) {
						await interaction.reply({
							content: textoBot("instaconfig__ocorreu_erro_processar_sua"),
							flags: MessageFlags.Ephemeral,
						});
					}
				}
			});
			const handleModalSubmit = async (interaction) => {
				if (!interaction.isModalSubmit()) return;
				if (interaction.user.id !== message.author.id) return;
				if (
					interaction.customId !== `modal_tiktok_${message.author.id}` &&
					interaction.customId !== `modal_instagram_${message.author.id}`
				)
					return;
				try {
					if (interaction.customId === `modal_tiktok_${message.author.id}`) {
						await interaction.deferReply({ flags: MessageFlags.Ephemeral });
						const input = interaction.fields
							.getTextInputValue("tiktok_username")
							.trim();
						const username = extractUsername(input, "tiktok");
						if (!username) {
							return await interaction.editReply({
								content: `Nome de usuário inválido!\n\nFormatos aceitos:\n• \`@neymarjr\`\n• \`neymarjr\`\n• \`https://www.tiktok.com/@neymarjr\`\n\nUse apenas letras, números, pontos e underscores (máx. 30 caracteres).`,
							});
						}
						const result = await checkSocial("tiktok", username);
						if (!result.success || !result.data || !result.data.sucesso) {
							return await interaction.editReply({
								content: `Não foi possível encontrar o usuário **@${username}** no TikTok.\n\nVerifique se:\n• O nome de usuário está correto\n• O perfil existe e é público\n• Você digitou corretamente`,
							});
						}
						userInstagram.tiktokUsername = username;
						await userInstagram.save();
						tiktokData = result.data;
						const updatedContainer = buildContainer(
							message,
							userInstagram,
							instagramData,
							tiktokData
						);
						await reply.edit({
							components: [updatedContainer],
							flags: MessageFlags.IsComponentsV2,
						});
						await interaction.editReply({
							content: `TikTok configurado com sucesso! **@${username}**`,
						});
					} else if (
						interaction.customId === `modal_instagram_${message.author.id}`
					) {
						await interaction.deferReply({ flags: MessageFlags.Ephemeral });
						const input = interaction.fields
							.getTextInputValue("instagram_username")
							.trim();
						const username = extractUsername(input, "instagram");
						if (!username) {
							return await interaction.editReply({
								content: `Nome de usuário inválido!\n\nFormatos aceitos:\n• \`@neymarjr\`\n• \`neymarjr\`\n• \`https://www.instagram.com/neymarjr\`\n\nUse apenas letras, números, pontos e underscores (máx. 30 caracteres).`,
							});
						}
						const result = await checkSocial("insta", username);
						if (!result.success || !result.data || !result.data.sucesso) {
							return await interaction.editReply({
								content: `Não foi possível encontrar o usuário **@${username}** no Instagram.\n\nVerifique se:\n• O nome de usuário está correto\n• O perfil existe e é público\n• Você digitou corretamente`,
							});
						}
						userInstagram.instagramUsername = username;
						await userInstagram.save();
						instagramData = result.data;
						const updatedContainer = buildContainer(
							message,
							userInstagram,
							instagramData,
							tiktokData
						);
						await reply.edit({
							components: [updatedContainer],
							flags: MessageFlags.IsComponentsV2,
						});
						await interaction.editReply({
							content: `Instagram configurado com sucesso! **@${username}**`,
						});
					}
				} catch (error) {
					console.error("[InstaConfig] Erro ao processar modal:", error);
					if (!interaction.replied && !interaction.deferred) {
						await interaction.reply({
							content: textoBot("instaconfig__ocorreu_erro_processar_sua"),
							flags: MessageFlags.Ephemeral,
						});
					} else {
						await interaction.editReply({
							content: textoBot("instaconfig__ocorreu_erro_processar_sua"),
						});
					}
				}
			};
			client.on("interactionCreate", handleModalSubmit);
			collector.on("end", () => {
				client.removeListener("interactionCreate", handleModalSubmit);
			});
			collector.on("end", () => {
				reply.edit({ components: [] }).catch(() => {});
			});
		} catch (error) {
			console.error("[InstaConfig] Erro ao executar comando:", error);
			await message.reply({
				content:
					textoBot("instaconfig__ocorreu_erro_executar_comando"),
				flags: MessageFlags.SuppressNotifications,
			});
		}
	},
};
