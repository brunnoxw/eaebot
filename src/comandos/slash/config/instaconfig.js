const { ApplicationCommandType, PermissionFlagsBits } = require("discord.js");
const logica = require("../../logica/config/instaconfig");
const { executarLogica } = require("../../../utils/slashCompat");

module.exports = {
	name: "instaconfig",
	description: "Configura as suas sociais para postar no Instagram",
	type: ApplicationCommandType.ChatInput,
	userPermissions: [],
	botPermissions: PermissionFlagsBits.Administrator,
	cooldown: 10,
	run: (client, interaction) => executarLogica(client, interaction, logica.run),
};
