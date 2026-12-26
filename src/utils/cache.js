const { Collection } = require("discord.js");

const serverConfigCache = new Map();
const SERVER_CACHE_TTL = 5 * 60 * 1000;

const inviteCache = new Map();
const INVITE_CACHE_TTL = 5 * 60 * 1000;

const emojiCache = new Map();
let emojiCacheReady = false;
let botClient = null;

let embedColorCache = null;
let embedColorTimestamp = 0;
const EMBED_COLOR_TTL = 60 * 1000;

let botConfigCache = null;
let botConfigTimestamp = 0;
const BOT_CONFIG_TTL = 60 * 1000;

async function getServerConfig(client, guildID) {
	const cached = serverConfigCache.get(guildID);
	const now = Date.now();

	if (cached && now - cached.timestamp < SERVER_CACHE_TTL) {
		if (global.modo_verbose) {
			console.log(
				global.verbose(
					"CACHE",
					`Config do servidor ${guildID} retornada do cache`
				)
			);
		}
		return cached.data;
	}

	try {
		const servidor = await client.database.servidor.findOne({ guildID });

		serverConfigCache.set(guildID, {
			data: servidor,
			timestamp: now,
		});

		if (global.modo_verbose) {
			console.log(
				global.verbose(
					"CACHE",
					`Config do servidor ${guildID} armazenada no cache`
				)
			);
		}

		return servidor;
	} catch (error) {
		console.error(
			`[CACHE] Erro ao buscar config do servidor ${guildID}:`,
			error
		);
		return null;
	}
}

function invalidateServerConfig(guildID) {
	serverConfigCache.delete(guildID);
	if (global.modo_verbose) {
		console.log(
			global.verbose("CACHE", `Cache do servidor ${guildID} invalidado`)
		);
	}
}

async function getGuildInvites(guild) {
	const cached = inviteCache.get(guild.id);
	const now = Date.now();

	if (cached && now - cached.timestamp < INVITE_CACHE_TTL) {
		if (global.modo_verbose) {
			console.log(
				global.verbose(
					"CACHE",
					`Invites do servidor ${guild.id} retornados do cache`
				)
			);
		}
		return cached.data;
	}

	try {
		const invites = await guild.invites.fetch();

		inviteCache.set(guild.id, {
			data: invites,
			timestamp: now,
		});

		if (global.modo_verbose) {
			console.log(
				global.verbose(
					"CACHE",
					`${invites.size} invites do servidor ${guild.id} armazenados no cache`
				)
			);
		}

		return invites;
	} catch (error) {
		console.error(
			`[CACHE] Erro ao buscar invites do servidor ${guild.id}:`,
			error
		);
		return new Collection();
	}
}

function invalidateGuildInvites(guildID) {
	inviteCache.delete(guildID);
	if (global.modo_verbose) {
		console.log(
			global.verbose(
				"CACHE",
				`Cache de invites do servidor ${guildID} invalidado`
			)
		);
	}
}

function cleanExpiredCaches() {
	const now = Date.now();
	let cleaned = 0;

	for (const [key, value] of serverConfigCache.entries()) {
		if (now - value.timestamp > SERVER_CACHE_TTL) {
			serverConfigCache.delete(key);
			cleaned++;
		}
	}

	for (const [key, value] of inviteCache.entries()) {
		if (now - value.timestamp > INVITE_CACHE_TTL) {
			inviteCache.delete(key);
			cleaned++;
		}
	}

	if (cleaned > 0 && global.modo_verbose) {
		console.log(
			global.verbose("CACHE", `${cleaned} caches expirados foram limpos`)
		);
	}
}

setInterval(cleanExpiredCaches, 2 * 60 * 1000).unref?.();

function setClient(client) {
	botClient = client;

	if (client.isReady()) {
		buildEmojiCache();
	} else {
		client.once("ready", () => {
			buildEmojiCache();
		});
	}

	console.log("[CACHE] Cliente configurado para cache de emojis");
}

