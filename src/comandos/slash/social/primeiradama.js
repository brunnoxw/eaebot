const { ApplicationCommandType, PermissionFlagsBits } = require("discord.js");
const { abrirPainel } = require("../../../eventos/eventosPrimeiraDama");

module.exports = {
	name: "primeiradama",
	description: "Veja, adicione e remova suas primeiras damas",
	type: ApplicationCommandType.ChatInput,
	userPermissions: [],
	botPermissions: [PermissionFlagsBits.ManageRoles],
	cooldown: 3,
	run: (client, interaction) => abrirPainel(interaction),
};
