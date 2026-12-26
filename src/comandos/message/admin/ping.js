const { PermissionFlagsBits } = require("discord.js");
const { resposta } = require("../../../utils/respostas");

module.exports = {
	name: "ping",
	aliases: ["latencia", "pong"],
	description: "Veja a latência do bot e da API",
	userPermissions: [PermissionFlagsBits.SendMessages],
	botPermissions: PermissionFlagsBits.Administrator,
	category: "Info",
	cooldown: 10,
	dev: false,

	run: async (client, message) => {
		const inicio = Date.now();
		const api = String(Math.round(client.ws.ping));
		const msg = await message.reply(await resposta("ping", { latencia: "…", api }, { guild: message.guild }));
		await msg.edit(await resposta("ping", { latencia: String(Date.now() - inicio), api }, { guild: message.guild }));
	},
};
