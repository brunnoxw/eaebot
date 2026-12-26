const { ChannelType } = require("discord.js");
const client = require("../index");
const cache = require("../utils/cache");

const guildAtual = () => client.guilds.cache.get(process.env.ID_SERVIDOR);

const tratar = (nome, fn) => async (req, res) => {
	try {
		const guild = guildAtual();
		if (!guild) return res.status(404).json({ sucesso: false, erro: "Servidor não encontrado" });
		await fn(req, res, guild);
	} catch (erro) {
		if (!erro.status) console.error(`[${nome}] Erro na rota:`, erro);
		res.status(erro.status || 500).json({ sucesso: false, erro: erro.message || "Erro interno do servidor" });
	}
};

function erro400(mensagem, status = 400) {
	const e = new Error(mensagem);
	e.status = status;
	return e;
}

const cargosDe = (guild) =>
	guild.roles.cache
		.filter((r) => r.id !== guild.id && !r.managed)
		.sort((a, b) => b.position - a.position)
		.map((r) => ({ id: r.id, nome: r.name, cor: r.hexColor, membros: r.members.size, posicao: r.position }));

const canaisDe = (guild, tipos = [ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildCategory]) =>
	guild.channels.cache
		.filter((c) => tipos.includes(c.type))
		.sort((a, b) => a.rawPosition - b.rawPosition)
		.map((c) => ({ id: c.id, nome: c.name, tipo: c.type }));

const idOuVazio = (v, existe) => (typeof v === "string" && /^\d{17,20}$/.test(v) && (!existe || existe(v)) ? v : "");
const inteiro = (v, padrao, min, max) => {
	const n = Number.parseInt(v, 10);
	return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : padrao;
};
const texto = (v, max, padrao = "") => (typeof v === "string" ? v.slice(0, max) : padrao);
const hexCor = (v, padrao = "") => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : padrao);

async function infoPrevia() {
	return {
		cor: (await cache.getEmbedColor()) || "#FFFFFF",
		bot_nome: client.user?.username || "Bot",
		bot_avatar: client.user?.displayAvatarURL({ size: 128, extension: "png" }) || null,
	};
}

module.exports = { client, guildAtual, tratar, erro400, cargosDe, canaisDe, idOuVazio, inteiro, texto, hexCor, infoPrevia };
