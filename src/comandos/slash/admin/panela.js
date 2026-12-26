const { ApplicationCommandType, PermissionFlagsBits } = require("discord.js");
const logica = require("../../logica/admin/panela");
const { executarLogica } = require("../../../utils/slashCompat");

module.exports = {
	name: "cupula",
	description: "Dê ou tire seus cargos especiais dos membros",
	type: ApplicationCommandType.ChatInput,
	userPermissions: [],
	botPermissions: [PermissionFlagsBits.ManageRoles],
	cooldown: 0,
	run: (client, interaction) => executarLogica(client, interaction, logica.run),
};
