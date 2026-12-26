const textoBot = require("../../../utils/textos").registrar("Unban", {
	unban__aviso_comando_desbanimento_esta: "## Aviso\n > {emoji:erro} O comando de desbanimento está `desativado`, use a **Dashboard** para ativar o sistema de banimento.",
	unban__voce_nao_tem_permissao: "> {emoji:erro} Você não tem permissão para usar o comando de desbanimento.",
	unban__voce_nao_informou_usuario: "{emoji:erro} Você não informou o usuário a ser desbanido.\n> -# {prefix}unban `<ID do usuário> <motivo>`",
	unban__informe_usuario_valido: "> {emoji:erro} Informe um ID de usuário válido.",
	unban__esse_usuario_nao_esta: "> {emoji:erro} Esse usuário não está banido no servidor.",
	unban__unban: "## {guild_name} - Unban",
	unban__usuario_ser_desbanido_autor: "{emoji:users} **Usuário a ser Desbanido**\n <@{user_id}>\n`{user_username}`\n\n{emoji:staff} **Autor**\n <@{author_id}>\n`{author_username}`",
	unban__usuario_desbanido_desbanido_por: "{emoji:users} **Usuário Desbanido**\n<@{user_id}>\n`{user_username}`\n\n{emoji:staff} **Desbanido por**\n<@{user_id2}>\n`{user_username2}`",
	unban__staff: "{emoji:staff} Staff",
	unban__usuario: "{emoji:users} Usuário",
	unban__erro_desbanir_usuario: "> {emoji:erro} Erro ao desbanir usuário.",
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
const {
	containerLog,
	payloadV2,
	payloadWebhookV2,
} = require("../../../utils/componentesV2");
require("../../../utils/functions");
const corDefault = 0xffffff;

const convertHexToNumber = (hexString) => {
	const cleanHex = hexString.replace("#", "");
	return parseInt(cleanHex, 16);
};

const pegarCorEmbed = async (client) => {
	return await cacheManager.getEmbedColor();
};

module.exports = {
	name: "unban",
	aliases: ["desbanir", "ub"],
	description: "Desbanir um usuário",
	userPermissions: [PermissionFlagsBits.SendMessages],
	botPermissions: PermissionFlagsBits.Administrator,
	category: "Admin",
	cooldown: 10,
	dev: false,

	run: async (client, message, args, prefix, devs) => {
		let banconfig = await client.database.banconfig.findOne({
			guildID: message.guild.id,
		});
		if (!banconfig) {
			let banconfig = new client.database.banconfig({
				guildID: message.guild.id,
			});
			await banconfig.save();
		}

		let servidor = await client.database.servidor.findOne({
			guildID: message.guild.id,
		});
		if (!servidor) {
			let servidor = new client.database.servidor({
				guildID: message.guild.id,
			});
			await servidor.save();
		}

		const botconfig = await client.database.bot.findOne({
			botId: process.env.ID_BOT,
		});

		if (!banconfig?.ativo) {
			let containerAviso = new ContainerBuilder()
				.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
				.addTextDisplayComponents((textDisplay) =>
					textDisplay.setContent(
						textoBot("unban__aviso_comando_desbanimento_esta")
					)
				);
			message
				.reply({
					components: [containerAviso],
					flags: MessageFlags.IsComponentsV2,
				})
				.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 30000));
			return;
		}

		let limites = await client.database.limites.findOne({
			guildID: message.guild.id,
		});
		if (!limites) {
			let limites = new client.database.limites({
				guildID: message.guild.id,
				cargos: [{ cargoID: "", maximo: "0" }],
			});
			await limites.save();
		}

		const executor = message.member;

		let permissao_desbanir = false;
		if (
			limites?.cargos &&
			Array.isArray(limites.cargos) &&
			limites.cargos.length > 0
		) {
			const rolesIDs = executor.roles.cache.map((role) => role.id);
			permissao_desbanir = limites.cargos.some((cargoConfig) =>
				rolesIDs.includes(cargoConfig.cargoID)
			);
		}

		if (!permissao_desbanir) {
			let containerAviso = new ContainerBuilder()
				.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
				.addTextDisplayComponents((textDisplay) =>
					textDisplay.setContent(
						textoBot("unban__voce_nao_tem_permissao")
					)
				);
			message
				.reply({
					components: [containerAviso],
					flags: MessageFlags.IsComponentsV2,
				})
				.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 10000));
			return;
		}

		if (!args[0]) {
			let containerAviso = new ContainerBuilder()
				.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
				.addTextDisplayComponents((textDisplay) =>
					textDisplay.setContent(
						textoBot("unban__voce_nao_informou_usuario", { prefix })
					)
				);
			message
				.reply({
					components: [containerAviso],
					flags: MessageFlags.IsComponentsV2,
				})
				.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 10000));
			return;
		}

		const userId =
			args[0].match(/^<@!?(\d+)>$/)?.[1] ||
			(/^\d{17,19}$/.test(args[0]) ? args[0] : null);

		if (!userId) {
			const containerUserInvalido = new ContainerBuilder()
				.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
				.addTextDisplayComponents((textDisplay) =>
					textDisplay.setContent(
						textoBot("unban__informe_usuario_valido")
					)
				);
			message
				.reply({
					components: [containerUserInvalido],
					flags: MessageFlags.IsComponentsV2,
				})
				.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 10000));
			return;
		}

		const bans = await message.guild.bans.fetch();
		const banInfo = bans.get(userId);

		if (!banInfo) {
			const containerUserNaoBanido = new ContainerBuilder()
				.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
				.addTextDisplayComponents((textDisplay) =>
					textDisplay.setContent(
						textoBot("unban__esse_usuario_nao_esta")
					)
				);
			message
				.reply({
					components: [containerUserNaoBanido],
					flags: MessageFlags.IsComponentsV2,
				})
				.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 10000));
			return;
		}

		const user = banInfo.user;

		const c = new ContainerBuilder()
			.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
			.addTextDisplayComponents((textDisplay) =>
				textDisplay.setContent(textoBot("unban__unban", { guild_name: message.guild.name }))
			)
			.addSeparatorComponents((separator) =>
				separator.setSpacing(SeparatorSpacingSize.Small)
			)
			.addSectionComponents((section) =>
				section
					.addTextDisplayComponents((textDisplay) =>
						textDisplay.setContent(
							textoBot("unban__usuario_ser_desbanido_autor", { user_id: user.id, user_username: user.username, author_id: message.author.id, author_username: message.author.username })
						)
					)
					.setThumbnailAccessory((thumbnail) =>
						thumbnail
							.setDescription("Avatar do usuário")
							.setURL(user.displayAvatarURL({ dynamic: true }))
					)
			)
			.addSeparatorComponents((separator) =>
				separator.setSpacing(SeparatorSpacingSize.Small)
			)
			.addActionRowComponents((actionRow) =>
				actionRow.setComponents(
					new ButtonBuilder()
						.setCustomId(`confirm_unban_${userId}_${message.guild.id}`)
						.setLabel("Confirmar")
						.setStyle(ButtonStyle.Secondary),
					new ButtonBuilder()
						.setCustomId(`cancel_unban_${message.guild.id}`)
						.setLabel("Cancelar")
						.setStyle(ButtonStyle.Secondary)
				)
			)
			.addSeparatorComponents((separator) =>
				separator.setSpacing(SeparatorSpacingSize.Small)
			);

		const msgUnbanConfirm = await message.reply({
			components: [c],
			flags: MessageFlags.IsComponentsV2,
			allowedMentions: { parse: [] },
		});

		const collector = msgUnbanConfirm.createMessageComponentCollector({
			time: 30000,
			filter: (i) => i.user.id === message.author.id,
		});

		collector.on("collect", async (interaction) => {
			if (
				interaction.customId === `confirm_unban_${userId}_${message.guild.id}`
			) {
				try {
					await message.guild.members.unban(
						userId,
						`Desbanido por ${message.author.username}`
					);

					await client.database.bans.findOneAndUpdate(
						{
							guildID: message.guild.id,
							membroID: userId,
						},
						{
							data_unban: Date.now(),
							desbanido_por: message.author.id,
						},
						{ new: true }
					);

					const DesbanidoContainer = new ContainerBuilder()
						.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
						.addTextDisplayComponents((textDisplay) =>
							textDisplay.setContent(textoBot("unban__unban", { guild_name: message.guild.name }))
						)
						.addSeparatorComponents((separator) =>
							separator.setSpacing(SeparatorSpacingSize.Small)
						)
						.addSectionComponents((section) =>
							section
								.addTextDisplayComponents((textDisplay) =>
									textDisplay.setContent(
										textoBot("unban__usuario_desbanido_desbanido_por", { user_id: user.id, user_username: user.username, user_id2: interaction.user.id, user_username2: interaction.user.username })
									)
								)
								.setThumbnailAccessory((thumbnail) =>
									thumbnail
										.setDescription("Avatar do usuário")
										.setURL(user.displayAvatarURL({ dynamic: true }))
								)
						);
					await msgUnbanConfirm.edit({
						components: [DesbanidoContainer],
						flags: MessageFlags.IsComponentsV2,
					});

					if (
						servidor.protecao.logs_servidor.moderacao.membro_desbanido.ativo &&
						servidor.protecao.logs_servidor.moderacao.membro_desbanido.channelID
					) {
						const canal = message.guild.channels.cache.get(
							servidor.protecao.logs_servidor.moderacao.membro_desbanido
								.channelID
						);
						if (canal) {
							const containerLogUnban = containerLog({
								cor: corLog("desbaniu"),
								titulo: `${message.guild.name} - Desbanimentos`,
								campos: [
									{
										nome: textoBot("unban__staff"),
										valor: `${interaction.user}\n\`${interaction.user.username}\``,
									},
									{
										nome: textoBot("unban__usuario"),
										valor: `<@${user.id}>\n\`${user.username}\``,
									},
								],
								thumbnail: user.displayAvatarURL({ dynamic: true }),
								rodape: `${message.guild.name} ©`,
							});
							await canal.send(payloadV2(containerLogUnban)).catch(() => {});

							const webhook = banconfig.config.logs.webhook_logs_ban
								? new WebhookClient({
										url: banconfig.config.logs.webhook_logs_ban,
									})
								: null;
							if (webhook && banconfig.config.logs.logs_ativo) {
								await webhook
									.send(
										payloadWebhookV2(containerLogUnban, {
											username: message.guild.name,
											avatarURL: message.guild.iconURL({ dynamic: false }),
										})
									)
									.catch(() => {});
							}
						}
					}
				} catch (error) {
					console.error("[LOGS] Erro ao desbanir usuário:", error);
					const containerErro = new ContainerBuilder()
						.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
						.addTextDisplayComponents((textDisplay) =>
							textDisplay.setContent(
								textoBot("unban__erro_desbanir_usuario")
							)
						);
					await msgUnbanConfirm.edit({
						components: [containerErro],
						flags: MessageFlags.IsComponentsV2,
					});
				}
			} else if (interaction.customId === `cancel_unban_${message.guild.id}`) {
				await msgUnbanConfirm.delete().catch(() => {});
			}
		});

		collector.on("end", () => {
			msgUnbanConfirm.delete().catch(() => {});
		});
	},
};
