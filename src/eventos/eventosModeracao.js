const { Events } = require("discord.js");
const { processarMensagem } = require("../utils/moderacao");

module.exports = {
	name: Events.MessageCreate,
	async execute(client, message) {
		try {
			await processarMensagem(client, message);
		} catch (e) {
			console.error("[AUTOMOD] Erro ao verificar mensagem:", e);
		}
	},
};
