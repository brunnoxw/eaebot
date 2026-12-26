const {
	ApplicationCommandType,
	ApplicationCommandOptionType,
	PermissionFlagsBits,
} = require("discord.js");
const logica = require("../../logica/admin/addemoji");
const { executarLogica } = require("../../../utils/slashCompat");

module.exports = {
	name: "addemoji",
	description: "Adiciona um ou vários emojis ao servidor",
	type: ApplicationCommandType.ChatInput,
	userPermissions: [PermissionFlagsBits.ManageGuildExpressions],
	botPermissions: [PermissionFlagsBits.ManageGuildExpressions],
	cooldown: 5,
	options: [
		{
			name: "emojis",
			description: "Emojis de outros servidores ou links de imagem (pode colocar vários)",
			type: ApplicationCommandOptionType.String,
			required: false,
		},
		{
			name: "imagem",
			description: "Imagem para virar emoji",
			type: ApplicationCommandOptionType.Attachment,
			required: false,
		},
		{
			name: "nome",
			description: "Nome do emoji (quando adicionar só um)",
			type: ApplicationCommandOptionType.String,
			required: false,
			min_length: 2,
			max_length: 32,
		},
	],
	run: (client, interaction) => {
		const emojis = interaction.options.getString("emojis");
		const imagem = interaction.options.getAttachment("imagem");
		const nome = interaction.options.getString("nome");
		return executarLogica(client, interaction, logica.run, {
			args: [...(emojis ? emojis.split(/\s+/) : []), ...(nome ? [nome.replace(/\s+/g, "_")] : [])],
			anexos: imagem ? [imagem] : [],
		});
	},
};
