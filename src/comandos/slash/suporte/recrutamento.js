const { ApplicationCommandType, ApplicationCommandOptionType, MessageFlags } = require("discord.js");
const { obterConfig, respostaLink, respostaPerfil, respostaRanking } = require("../../../eventos/eventosMigRec");

module.exports = {
	name: "recrutamento",
	description: "Seu link de recrutamento, seus recrutados e o ranking",
	type: ApplicationCommandType.ChatInput,
	userPermissions: [],
	cooldown: 3,
	options: [
		{ name: "link", description: "Pega o seu link pessoal de recrutamento", type: ApplicationCommandOptionType.Subcommand },
		{
			name: "perfil",
			description: "Quantas pessoas você (ou alguém) recrutou",
			type: ApplicationCommandOptionType.Subcommand,
			options: [{ name: "usuario", description: "Recrutador", type: ApplicationCommandOptionType.User, required: false }],
		},
		{ name: "ranking", description: "Os recrutadores que mais trouxeram gente", type: ApplicationCommandOptionType.Subcommand },
	],
	run: async (client, interaction) => {
		const sub = interaction.options.getSubcommand();
		const guild = interaction.guild;
		const ligado = (await obterConfig(guild.id))?.recrutamento?.ativo;
		if (!ligado) return interaction.reply({ content: "O recrutamento está desligado.", flags: MessageFlags.Ephemeral });
		await interaction.deferReply(sub === "link" ? { flags: MessageFlags.Ephemeral } : {});
		if (sub === "link") return interaction.editReply(await respostaLink(guild, interaction.user.id));
		if (sub === "perfil") return interaction.editReply(await respostaPerfil(guild, (interaction.options.getUser("usuario") || interaction.user).id));
		return interaction.editReply(await respostaRanking(guild));
	},
};
