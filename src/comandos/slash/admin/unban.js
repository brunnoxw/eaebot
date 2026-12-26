const {
	ApplicationCommandType,
	ApplicationCommandOptionType,
	PermissionFlagsBits,
} = require("discord.js");
const logica = require("../../logica/admin/unban");
const { executarLogica } = require("../../../utils/slashCompat");

module.exports = {
	name: "unban",
	description: "Desbanir um usuário",
	type: ApplicationCommandType.ChatInput,
	userPermissions: [PermissionFlagsBits.SendMessages],
	botPermissions: PermissionFlagsBits.Administrator,
	cooldown: 10,
	options: [
		{
			name: "usuario",
			description: "ID (ou menção) do usuário banido",
			type: ApplicationCommandOptionType.String,
			required: true,
			autocomplete: true,
			max_length: 32,
		},
	],
	autocomplete: async (client, interaction) => {
		const termo = String(interaction.options.getFocused() || "").toLowerCase();
		const bans = await interaction.guild.bans.fetch().catch(() => null);
		if (!bans) return interaction.respond([]).catch(() => {});
		const opcoes = [...bans.values()]
			.filter(
				(b) =>
					!termo ||
					b.user.id.includes(termo) ||
					b.user.username.toLowerCase().includes(termo)
			)
			.slice(0, 25)
			.map((b) => ({
				name: `${b.user.username} (${b.user.id})`.slice(0, 100),
				value: b.user.id,
			}));
		return interaction.respond(opcoes).catch(() => {});
	},
	run: (client, interaction) => {
		const usuario = interaction.options.getString("usuario").trim();
		return executarLogica(client, interaction, logica.run, {
			args: [usuario],
		});
	},
};
