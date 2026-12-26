const {
	ApplicationCommandType,
	ApplicationCommandOptionType,
	PermissionFlagsBits,
} = require("discord.js");
const logica = require("../../logica/admin/ban");
const { executarLogica } = require("../../../utils/slashCompat");

module.exports = {
	name: "ban",
	description: "Banir um usuário",
	type: ApplicationCommandType.ChatInput,
	userPermissions: [PermissionFlagsBits.SendMessages],
	botPermissions: PermissionFlagsBits.Administrator,
	cooldown: 10,
	options: [
		{
			name: "usuario",
			description: "Membro a ser banido",
			type: ApplicationCommandOptionType.User,
			required: true,
		},
		{
			name: "motivo",
			description: "Motivo do banimento",
			type: ApplicationCommandOptionType.String,
			required: false,
			max_length: 400,
		},
	],
	run: (client, interaction) => {
		const usuario = interaction.options.getUser("usuario");
		const membro = interaction.options.getMember("usuario");
		const motivo = interaction.options.getString("motivo");
		return executarLogica(client, interaction, logica.run, {
			args: [usuario.id, ...(motivo ? [motivo] : [])],
			mencoes: { users: [usuario], members: [membro] },
		});
	},
};
