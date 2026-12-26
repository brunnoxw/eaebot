const textoBot = require("../../../utils/textos").registrar("Tempo em call", {
	ranktempocall__ranking_tempo_call_enviado: "{emoji:certo} | Ranking de tempo em call enviado com sucesso! Ele se atualiza sozinho.",
	ranktempocall__ocorreu_erro_enviar_ranking: "{emoji:erro} | Ocorreu um erro ao enviar o ranking.",
});

const { PermissionFlagsBits } = require("discord.js");
module.exports = {
	name: "ranktempocall",
	aliases: ["toptempocall", "rtc"],
	description: "Envia o ranking de tempo em call com atualização automática",
	userPermissions: [PermissionFlagsBits.ManageGuild],
	botPermissions: [],
	category: "Utilidades",
	cooldown: 10,
	dev: false,
	run: async (client, message, args, prefix, devs = []) => {
		if (!devs.includes(message.author.id)) return;
		try {
			await require("../../../eventos/eventosTempocall").publicarRanking(message.guild, message.channel.id);
			await message
				.reply({
					content: textoBot("ranktempocall__ranking_tempo_call_enviado"),
				})
				.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 5000));
		} catch (error) {
			console.error("[RANKING TEMPOCALL] Erro ao enviar ranking:", error);
			return message.reply({
				content: textoBot("ranktempocall__ocorreu_erro_enviar_ranking"),
			});
		}
	},
};
