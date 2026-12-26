const { antinukeconfig } = require("../database/models/antinukeconfig");

const TTL = 60 * 1000;
const cache = new Map();
const marcas = new Map();

async function obterConfigAntiNuke(guildID) {
	const atual = cache.get(guildID);
	if (atual && atual.expira > Date.now()) return atual.config;
	const config = await antinukeconfig.findOne({ guildID }).lean();
	cache.set(guildID, { config, expira: Date.now() + TTL });
	return config;
}

function invalidarConfigAntiNuke(guildID) {
	if (guildID) cache.delete(guildID);
	else cache.clear();
}

function marcarAcaoBot(id, ms = 30 * 1000) {
	if (id) marcas.set(id, Date.now() + ms);
}

function consumirMarcaBot(id) {
	const expira = marcas.get(id);
	if (!expira) return false;
	marcas.delete(id);
	return expira > Date.now();
}

setInterval(() => {
	const agora = Date.now();
	for (const [id, expira] of marcas) if (expira <= agora) marcas.delete(id);
}, 60 * 1000).unref?.();

module.exports = {
	obterConfigAntiNuke,
	invalidarConfigAntiNuke,
	marcarAcaoBot,
	consumirMarcaBot,
};
