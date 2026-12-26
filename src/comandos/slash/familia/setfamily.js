const {
	ApplicationCommandType,
	ApplicationCommandOptionType,
	PermissionFlagsBits,
} = require("discord.js");
const logica = require("../../logica/familia/setfamily");
const { executarLogica } = require("../../../utils/slashCompat");

const opcaoUsuario = (descricao, required = true) => ({
	name: "usuario",
	description: descricao,
	type: ApplicationCommandOptionType.User,
	required,
});

module.exports = {
	name: "setfamily",
	description: "Gerenciamento de permissões de famílias (Admin)",
	type: ApplicationCommandType.ChatInput,
	userPermissions: [PermissionFlagsBits.Administrator],
	botPermissions: [],
	cooldown: 3,
	options: [
		{
			name: "set",
			description: "Dar permissão para um usuário gerenciar família",
			type: ApplicationCommandOptionType.Subcommand,
			options: [opcaoUsuario("Usuário que poderá ter uma família")],
		},
		{
			name: "remove",
			description: "Remover a permissão de família de um usuário",
			type: ApplicationCommandOptionType.Subcommand,
			options: [opcaoUsuario("Usuário que perderá a permissão")],
		},
		{
			name: "info",
			description: "Ver informações de uma família",
			type: ApplicationCommandOptionType.Subcommand,
			options: [opcaoUsuario("Dono da família (padrão: você)", false)],
		},
		{
			name: "list",
			description: "Listar todas as famílias do servidor",
			type: ApplicationCommandOptionType.Subcommand,
		},
	],
	run: (client, interaction) => {
		const sub = interaction.options.getSubcommand();
		const usuario = interaction.options.getUser("usuario");
		const membro = interaction.options.getMember("usuario");
		return executarLogica(client, interaction, logica.run, {
			args: [sub, ...(usuario ? [usuario.id] : [])],
			mencoes: {
				users: usuario ? [usuario] : [],
				members: membro ? [membro] : [],
			},
		});
	},
};
