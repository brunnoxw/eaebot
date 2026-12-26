const {
  ApplicationCommandType,
  PermissionFlagsBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require("discord.js");

module.exports = {
  name: "Gerenciar Áudio",
  type: ApplicationCommandType.User,
  userPermissions: [
    PermissionFlagsBits.MuteMembers,
    PermissionFlagsBits.DeafenMembers,
  ],
  botPermissions: [
    PermissionFlagsBits.MuteMembers,
    PermissionFlagsBits.DeafenMembers,
  ],
  category: "Voice",
  cooldown: 3,
  dev: false,

  run: async (client, interaction) => {
      const targetMember = interaction.targetMember;

      if (!targetMember.voice.channel) {
        return interaction.reply({
          content: `${targetMember.user.tag} não está em nenhum canal de voz.`,
          ephemeral: true,
        });
      }

    }
};
