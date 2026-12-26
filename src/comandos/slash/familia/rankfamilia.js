const textoBot = require("../../../utils/textos").registrar("Família (ranking)", {
	rankfamilia_slash__envio_manual_ranking_familias: "{emoji:info} | O envio manual do ranking de famílias está desativado no momento.",
});

const { ApplicationCommandType, PermissionFlagsBits } = require("discord.js");
const logica = require("../../logica/familia/rankfamilia");
const { executarLogica } = require("../../../utils/slashCompat");

module.exports = {
	name: "rankfamilia",
	description: "Envia o ranking de famílias com atualização automática",
	type: ApplicationCommandType.ChatInput,
	userPermissions: [PermissionFlagsBits.ManageGuild],
	botPermissions: [],
	cooldown: 10,
	run: (client, interaction) =>
		executarLogica(client, interaction, logica.run, {
			semResposta: textoBot("rankfamilia_slash__envio_manual_ranking_familias"),
		}),
};
