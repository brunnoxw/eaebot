const {
	ApplicationCommandType,
	ApplicationCommandOptionType,
} = require("discord.js");
const logica = require("../../logica/familia/family");
const { executarLogica } = require("../../../utils/slashCompat");

const opcaoUsuario = (descricao) => ({
	name: "usuario",
	description: descricao,
	type: ApplicationCommandOptionType.User,
	required: true,
});

module.exports = {
	name: "familia",
	description: "Sistema de gerenciamento da sua família",
	type: ApplicationCommandType.ChatInput,
	userPermissions: [],
	botPermissions: [],
	cooldown: 3,
	options: [
		{
			name: "painel",
			description: "Abre o painel de gerenciamento da sua família",
			type: ApplicationCommandOptionType.Subcommand,
		},
		{
			name: "add",
			description: "Adiciona um membro à sua família",
			type: ApplicationCommandOptionType.Subcommand,
			options: [opcaoUsuario("Membro a adicionar")],
		},
		{
			name: "rem",
			description: "Remove um membro da sua família",
			type: ApplicationCommandOptionType.Subcommand,
			options: [opcaoUsuario("Membro a remover")],
		},
	],
	run: (client, interaction) => {
		const sub = interaction.options.getSubcommand();
		if (sub === "painel") return executarLogica(client, interaction, logica.run);
		const usuario = interaction.options.getUser("usuario");
		const membro = interaction.options.getMember("usuario");
		return executarLogica(client, interaction, logica.run, {
			args: [sub, usuario.id],
			mencoes: { users: [usuario], members: [membro] },
		});
	},
};
