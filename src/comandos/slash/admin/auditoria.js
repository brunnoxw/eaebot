const { ApplicationCommandOptionType, ApplicationCommandType, PermissionFlagsBits } = require("discord.js");
const { abrir } = require("../../../eventos/eventosAuditoria");
const { CATEGORIAS, PERIODOS } = require("../../../utils/historicoAuditoria");

const escolhas = (lista) => lista.map(({ label, value }) => ({ name: label, value }));

module.exports = {
	name: "auditoria",
	description: "Mostra o que um membro fez ou sofreu no registro de auditoria",
	type: ApplicationCommandType.ChatInput,
	userPermissions: [PermissionFlagsBits.ViewAuditLog],
	botPermissions: [],
	cooldown: 3,
	options: [
		{ name: "usuario", description: "De quem ver (padrão: você)", type: ApplicationCommandOptionType.User, required: false },
		{ name: "tipo", description: "Que tipo de ação ver", type: ApplicationCommandOptionType.String, required: false, choices: escolhas(CATEGORIAS) },
		{
			name: "mostrar",
			description: "O que a pessoa fez ou o que fizeram com ela",
			type: ApplicationCommandOptionType.String,
			required: false,
			choices: [
				{ name: "Tudo", value: "todos" },
				{ name: "O que a pessoa fez", value: "fez" },
				{ name: "O que fizeram com a pessoa", value: "sofreu" },
			],
		},
		{ name: "periodo", description: "De quanto tempo atrás", type: ApplicationCommandOptionType.String, required: false, choices: escolhas(PERIODOS) },
	],
	run: (client, interaction) => {
		const { options } = interaction;
		return abrir(interaction, (options.getUser("usuario") || interaction.user).id, {
			categoria: options.getString("tipo") || undefined,
			filtro: options.getString("mostrar") || undefined,
			periodo: options.getString("periodo") || undefined,
		});
	},
};
