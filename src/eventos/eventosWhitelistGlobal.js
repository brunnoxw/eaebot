const { Events } = require("discord.js");
const { carregar } = require("../utils/whitelistGlobal");

module.exports = {
	name: Events.ClientReady,
	once: true,
	async execute() {
		if (process.env.ID_SERVIDOR) await carregar(process.env.ID_SERVIDOR).catch(() => {});
	},
};
