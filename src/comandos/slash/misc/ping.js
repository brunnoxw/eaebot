const { ApplicationCommandType, PermissionFlagsBits } = require("discord.js");
const { resposta } = require("../../../utils/respostas");

module.exports = {
	name: "ping",
	description: "Veja a latência do bot e da API",
	type: ApplicationCommandType.ChatInput,
	userPermissions: [PermissionFlagsBits.SendMessages],
	botPermissions: PermissionFlagsBits.Administrator,
	cooldown: 10,

	run: async (client, interaction) => {
		await interaction.deferReply();
		const reply = await interaction.fetchReply();
		const latency = reply.createdTimestamp - interaction.createdTimestamp;
		await interaction.editReply(await resposta("ping", { latencia: String(latency), api: String(Math.round(client.ws.ping)) }, { guild: interaction.guild }));
	},
};
