const { ApplicationCommandType, PermissionFlagsBits } = require("discord.js");
const logica = require("../../logica/admin/blcargo");
const { executarLogica } = require("../../../utils/slashCompat");

module.exports = {
	name: "blcargo",
	description: "Limita membros a receber cargos configurados",
	type: ApplicationCommandType.ChatInput,
	userPermissions: [PermissionFlagsBits.SendMessages],
	botPermissions: PermissionFlagsBits.Administrator,
	cooldown: 10,
	run: (client, interaction) => executarLogica(client, interaction, logica.run),
};
