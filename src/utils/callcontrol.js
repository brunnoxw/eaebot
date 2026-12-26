const { callcontrolconfig } = require("../database/models/callcontrolconfig");

const TTL = 60 * 1000;
const cache = new Map();

async function obterConfigCallControl(guildID) {
	const atual = cache.get(guildID);
	if (atual && atual.expira > Date.now()) return atual.config;
	const config = await callcontrolconfig.findOne({ guildID }).lean();
	cache.set(guildID, { config, expira: Date.now() + TTL });
	return config;
}

function invalidarConfigCallControl(guildID) {
	if (guildID) cache.delete(guildID);
	else cache.clear();
}

module.exports = { obterConfigCallControl, invalidarConfigCallControl };
