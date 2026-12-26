const { ApplicationCommandOptionType, ApplicationCommandType } = require("discord.js");
const { name, description, userPermissions, botPermissions, cooldown, run } = require("../../logica/admin/kick");
const { executarLogica } = require("../../../utils/slashCompat");

module.exports = {
	name,
	description,
	type: ApplicationCommandType.ChatInput,
	userPermissions,
	botPermissions,
	cooldown,
	options: [
		{ name: "usuario", description: "Quem vai ser expulso", type: ApplicationCommandOptionType.User, required: true },
		{ name: "motivo", description: "Motivo do kick", type: ApplicationCommandOptionType.String, required: false, max_length: 400 },
	],
	run: (client, interaction) => {
		const { options } = interaction;
		const usuario = options.getUser("usuario");
		const motivo = options.getString("motivo");
		return executarLogica(client, interaction, run, {
			args: [usuario.id, ...(motivo ? [motivo] : [])],
			mencoes: { users: [usuario], members: [options.getMember("usuario")] },
		});
	},
};
