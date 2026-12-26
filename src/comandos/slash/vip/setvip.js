const { log } = require("../../../terminal");
const textoBot = require("../../../utils/textos").registrar("VIP (setvip)", {
	setvip_slash__sistema_vip_nao_esta: "{emoji:erro} **Sistema VIP não está configurado ou ativo neste servidor!**\n\n> Configure o sistema VIP primeiro usando `/config vip`",
	setvip_slash__voce_nao_tem_permissao: "{emoji:erro} **Você não tem permissão para usar este comando!**\n\n> Apenas usuários com cargos autorizados podem gerenciar VIPs.",
	setvip_slash__nenhum_tipo_vip_configurado: "{emoji:erro} **Nenhum tipo de VIP configurado!**\n\n> Configure os tipos de VIP primeiro no painel de administração.",
	setvip_slash__nenhum_tipo_vip_ativo: "{emoji:erro} **Nenhum tipo de VIP ativo encontrado!**\n\n> Ative pelo menos um tipo de VIP no painel de administração.",
	setvip_slash__este_usuario_possui_vip: "{emoji:erro} **Este usuário já possui um VIP ativo!**\n\n> Verifique o status do VIP antes de atribuir um novo.",
	setvip_slash__sistema_vip: "## {emoji:star} SISTEMA VIP - {guild_name}",
	setvip_slash__selecione_tipo_vip_para: "> Selecione o tipo de VIP para **{display_name}**",
	setvip_slash__apenas_quem_executou_comando: "{emoji:erro} **Apenas quem executou o comando pode selecionar o VIP!**",
	setvip_slash__erro_processar_selecao_vip: "{emoji:erro} **Erro ao processar a seleção de VIP!**",
	setvip_slash__erro_interno_sistema_tente: "{emoji:erro} **Erro interno do sistema!**\n\n> Tente novamente em alguns instantes. Se o problema persistir, contate um administrador.",
});

