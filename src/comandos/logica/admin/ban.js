const textoBot = require("../../../utils/textos").registrar("Ban", {
	ban__aviso_comando_banimento_esta: "## Aviso\n > {emoji:erro} O comando de banimento está `desativado`, use a **Dashboard** para ativar o sistema de banimento e configurar.",
	ban__voce_nao_tem_permissao: "> {emoji:erro} Você não tem permissão para usar o comando de banimento.",
	ban__voce_nao_informou_membro: "{emoji:erro} Você não informou o membro a ser banido.\n> -# {prefix}ban `<@usuário> <motivo>`",
	ban__mencione_informe_membro_valido: "> {emoji:erro} Mencione ou informe o ID de um membro válido.",
	ban__esse_usuario_esta_banido: "> {emoji:erro} Esse usuário já está banido no servidor.",
	ban__membro_nao_encontrado_bot: "> {emoji:erro} Membro não encontrado ou é um bot.",
	ban__voce_nao_pode_banir: "> {emoji:erro} Você não pode banir um membro com cargo igual ou superior ao seu.",
	ban__voce_nao_pode_banir_2: "> {emoji:erro} Você não pode banir um membro com cargo antiban.",
	ban__voce_nao_pode_banir_3: "> {emoji:erro} Você não pode banir este membro, ele recebeu Anti-Ban de {valor}.",
	ban__voce_nao_pode_banir_4: "> {emoji:erro} Você não pode banir a si mesmo.",
	ban__voce_nao_pode_banir_5: "> {emoji:erro} Você não pode banir a conta posse do servidor.",
	ban__seu_limite_renova: "\n> -# Seu limite renova <t:{timestamp}:R>.",
	ban__voce_atingiu_limite_banimentos: "> {emoji:erro} Você atingiu o limite de `{limite}` banimentos do seu cargo neste ciclo.{renova}",
	ban__ban: "## {guild_name} - Ban",
	ban__membro_ser_banido_autor: "{emoji:users} **Membro a ser Banido**\n <@{membro_id}>\n`{user_username}`\n\n{emoji:staff} **Autor**\n <@{author_id}>\n`{author_username}`\n\n{emoji:motivo} **Motivo:** {motivo_ban}",
	ban__ban_foi_cancelado_suas: "> {emoji:erro} O ban foi cancelado: suas permissões, o limite ou a hierarquia não permitem mais esta ação.",
	ban__membro_banido_banido_por: "{emoji:users} **Membro Banido**\n<@{membro_id}>\n`{user_username}`\n\n{emoji:staff} **Banido por**\n<@{user_id}>\n`{user_username2}`\n\n{emoji:motivo} **Motivo**\n {motivo_ban}\n\n{emoji:ban} Já baniu `{total_bans_executor_atualizado}` membros\n{valor}",
	ban__voce_foi_banido_servidor: "## {guild_name} - Você foi banido do servidor!",
	ban__banido_por_motivo: "{emoji:staff} **Banido por**\n`{user_username}`\n{emoji:motivo} **Motivo**\n `{motivo_ban}`",
	ban__staff: "{emoji:staff} Staff",
	ban__membro: "{emoji:users} Membro",
	ban__motivo: "{emoji:motivo} Motivo",
	ban__erro_banir_membro: "> {emoji:erro} Erro ao banir membro.",
});

