const textoBot = require("../../../utils/textos").registrar("Tempo em call", {
	tempocall__usuario_nao_encontrado: "> {emoji:erro} Usuário não encontrado.",
	tempocall__sistema_tempo_call_nao: "> {emoji:erro} O sistema de tempo em call está desligado.",
});
const { obterConfig, payloadPerfil } = require("../../../eventos/eventosTempocall");

module.exports = {
	name: "tempocall",
	aliases: ["calltime", "tempo", "ct"],
	description: "Mostra o tempo em calls de voz e a próxima meta.",
	userPermissions: [],
	botPermissions: [],
	category: "Utilidades",
	cooldown: 3,
	run: async (client, message, args) => {
		const alvo = args[0] ? message.mentions.users.first() || (await client.users.fetch(args[0]).catch(() => null)) : message.author;
		if (!alvo) return message.reply(textoBot("tempocall__usuario_nao_encontrado"));
		const cfg = await obterConfig();
		if (!cfg?.ativo) return message.reply(textoBot("tempocall__sistema_tempo_call_nao"));
		const member = await message.guild.members.fetch(alvo.id).catch(() => null);
		return message.reply(await payloadPerfil(message.guild, alvo, member));
	},
};
