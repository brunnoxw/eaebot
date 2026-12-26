const {
	ApplicationCommandType,
	ApplicationCommandOptionType,
} = require("discord.js");
const logica = require("../../logica/tempocall/tempocall");
const { executarLogica } = require("../../../utils/slashCompat");

module.exports = {
	name: "tempocall",
	description: "Mostra o tempo em calls de voz do usuário",
	type: ApplicationCommandType.ChatInput,
	userPermissions: [],
	botPermissions: [],
	cooldown: 3,
	options: [
		{
			name: "usuario",
			description: "Usuário a consultar (padrão: você)",
			type: ApplicationCommandOptionType.User,
			required: false,
		},
	],
	run: (client, interaction) => {
		const usuario = interaction.options.getUser("usuario");
		return executarLogica(client, interaction, logica.run, {
			args: usuario ? [usuario.id] : [],
			mencoes: { users: usuario ? [usuario] : [] },
		});
	},
};
