const { ApplicationCommandType } = require("discord.js");
const { abrirModal } = require("../../../eventos/eventosTellonym");

module.exports = {
	name: "tell",
	description: "Mande uma mensagem anônima (Tellonym) para alguém do servidor",
	type: ApplicationCommandType.ChatInput,
	userPermissions: [],
	cooldown: 3,
	run: (client, interaction) => abrirModal(interaction),
};
