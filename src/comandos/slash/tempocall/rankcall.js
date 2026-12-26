const { ApplicationCommandType } = require("discord.js");
const logica = require("../../logica/tempocall/rankcall");
const { executarLogica } = require("../../../utils/slashCompat");

module.exports = {
	name: "rankcall",
	description: "Exibe o top 10 ranking de tempo em call",
	type: ApplicationCommandType.ChatInput,
	userPermissions: [],
	botPermissions: [],
	cooldown: 20,
	run: (client, interaction) => executarLogica(client, interaction, logica.run),
};
