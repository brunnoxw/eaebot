const {
	ApplicationCommandType,
	ApplicationCommandOptionType,
	PermissionFlagsBits,
} = require("discord.js");
const logica = require("../../logica/admin/groles");
const { executarLogica } = require("../../../utils/slashCompat");

module.exports = {
	name: "groles",
	description: "Gerencie os seus cargos ou de outros membros do servidor",
	type: ApplicationCommandType.ChatInput,
	userPermissions: [PermissionFlagsBits.SendMessages],
	botPermissions: PermissionFlagsBits.Administrator,
	cooldown: 10,
	options: [
		{
			name: "usuario",
			description: "Membro a gerenciar (padrão: você)",
			type: ApplicationCommandOptionType.User,
			required: false,
		},
	],
	run: (client, interaction) => {
		const membro = interaction.options.getMember("usuario");
		return executarLogica(client, interaction, logica.run, {
			args: membro ? [membro.id] : [],
			mencoes: { members: membro ? [membro] : [], users: membro ? [membro.user] : [] },
		});
	},
};
