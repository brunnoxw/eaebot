const { ApplicationCommandOptionType, ApplicationCommandType, PermissionFlagsBits } = require("discord.js");
const { abrir } = require("../../../eventos/eventosHistorico");

module.exports = {
	name: "historico",
	description: "Mostra os castigos, bans e kicks que uma pessoa já levou",
	type: ApplicationCommandType.ChatInput,
	userPermissions: [PermissionFlagsBits.ModerateMembers],
	painelLibera: true,
	botPermissions: [],
	cooldown: 3,
	options: [{ name: "usuario", description: "De quem ver o histórico", type: ApplicationCommandOptionType.User, required: true }],
	run: (client, interaction) => abrir(interaction, interaction.options.getUser("usuario").id),
};
