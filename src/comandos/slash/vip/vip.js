const {
	ApplicationCommandType,
	ApplicationCommandOptionType,
	PermissionFlagsBits,
} = require("discord.js");
const logica = require("../../logica/vip/vip");
const { executarLogica } = require("../../../utils/slashCompat");

const opcaoUsuario = (descricao) => ({
	name: "usuario",
	description: descricao,
	type: ApplicationCommandOptionType.User,
	required: true,
});

module.exports = {
	name: "vip",
	description: "Gerencia seu VIP ativo no servidor",
	type: ApplicationCommandType.ChatInput,
	userPermissions: [],
	botPermissions: [
		PermissionFlagsBits.ManageRoles,
		PermissionFlagsBits.ManageChannels,
	],
	options: [
		{
			name: "painel",
			description: "Abre o painel do seu VIP (cargo, call e configurações)",
			type: ApplicationCommandOptionType.Subcommand,
		},
		{
			name: "add",
			description: "Dá o seu cargo VIP a um membro",
			type: ApplicationCommandOptionType.Subcommand,
			options: [opcaoUsuario("Membro que receberá o cargo")],
		},
		{
			name: "rem",
			description: "Remove o seu cargo VIP de um membro",
			type: ApplicationCommandOptionType.Subcommand,
			options: [opcaoUsuario("Membro que perderá o cargo")],
		},
		{
			name: "list",
			description: "Lista os membros com o seu cargo VIP",
			type: ApplicationCommandOptionType.Subcommand,
		},
	],
	run: (client, interaction) => {
		const sub = interaction.options.getSubcommand();
		if (sub === "painel") return executarLogica(client, interaction, logica.run);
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
