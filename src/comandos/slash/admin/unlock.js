const { ApplicationCommandOptionType, ApplicationCommandType, ChannelType } = require("discord.js");
const { name, description, userPermissions, painelLibera, botPermissions, cooldown, run } = require("../../logica/admin/lock").unlock;
const { executarLogica } = require("../../../utils/slashCompat");

module.exports = {
	name,
	description,
	type: ApplicationCommandType.ChatInput,
	userPermissions,
	painelLibera,
	botPermissions,
	cooldown,
	options: [
		{ name: "canal", description: "Qual canal destrancar (padrão: este)", type: ApplicationCommandOptionType.Channel, channel_types: [ChannelType.GuildText, ChannelType.GuildAnnouncement], required: false },
		{ name: "motivo", description: "Motivo", type: ApplicationCommandOptionType.String, required: false, max_length: 400 },
	],
	run: (client, interaction) => {
		const canal = interaction.options.getChannel("canal") || interaction.channel;
		const motivo = interaction.options.getString("motivo");
		return executarLogica(client, interaction, run, { args: [canal.id, ...(motivo ? [motivo] : [])] });
	},
};
