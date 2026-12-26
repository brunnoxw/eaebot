const { ApplicationCommandType, PermissionFlagsBits } = require("discord.js");
const logica = require("../../logica/admin/nuke");
const { executarLogica } = require("../../../utils/slashCompat");

module.exports = {
	name: "nuke",
	description: "Recria o canal atual (apaga todas as mensagens)",
	type: ApplicationCommandType.ChatInput,
	userPermissions: [],
	botPermissions: PermissionFlagsBits.Administrator,
	cooldown: 10,
	run: (client, interaction) => executarLogica(client, interaction, logica.run),
};
