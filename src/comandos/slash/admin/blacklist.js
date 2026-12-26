const { ApplicationCommandType, PermissionFlagsBits } = require("discord.js");
const logica = require("../../logica/admin/blacklist");
const { executarLogica } = require("../../../utils/slashCompat");

module.exports = {
	name: "blacklist",
	description: "Abre o painel da blacklist (adicionar, remover e listar membros)",
	type: ApplicationCommandType.ChatInput,
	userPermissions: [PermissionFlagsBits.SendMessages],
	botPermissions: PermissionFlagsBits.Administrator,
	cooldown: 10,
	run: (client, interaction) => executarLogica(client, interaction, logica.run),
};
