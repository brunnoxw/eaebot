const { ApplicationCommandType, PermissionFlagsBits } = require("discord.js");
const { abrir } = require("../../../eventos/eventosAuditoria");

module.exports = {
	name: "Registro de auditoria",
	type: ApplicationCommandType.User,
	userPermissions: [PermissionFlagsBits.ViewAuditLog],
	botPermissions: [],
	category: "User",
	cooldown: 3,
	dev: false,
	run: (client, interaction) => abrir(interaction, interaction.targetUser.id),
};
