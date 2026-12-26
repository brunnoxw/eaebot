const textoBot = require("../../../utils/textos").registrar("Avatar", {
	avatar__avatar: "## Avatar de {target_user_tag}",
	avatar__ocorreu_erro_executar_este: "{emoji:erro} Ocorreu um erro ao executar este comando.",
});

const {
  ApplicationCommandType,
  PermissionFlagsBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  TextDisplayBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  MessageFlags,
} = require("discord.js");
module.exports = {
  name: "Ver Avatar",
  type: ApplicationCommandType.User,
  userPermissions: [],
  botPermissions: [PermissionFlagsBits.SendMessages],
  category: "User",
  cooldown: 3,
  dev: false,
  run: async (client, interaction) => {
    try {
      const targetUser = interaction.targetUser;
      const targetMember = interaction.targetMember;
      const avatarURL = targetUser.displayAvatarURL({
        dynamic: true,
        size: 4096,
      });
      const guildAvatarURL = targetMember?.avatarURL({
        dynamic: true,
        size: 4096,
      });
      const row = new ActionRowBuilder();
      row.addComponents(
        new ButtonBuilder()
          .setLabel("Avatar Global")
          .setStyle(ButtonStyle.Link)
          .setURL(avatarURL)
      );
      if (guildAvatarURL && guildAvatarURL !== avatarURL) {
        row.addComponents(
          new ButtonBuilder()
            .setLabel("Avatar do Servidor")
            .setStyle(ButtonStyle.Link)
            .setURL(guildAvatarURL)
        );
      }
      const container = new ContainerBuilder()
        .setAccentColor(0xffffff)
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(textoBot("avatar__avatar", { target_user_tag: targetUser.tag }))
        )
        .addMediaGalleryComponents(
          new MediaGalleryBuilder().addItems(
            new MediaGalleryItemBuilder()
              .setURL(guildAvatarURL || avatarURL)
              .setDescription(`Avatar de ${targetUser.tag}`)
          )
        )
        .addSeparatorComponents(
          new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small)
        )
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `-# ${
              guildAvatarURL
                ? "Este é o avatar personalizado do servidor"
                : "Este é o avatar global"
            }`
          )
        )
        .addActionRowComponents(row);
      await interaction.reply({
        components: [container],
        flags: [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral],
      });
    } catch (error) {
      console.error("Erro no comando de contexto avatar:", error);
      await interaction.reply({
        content: textoBot("avatar__ocorreu_erro_executar_este"),
        flags: MessageFlags.Ephemeral,
      });
    }
  },
};
