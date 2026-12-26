const textoBot = require("../../../utils/textos").registrar("Tempo em call", {
	tempocall__sistema_tempo_call_nao: "> {emoji:erro} O sistema de tempo em call está desligado.",
});
const { obterConfig, payloadRanking } = require("../../../eventos/eventosTempocall");

module.exports = {
	name: "rankcall",
	aliases: ["callrank", "rankingtempocall", "rankingcall"],
	description: "Exibe o top 10 de tempo em call",
	userPermissions: [],
	botPermissions: [],
	category: "Utilidades",
	cooldown: 20,
	dev: false,
	run: async (client, message) => {
		const cfg = await obterConfig();
		if (!cfg?.ativo) return message.reply(textoBot("tempocall__sistema_tempo_call_nao"));
		return message.reply(await payloadRanking(message.guild, cfg));
	},
};
