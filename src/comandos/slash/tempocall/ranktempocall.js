const textoBot = require("../../../utils/textos").registrar("Tempo em call", {
	ranktempocall_slash__este_comando_restrito_aos: "{emoji:erro} | Este comando é restrito aos desenvolvedores.",
});

const {
	ApplicationCommandType,
	PermissionFlagsBits,
	MessageFlags,
} = require("discord.js");
const logica = require("../../logica/tempocall/ranktempocall");
const { executarLogica } = require("../../../utils/slashCompat");

module.exports = {
	name: "ranktempocall",
	description: "Envia neste canal o ranking de tempo em call com atualização automática",
	type: ApplicationCommandType.ChatInput,
	userPermissions: [PermissionFlagsBits.ManageGuild],
	botPermissions: [],
	cooldown: 10,
	run: (client, interaction) => {
		const devs = (process.env.DEVS || "").split(",").map((id) => id.trim());
		if (!devs.includes(interaction.user.id)) {
			return interaction.reply({
				content: textoBot("ranktempocall_slash__este_comando_restrito_aos"),
				flags: MessageFlags.Ephemeral,
			});
		}
		return executarLogica(client, interaction, logica.run);
	},
};