const {
	ApplicationCommandType,
	ApplicationCommandOptionType,
	PermissionFlagsBits,
	ActionRowBuilder,
	ButtonBuilder,
	ButtonStyle,
	ContainerBuilder,
	TextDisplayBuilder,
	SeparatorBuilder,
	SeparatorSpacingSize,
	MessageFlags,
} = require("discord.js");
module.exports = {
	name: "setvip",
	description: "Sistema avançado de gerenciamento VIP com Components V2",
	type: ApplicationCommandType.ChatInput,
	userPermissions: [PermissionFlagsBits.ManageRoles],
	botPermissions: [
		PermissionFlagsBits.ManageRoles,
		PermissionFlagsBits.ManageChannels,
	],
	options: [
		{
			name: "usuario",
			description: "Usuário que receberá o VIP",
			type: ApplicationCommandOptionType.User,
			required: true,
		},
	],
	run: async (client, interaction) => {
		await interaction.deferReply();
		try {
			const vipConfig = await client.database.vip.findOne({
				guildID: interaction.guild.id,
			});
			if (!vipConfig || !vipConfig.configuracoes.ativo) {
				return interaction.editReply({
					content:
						textoBot("setvip_slash__sistema_vip_nao_esta"),
					flags: MessageFlags.Ephemeral,
				});
			}
			const hasAuthorizedRole = vipConfig.configuracoes.cargosAutorizados.some(
				(roleId) => interaction.member.roles.cache.has(roleId)
			);
			if (
				!hasAuthorizedRole &&
				!interaction.member.permissions.has(PermissionFlagsBits.Administrator)
			) {
				return interaction.editReply({
					content:
						textoBot("setvip_slash__voce_nao_tem_permissao"),
					flags: MessageFlags.Ephemeral,
				});
			}
			if (!vipConfig.tiposVip || vipConfig.tiposVip.length === 0) {
				return interaction.editReply({
					content:
						textoBot("setvip_slash__nenhum_tipo_vip_configurado"),
					flags: MessageFlags.Ephemeral,
				});
			}
			const tiposVipAtivos = vipConfig.tiposVip
				.filter((tipo) => tipo.status === "Ativo")
				.sort((a, b) => a.ordem - b.ordem);
			if (tiposVipAtivos.length === 0) {
				return interaction.editReply({
					content:
						textoBot("setvip_slash__nenhum_tipo_vip_ativo"),
					flags: MessageFlags.Ephemeral,
				});
			}
			const targetUser = interaction.options.getUser("usuario");
			const db_user = await client.database.uservip.findOne({
				userID: targetUser.id,
				guildID: interaction.guild.id,
			});
			if (db_user?.ativo) {
				return interaction.editReply({
					content:
						textoBot("setvip_slash__este_usuario_possui_vip"),
					flags: MessageFlags.Ephemeral,
				});
			}
			const mainContainer = new ContainerBuilder()
				.setAccentColor(0xffffff)
				.addTextDisplayComponents(
					new TextDisplayBuilder().setContent(
						textoBot("setvip_slash__sistema_vip", { guild_name: interaction.guild.name })
					)
				)
				.addTextDisplayComponents(
					new TextDisplayBuilder().setContent(
						textoBot("setvip_slash__selecione_tipo_vip_para", { display_name: targetUser.displayName })
					)
				)
				.addSeparatorComponents(
					new SeparatorBuilder()
						.setSpacing(SeparatorSpacingSize.Small)
						.setDivider(true)
				);
			const tiposGroups = [];
			for (let i = 0; i < tiposVipAtivos.length; i += 5) {
				tiposGroups.push(tiposVipAtivos.slice(i, i + 5));
			}
			tiposGroups.forEach((grupo, index) => {
				const actionRow = new ActionRowBuilder();
				grupo.forEach((tipo) => {
					const button = new ButtonBuilder()
						.setStyle(ButtonStyle.Secondary)
						.setLabel(
							`${tipo.icone || "💎"} ${tipo.nome} (${tipo.diasPadrao} dias)`
						)
						.setCustomId(
							`setvip_${tipo._id}_${targetUser.id}_${tipo.diasPadrao}`
						);
					actionRow.addComponents(button);
				});
				mainContainer.addActionRowComponents(actionRow);
				if (index < tiposGroups.length - 1) {
					mainContainer.addSeparatorComponents(
						new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small)
					);
				}
			});
			const reply = await interaction.editReply({
				components: [mainContainer],
				flags: MessageFlags.IsComponentsV2,
			});
			const vipCollector = reply.createMessageComponentCollector({
				time: 300000,
			});
			vipCollector.on("collect", async (buttonInteraction) => {
				try {
					if (!buttonInteraction.customId.startsWith("setvip_")) {
						return;
					}
					await buttonInteraction.deferUpdate();
					if (buttonInteraction.user.id !== interaction.user.id) {
						return buttonInteraction.followUp({
							content:
								textoBot("setvip_slash__apenas_quem_executou_comando"),
							ephemeral: true,
						});
					}
					const parts = buttonInteraction.customId.split("_");
					const tipoVipId = parts[1];
					const targetUserId = parts[2];
					const dias = parts[3];
					const tipoVip = vipConfig.tiposVip.find(
						(tipo) => tipo._id.toString() === tipoVipId
					);
					const vipTargetUser = await client.users.fetch(targetUserId);
					const dataFim = new Date();
					dataFim.setDate(dataFim.getDate() + Number(dias));
					const timestampExpiracao = Math.floor(dataFim.getTime() / 1000);
					await require("../../../utils/vip").concederVip(interaction.guild, {
						userId: targetUserId,
						tipoRef: String(tipoVip._id),
						dias,
						porId: interaction.user.id,
					});
					const infoContainer = new ContainerBuilder()
						.setAccentColor(0xffffff)
						.addTextDisplayComponents(
							new TextDisplayBuilder().setContent(
								`## ${tipoVip.icone || "💎"} ${tipoVip.nome.toUpperCase()}`
							)
						)
						.addSeparatorComponents(
							new SeparatorBuilder()
								.setSpacing(SeparatorSpacingSize.Small)
								.setDivider(true)
						)
						.addTextDisplayComponents(
							new TextDisplayBuilder().setContent(
								`**Usuário:** ${vipTargetUser.tag}\n` +
									`**Duração:** ${dias} dias\n` +
									`**Expira em:** <t:${timestampExpiracao}:f> (<t:${timestampExpiracao}:R>)\n` +
									`**Tipo VIP:** ${tipoVip.nome}\n` +
									`**Cargos:** ${
										tipoVip?.cargos?.length > 0
											? tipoVip.cargos.map((c) => `<@&${c}>`).join(", ")
											: "Nenhum"
									}\n` +
									`**Descrição:** ${
										tipoVip.descricao || "Sem descrição"
									}\n\n` +
									`**VIP ativado com sucesso!**`
							)
						);
					await buttonInteraction.followUp({
						components: [infoContainer],
						flags: MessageFlags.IsComponentsV2,
						ephemeral: true,
					});
					log.info(
						"vip",
						`${interaction.user.tag} deu ${tipoVip.nome} (${dias} dias) para ${vipTargetUser.tag}`
					);
				} catch (error) {
					console.error("Erro no collector de VIP:", error);
					try {
						await buttonInteraction.followUp({
							content: textoBot("setvip_slash__erro_processar_selecao_vip"),
							ephemeral: true,
						});
					} catch (followUpError) {
						console.error("Erro ao enviar followUp:", followUpError);
					}
				}
			});
			vipCollector.on("end", (collected, reason) => {
				if (reason === "time") {
					const timeoutContainer = new ContainerBuilder()
						.setAccentColor(0xa3a3a3)
						.addTextDisplayComponents(
							new TextDisplayBuilder().setContent(
								"## TEMPO ESGOTADO\n\n> A seleção de VIP expirou. Execute o comando novamente se necessário."
							)
						);
					interaction
						.editReply({
							components: [timeoutContainer],
							flags: MessageFlags.IsComponentsV2,
						})
						.catch(console.error);
				}
			});
		} catch (error) {
			console.error("Erro no comando setvip:", error);
			await interaction.editReply({
				content:
					textoBot("setvip_slash__erro_interno_sistema_tente"),
				flags: MessageFlags.Ephemeral,
			});
		}
	},
};