const {
  PermissionFlagsBits,
  MessageFlags,
  ContainerBuilder,
  parseEmoji,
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
const { verificarLimite } = require("../../../utils/limiteBans");
const { protecaoAntiBan } = require("../../../utils/antiBan");
require("../../../utils/functions");
const corDefault = 0xffffff;
const convertHexToNumber = (hexString) => {
  if (!hexString) return corDefault;
  const cleanHex = hexString.replace("#", "");
  return parseInt(cleanHex, 16);
};
const pegarCorEmbed = async (client) => {
  return await cacheManager.getEmbedColor();
};
module.exports = {
  name: "ban",
  aliases: ["banir", "b"],
  description: "Banir um usuário",
  userPermissions: [PermissionFlagsBits.SendMessages],
  botPermissions: PermissionFlagsBits.Administrator,
  category: "Admin",
  cooldown: 10,
  dev: false,
  run: async (client, message, args, prefix, devs) => {
    let servidor = await client.database.banconfig.findOne({
      guildID: message.guild.id,
    });
    if (!servidor) {
      let servidor = new client.database.banconfig({
        guildID: message.guild.id,
      });
      await servidor.save();
    }
    const botconfig = await client.database.bot.findOne({
      botId: process.env.ID_BOT,
    });
    if (!servidor?.ativo) {
      let containerAviso = new ContainerBuilder()
        .setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
        .addTextDisplayComponents((textDisplay) =>
          textDisplay.setContent(
            textoBot("ban__aviso_comando_banimento_esta")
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
    const executor = message.member;
    const situacaoLimite = await verificarLimite(executor);
    if (situacaoLimite.motivo === "sem_cargo") {
      let containerAviso = new ContainerBuilder()
        .setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
        .addTextDisplayComponents((textDisplay) =>
          textDisplay.setContent(
            textoBot("ban__voce_nao_tem_permissao")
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
            textoBot("ban__voce_nao_informou_membro", { prefix })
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
    const motivoBan = args.slice(1).join(" ") || "`Nenhum motivo fornecido`";
    const userId =
      args[0].match(/^<@!?(\d+)>$/)?.[1] ||
      (/^\d{17,19}$/.test(args[0]) ? args[0] : null);
    if (!userId) {
      const containerUserinvalido = new ContainerBuilder()
        .setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
        .addTextDisplayComponents((textDisplay) =>
          textDisplay.setContent(
            textoBot("ban__mencione_informe_membro_valido")
          )
        );
      message
        .reply({
          components: [containerUserinvalido],
          flags: MessageFlags.IsComponentsV2,
        })
        .then((msg) => setTimeout(() => msg.delete().catch(() => {}), 10000));
      return;
    }
    const bans = await message.guild.bans.fetch();
    if (bans.has(userId)) {
      const containerUserBanido = new ContainerBuilder()
        .setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
        .addTextDisplayComponents((textDisplay) =>
          textDisplay.setContent(
            textoBot("ban__esse_usuario_esta_banido")
          )
        );
      message
        .reply({
          components: [containerUserBanido],
          flags: MessageFlags.IsComponentsV2,
        })
        .then((msg) => setTimeout(() => msg.delete().catch(() => {}), 10000));
      return;
    }
    let membro = message.guild.members.cache.get(userId);
    if (!membro) {
      membro = await message.guild.members.fetch(userId).catch(() => null);
    }
    if (!membro || membro.user.bot) {
      const containerUserNaoEncontrado = new ContainerBuilder()
        .setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
        .addTextDisplayComponents((textDisplay) =>
          textDisplay.setContent(
            textoBot("ban__membro_nao_encontrado_bot")
          )
        );
      message
        .reply({
          components: [containerUserNaoEncontrado],
          flags: MessageFlags.IsComponentsV2,
        })
        .then((msg) => setTimeout(() => msg.delete().catch(() => {}), 10000));
      return;
    }
    const posicaoCargoExecutor = executor.roles.highest.position;
    const posicaoCargoMembro = membro.roles.highest.position;
    if (
      executor.id !== message.guild.ownerId &&
      posicaoCargoExecutor <= posicaoCargoMembro
    ) {
      const containerUserOwner = new ContainerBuilder()
        .setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
        .addTextDisplayComponents((textDisplay) =>
          textDisplay.setContent(
            textoBot("ban__voce_nao_pode_banir")
          )
        );
      message
        .reply({
          components: [containerUserOwner],
          flags: MessageFlags.IsComponentsV2,
        })
        .then((msg) => setTimeout(() => msg.delete().catch(() => {}), 10000));
      return;
    }
    const protecao = await protecaoAntiBan(executor, membro);
    if (protecao?.tipo === "cargo") {
      const containerUserAntiban = new ContainerBuilder()
        .setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
        .addTextDisplayComponents((textDisplay) =>
          textDisplay.setContent(
            textoBot("ban__voce_nao_pode_banir_2")
          )
        );
      message
        .reply({
          components: [containerUserAntiban],
          flags: MessageFlags.IsComponentsV2,
        })
        .then((msg) => setTimeout(() => msg.delete().catch(() => {}), 10000));
      return;
    }
    if (protecao?.tipo === "panela") {
      const donoPanela = await message.guild.members
        .fetch(protecao.executorID)
        .catch(() => null);
      const containerUserPanela = new ContainerBuilder()
        .setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
        .addTextDisplayComponents((textDisplay) =>
          textDisplay.setContent(
            textoBot("ban__voce_nao_pode_banir_3", { valor: donoPanela ? `<@${donoPanela.id}>` : "alguém" })
          )
        );
      message
        .reply({
          components: [containerUserPanela],
          flags: MessageFlags.IsComponentsV2,
          allowedMentions: { parse: [] },
        })
        .then((msg) => setTimeout(() => msg.delete().catch(() => {}), 10000));
      return;
    }
    if (executor.id === userId) {
      const containerUserOwner = new ContainerBuilder()
        .setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
        .addTextDisplayComponents((textDisplay) =>
          textDisplay.setContent(
            textoBot("ban__voce_nao_pode_banir_4")
          )
        );
      message
        .reply({
          components: [containerUserOwner],
          flags: MessageFlags.IsComponentsV2,
        })
        .then((msg) => setTimeout(() => msg.delete().catch(() => {}), 10000));
      return;
    }
    if (membro.id === message.guild.ownerId) {
      const containerUserOwner = new ContainerBuilder()
        .setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
        .addTextDisplayComponents((textDisplay) =>
          textDisplay.setContent(
            textoBot("ban__voce_nao_pode_banir_5")
          )
        );
      message
        .reply({
          components: [containerUserOwner],
          flags: MessageFlags.IsComponentsV2,
        })
        .then((msg) => setTimeout(() => msg.delete().catch(() => {}), 10000));
      return;
    }
    if (situacaoLimite.motivo === "limite") {
      const renova = situacaoLimite.renova_em
        ? textoBot("ban__seu_limite_renova", { timestamp: Math.floor(situacaoLimite.renova_em / 1000) })
        : "";
      const containerLimiteAtingido = new ContainerBuilder()
        .setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
        .addTextDisplayComponents((textDisplay) =>
          textDisplay.setContent(
            textoBot("ban__voce_atingiu_limite_banimentos", { limite: situacaoLimite.limite, renova })
          )
        );
      message
        .reply({
          components: [containerLimiteAtingido],
          flags: MessageFlags.IsComponentsV2,
        })
        .then((msg) => setTimeout(() => msg.delete().catch(() => {}), 10000));
      return;
    }
    const c = new ContainerBuilder()
      .setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
      .addTextDisplayComponents((textDisplay) =>
        textDisplay.setContent(textoBot("ban__ban", { guild_name: message.guild.name }))
      )
      .addSeparatorComponents((separator) =>
        separator.setSpacing(SeparatorSpacingSize.Small)
      )
      .addSectionComponents((section) =>
        section
          .addTextDisplayComponents((textDisplay) =>
            textDisplay.setContent(
              textoBot("ban__membro_ser_banido_autor", { membro_id: membro.id, user_username: membro.user.username, author_id: message.author.id, author_username: message.author.username, motivo_ban: motivoBan })
            )
          )
          .setThumbnailAccessory((thumbnail) =>
            thumbnail
              .setDescription("Avatar do usuário")
              .setURL(membro.displayAvatarURL({ dynamic: true }))
          )
      )
      .addSeparatorComponents((separator) =>
        separator.setSpacing(SeparatorSpacingSize.Small)
      )
      .addActionRowComponents((actionRow) =>
        actionRow.setComponents(
          new ButtonBuilder()
            .setCustomId(`confirm_ban_${userId}_${message.guild.id}`)
            .setLabel("Confirmar")
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId(`cancel_ban_${message.guild.id}`)
            .setLabel("Cancelar")
            .setStyle(ButtonStyle.Secondary)
        )
      )
      .addSeparatorComponents((separator) =>
        separator.setSpacing(SeparatorSpacingSize.Small)
      );
    const msgBanConfirm = await message.reply({
      components: [c],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] },
    });
    const collector = msgBanConfirm.createMessageComponentCollector({
      time: 30000,
      filter: (i) => i.user.id === message.author.id,
    });
    collector.on("collect", async (interaction) => {
      if (
        interaction.customId === `confirm_ban_${userId}_${message.guild.id}`
      ) {
        try {
          const executorAtual = await message.guild.members
            .fetch(message.author.id)
            .catch(() => null);
          const membroAtual = await message.guild.members
            .fetch(userId)
            .catch(() => null);
          const limiteAtual = executorAtual
            ? await verificarLimite(executorAtual)
            : null;
          const hierarquiaInvalida =
            !executorAtual ||
            !membroAtual ||
            (executorAtual.id !== message.guild.ownerId &&
              executorAtual.roles.highest.position <=
                membroAtual.roles.highest.position);

          if (
            hierarquiaInvalida ||
            executorAtual.id === userId ||
            userId === message.guild.ownerId ||
            !limiteAtual?.pode ||
            (await protecaoAntiBan(executorAtual, membroAtual)) ||
            (await membroAtual.bannable) === false
          ) {
            const containerErro = new ContainerBuilder()
              .setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
              .addTextDisplayComponents((textDisplay) =>
                textDisplay.setContent(
                  textoBot("ban__ban_foi_cancelado_suas")
                )
              );
            await msgBanConfirm.edit({
              components: [containerErro],
              flags: MessageFlags.IsComponentsV2,
            });
            return;
          }

          await membroAtual.ban({
            reason: `${motivoBan} | Banido por ${message.author.username}`,
            deleteMessageSeconds: 60 * 60,
          });
          await client.database.bans.create({
            guildID: message.guild.id,
            executorID: executor.id,
            membroID: membro.id,
            motivo: motivoBan,
            data: Date.now(),
            data_unban: null,
            desbanido_por: "",
            origem: "comando",
          });
          const totalBansExecutorAtualizado =
            await client.database.bans.countDocuments({
              guildID: message.guild.id,
              executorID: executor.id,
            });
          const limiteAtualizado = await verificarLimite(executor);
          const BanidoContainer = new ContainerBuilder()
            .setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
            .addTextDisplayComponents((textDisplay) =>
              textDisplay.setContent(textoBot("ban__ban", { guild_name: message.guild.name }))
            )
            .addSeparatorComponents((separator) =>
              separator.setSpacing(SeparatorSpacingSize.Small)
            )
            .addSectionComponents((section) =>
              section
                .addTextDisplayComponents((textDisplay) =>
                  textDisplay.setContent(
                    textoBot("ban__membro_banido_banido_por", { membro_id: membro.id, user_username: membro.user.username, user_id: interaction.user.id, user_username2: interaction.user.username, motivo_ban: motivoBan, total_bans_executor_atualizado: totalBansExecutorAtualizado, valor: limiteAtualizado.limite !== null
                        ? `-# Limite do ciclo \`${limiteAtualizado.usados}/${limiteAtualizado.limite}\``
                        : "" })
                  )
                )
                .setThumbnailAccessory((thumbnail) =>
                  thumbnail
                    .setDescription("Avatar do usuário")
                    .setURL(membro.displayAvatarURL({ dynamic: true }))
                )
            );
          await msgBanConfirm.edit({
            components: [BanidoContainer],
            flags: MessageFlags.IsComponentsV2,
          });
          let servidorConfigDB = await client.database.servidor.findOne({
            guildID: message.guild.id,
          });
          const validConviteProxy =
            /^https:\/\/discord\.gg\/[a-zA-Z0-9]+$/.test(
              servidor.config.proxy.servidor_proxy_invite
            ) && servidor.config.proxy.ativo;
          const BanidoDMContainer = new ContainerBuilder()
            .setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
            .addTextDisplayComponents((textDisplay) =>
              textDisplay.setContent(
                textoBot("ban__voce_foi_banido_servidor", { guild_name: message.guild.name })
              )
            )
            .addSeparatorComponents((separator) =>
              separator.setSpacing(SeparatorSpacingSize.Small)
            )
            .addSectionComponents((section) =>
              section
                .addTextDisplayComponents((textDisplay) =>
                  textDisplay.setContent(
                    textoBot("ban__banido_por_motivo", { user_username: interaction.user.username, motivo_ban: motivoBan })
                  )
                )
                .setThumbnailAccessory((thumbnail) =>
                  thumbnail
                    .setDescription("Avatar do usuário")
                    .setURL(membro.displayAvatarURL({ dynamic: true }))
                )
            )
            .addSeparatorComponents((separator) =>
              separator.setSpacing(SeparatorSpacingSize.Small)
            )
            .addSectionComponents((section) => {
              section.addTextDisplayComponents((textDisplay) =>
                textDisplay.setContent(
                  validConviteProxy
                    ? `Se você acredita que o banimento foi injusto ou alvo de abuso de permissões, você pode solicitar a remoção do seu banimento entrando na **[Proxy do servidor](${servidor.config.proxy.servidor_proxy_invite})**.`
                    : `Se você acredita que o banimento foi injusto ou alvo de abuso de permissões, entre em contato com a administração do servidor.`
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
                      ? servidor.config.proxy.servidor_proxy_invite
                      : "https://discord.gg/fim"
                  )
                  .setDisabled(!validConviteProxy)
              );
              return section;
            });
          await membro
            .send({
              components: [BanidoDMContainer],
              flags: MessageFlags.IsComponentsV2,
            })
            .catch(() => {});
          if (
            servidorConfigDB.protecao.logs_servidor.moderacao.membro_banido
              .ativo &&
            servidorConfigDB.protecao.logs_servidor.moderacao.membro_banido
              .channelID
          ) {
            const canal = message.guild.channels.cache.get(
              servidorConfigDB.protecao.logs_servidor.moderacao.membro_banido
                .channelID
            );
            if (canal) {
              const containerLogBan = containerLog({
                cor: corLog("ban"),
                titulo: `${message.guild.name} - Banimentos`,
                campos: [
                  {
                    nome: textoBot("ban__staff"),
                    valor: `${interaction.user}\n\`${interaction.user.username}\``,
                  },
                  {
                    nome: textoBot("ban__membro"),
                    valor: `${membro}\n\`${membro.user.username}\``,
                  },
                  {
                    nome: textoBot("ban__motivo"),
                    valor: `\`${motivoBan}\``,
                  },
                ],
                thumbnail: membro.displayAvatarURL({ dynamic: true }),
                rodape: `${message.guild.name} ©`,
              });
              await canal.send(payloadV2(containerLogBan)).catch(() => {});
              const webhook = servidor.config.logs.webhook_logs_ban
                ? new WebhookClient({
                    url: servidor.config.logs.webhook_logs_ban,
                  })
                : null;
              if (webhook && servidor.config.logs.logs_ativo) {
                await webhook
                  .send(
                    payloadWebhookV2(containerLogBan, {
                      username: message.guild.name,
                      avatarURL: message.guild.iconURL({ dynamic: false }),
                    })
                  )
                  .catch(() => {});
              }
            }
          }
        } catch (error) {
          console.error("[LOGS] Erro ao banir membro:", error);
          const containerErro = new ContainerBuilder()
            .setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
            .addTextDisplayComponents((textDisplay) =>
              textDisplay.setContent(textoBot("ban__erro_banir_membro"))
            );
          await msgBanConfirm.edit({
            components: [containerErro],
            flags: MessageFlags.IsComponentsV2,
          });
        }
      } else if (interaction.customId === `cancel_ban_${message.guild.id}`) {
        await msgBanConfirm.delete().catch(() => {});
      }
      collector.on("end", () => {
        msgBanConfirm.delete().catch(() => {});
      });
    });
  },
};
