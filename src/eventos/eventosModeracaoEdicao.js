const { Events } = require("discord.js");
const { processarMensagem } = require("../utils/moderacao");

module.exports = {
	name: Events.MessageUpdate,
	async execute(client, antiga, nova) {
		try {
			if (!nova?.guild || nova.partial) return;
			if (antiga?.content === nova.content) return;
			await processarMensagem(client, nova, { edicao: true });
		} catch (e) {
			console.error("[AUTOMOD] Erro ao verificar edição:", e);
		}
	},
};
