const { LabelBuilder, UserSelectMenuBuilder, TextInputBuilder, TextInputStyle } = require("discord.js");

const camposUsuario = (campo, titulo, descricao) => [
	new LabelBuilder()
		.setLabel(titulo)
		.setDescription(descricao)
		.setUserSelectMenuComponent(
			new UserSelectMenuBuilder()
				.setCustomId(campo)
				.setPlaceholder("Selecione um usuário...")
				.setRequired(false)
				.setMinValues(0)
				.setMaxValues(1)
		),
	new LabelBuilder()
		.setLabel("Ou coloque o ID do usuário")
		.setDescription("Use se não achar a pessoa na lista. Se preencher os dois, vale o selecionado.")
		.setTextInputComponent(
			new TextInputBuilder()
				.setCustomId(`${campo}_id`)
				.setStyle(TextInputStyle.Short)
				.setPlaceholder("Ex.: 123456789012345678")
				.setRequired(false)
				.setMaxLength(25)
		),
];

async function lerUsuario(interaction, campo) {
	const selecionado = interaction.fields.getSelectedUsers(campo)?.first()?.id;
	const digitado = (interaction.fields.getTextInputValue(`${campo}_id`) || "").trim();
	if (!selecionado && !digitado) return { erro: "vazio" };
	const id = selecionado || digitado.match(/^(?:<@!?)?(\d{17,20})>?$/)?.[1];
	if (!id) return { erro: "invalido" };
	if (id === interaction.user.id) return { erro: "proprio" };
	const membro = await interaction.guild.members.fetch(id).catch(() => null);
	if (!membro || membro.user.bot) return { erro: "invalido" };
	return { usuario: membro.user };
}

module.exports = { camposUsuario, lerUsuario };