function buildEmojiCache() {
	if (!botClient?.application?.emojis?.cache) {
		console.warn(
			"[CACHE] Não foi possível construir cache de emojis - client não disponível"
		);
		return;
	}

	emojiCache.clear();

	for (const emoji of botClient.application.emojis.cache.values()) {
		const formato = emoji.animated
			? `<a:${emoji.name}:${emoji.id}>`
			: `<:${emoji.name}:${emoji.id}>`;
		emojiCache.set(emoji.name, formato);
	}

	emojiCacheReady = true;

	console.log(
		`[CACHE] ✅ Cache de ${emojiCache.size} emojis construído com sucesso`
	);
}

const EMOJIS_PADRAO = {
	erro: "❌",
	certo: "✅",
	sucesso: "✅",
	alerta: "⚠️",
	info: "ℹ️",
	carregando: "⏳",
	channel: "📢",
	setacurtad: "➡️",
	setacurtae: "⬅️",
	family: "👨‍👩‍👧‍👦",
	texto: "📝",
	voice: "🎤",
	voz: "🔊",
	users: "👥",
	trofeu: "🏆",
	star: "⭐",
	relogio: "⏰",
	position: "📊",
	online: "🟢",
	offline: "⚫",
	rank_1: "🥇",
	rank_2: "🥈",
	rank_3: "🥉",
	users_ok: "👥✅",
	config: "⚙️",
	ban: "🔨",
	unlock: "🔓",
	lock: "🔒",
	protecao: "🛡️",
	transfer: "🔄",
	add: "➕",
	rem: "➖",
	edit: "✏️",
	trash: "🗑️",
	link: "🔗",
	warn: "⚠️",
	call: "📞",
	msg: "💬",
	comment: "💭",
	cor: "🎨",
	data: "📅",
	motivo: "📝",
	staff: "👮",
	verificado: "✅",
	block: "🚫",
	pin: "📌",
	enviar: "📤",
	view: "👁️",
	curtir: "👍",
	heart: "❤️",
	gallery: "🖼️",
	home: "🏠",
	follower: "👥",
	following: "➡️👤",
	flag: "🚩",
	threedots: "⋯",
	toggle_on: "🟢",
	toggle_off: "⚪",
	infinito: "∞",
	coroa: "👑",
	anelbranco: "⚪",
	anelamarelo: "🟡",
	instagram: "📷",
	tiktok: "🎵",
	ticket: "🎫",
	msg_anonima: "🕵️",
};

const emojiParaApi = (e) => ({
	name: e.name,
	id: e.id,
	animated: !!e.animated,
	formato: e.animated ? `<a:${e.name}:${e.id}>` : `<:${e.name}:${e.id}>`,
	url: `https://cdn.discordapp.com/emojis/${e.id}.${e.animated ? "gif" : "png"}`,
});

function listEmojis() {
	const cache = botClient?.application?.emojis?.cache;
	if (!cache) return [];
	return [...cache.values()]
		.map(emojiParaApi)
		.sort((a, b) => a.name.localeCompare(b.name));
}

function getEmoji(nome) {


	if (emojiCacheReady && emojiCache.has(nome)) {
		return emojiCache.get(nome);
	}

	return EMOJIS_PADRAO[nome] || "❓";
}

async function updateEmojiCache() {
	if (!botClient) {
		console.warn(
			"[CACHE] Cliente não configurado, não é possível atualizar cache de emojis"
		);
		return;
	}

	try {
		if (botClient.application) {
			await botClient.application.emojis.fetch();
		}

		buildEmojiCache();
		console.log("[CACHE] Cache de emojis atualizado manualmente");
	} catch (error) {
		console.error("[CACHE] Erro ao atualizar cache de emojis:", error);
	}
}

