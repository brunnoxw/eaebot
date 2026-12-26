const {
	ApplicationCommandType,
	ApplicationCommandOptionType,
} = require("discord.js");
const logica = require("../../logica/utilidades/avatar");
const { executarLogica } = require("../../../utils/slashCompat");

module.exports = {
	name: "avatar",
	description: "Mostra o avatar de um usuário",
	type: ApplicationCommandType.ChatInput,
	userPermissions: [],
	botPermissions: [],
	cooldown: 3,
	options: [
		{
			name: "usuario",
			description: "Usuário (padrão: você)",
			type: ApplicationCommandOptionType.User,
			required: false,
		},
		{
			name: "formato",
			description: "Formato da imagem",
			type: ApplicationCommandOptionType.String,
			required: false,
			choices: ["png", "jpg", "webp", "gif"].map((f) => ({ name: f, value: f })),
		},
	],
	run: (client, interaction) => {
		const usuario = interaction.options.getUser("usuario") || interaction.user;
		const formato = interaction.options.getString("formato");
		return executarLogica(client, interaction, logica.run, {
			args: [usuario.id, ...(formato ? [formato] : [])],
			mencoes: { users: [usuario] },
		});
	},
};