async function getEmbedColor() {
	const now = Date.now();

	if (embedColorCache && now - embedColorTimestamp < EMBED_COLOR_TTL) {
		return embedColorCache;
	}

	try {
		if (!botClient?.database?.bot) {
			embedColorCache = "#FFFFFF";
			embedColorTimestamp = now;
			return embedColorCache;
		}

		let configBot =
			(await botClient.database.bot.findOne({
				botId: process.env.ID_BOT || undefined,
			})) || (await botClient.database.bot.findOne({}));

		embedColorCache = configBot?.cor_embed || "#FFFFFF";
		embedColorTimestamp = now;

		botConfigCache = configBot;
		botConfigTimestamp = now;

		if (global.modo_verbose) {
			console.log(
				global.verbose("CACHE", `Cor da embed atualizada: ${embedColorCache}`)
			);
		}

		return embedColorCache;
	} catch (error) {
		console.error("[CACHE] Erro ao buscar cor da embed:", error);
		embedColorCache = "#FFFFFF";
		embedColorTimestamp = now;
		return embedColorCache;
	}
}

function invalidateEmbedColor() {
	embedColorTimestamp = 0;
	if (global.modo_verbose) {
		console.log(global.verbose("CACHE", "Cache de cor da embed invalidado"));
	}
}

function setEmbedColor(color) {
	embedColorCache = color;
	embedColorTimestamp = Date.now();
	if (global.modo_verbose) {
		console.log(
			global.verbose("CACHE", `Cor da embed definida manualmente: ${color}`)
		);
	}
}

async function getBotConfig() {
	const now = Date.now();

	if (botConfigCache && now - botConfigTimestamp < BOT_CONFIG_TTL) {
		return botConfigCache;
	}

	try {
		if (!botClient?.database?.bot) {
			return null;
		}

		botConfigCache =
			(await botClient.database.bot.findOne({
				botId: process.env.ID_BOT || undefined,
			})) || (await botClient.database.bot.findOne({}));

		botConfigTimestamp = now;

		if (botConfigCache?.cor_embed) {
			embedColorCache = botConfigCache.cor_embed;
			embedColorTimestamp = now;
		}

		if (global.modo_verbose) {
			console.log(global.verbose("CACHE", "Configuração do bot atualizada"));
		}

		return botConfigCache;
	} catch (error) {
		console.error("[CACHE] Erro ao buscar configuração do bot:", error);
		return null;
	}
}

function invalidateBotConfig() {
	botConfigTimestamp = 0;
	embedColorTimestamp = 0;
	if (global.modo_verbose) {
		console.log(
			global.verbose("CACHE", "Cache de configuração do bot invalidado")
		);
	}
}

function getCacheStats() {
	return {
		emojis: {
			count: emojiCache.size,
			ready: emojiCacheReady,
		},
		embedColor: {
			value: embedColorCache,
			age: Date.now() - embedColorTimestamp,
			ttl: EMBED_COLOR_TTL,
			valid: Date.now() - embedColorTimestamp < EMBED_COLOR_TTL,
		},
		botConfig: {
			cached: !!botConfigCache,
			age: Date.now() - botConfigTimestamp,
			ttl: BOT_CONFIG_TTL,
			valid: Date.now() - botConfigTimestamp < BOT_CONFIG_TTL,
		},
		serverConfigs: {
			count: serverConfigCache.size,
		},
		invites: {
			count: inviteCache.size,
		},
	};
}

module.exports = {
	getServerConfig,
	invalidateServerConfig,
	getGuildInvites,
	invalidateGuildInvites,
	cleanExpiredCaches,

	setClient,
	buildEmojiCache,
	getEmoji,
	listEmojis,
	emojiParaApi,
	EMOJIS_PADRAO,
	updateEmojiCache,

	getEmbedColor,
	invalidateEmbedColor,
	setEmbedColor,

	getBotConfig,
	invalidateBotConfig,

	getCacheStats,
};
