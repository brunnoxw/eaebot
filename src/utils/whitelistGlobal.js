const { whitelistglobal } = require("../database/models/whitelistglobal");

const SISTEMAS = {
	antinuke: { label: "Anti-Nuke", desc: "Pode criar/editar/apagar cargos, canais e figurinhas sem ser punido." },
	recriacao: { label: "Recriação", desc: "O que a pessoa apagar não é recriado." },
	acoes_massa: { label: "Ações em Massa", desc: "Não é punido por bans/kicks/ações em massa." },
	protecao_servidor: {
		label: "Proteção do Servidor",
		desc: "Ignorado pelo anti-spam, anti-menção, anti-bots/contas fakes e anti-webhook.",
	},
	protecao_cargos: { label: "Proteção de Cargos", desc: "Pode dar cargos protegidos." },
	protecao_disconnect: {
		label: "Proteção de Call",
		desc: "Pode desconectar, mutar e mover membros sem receber aviso/punição.",
	},
	moderacao: { label: "Moderação de Chat", desc: "Imune às regras da moderação automática." },
	limite_bans: { label: "Limite de Bans e Kicks", desc: "Pode banir e expulsar sem limite." },
	comandos: {
		label: "Comandos Restritos",
		desc: "Pode usar nuke, limpar, blacklist e blacklist de cargos.",
	},
};
const CHAVES = Object.keys(SISTEMAS);

const TTL_MS = 60 * 1000;
const cache = new Map();

function normalizar(doc) {
	return {
		ativo: doc?.ativo !== false,
		usuarios: [...new Set(doc?.usuarios || [])],
		cargos: [...new Set(doc?.cargos || [])],
		sistemas: Array.isArray(doc?.sistemas) ? doc.sistemas.filter((s) => CHAVES.includes(s)) : null,
	};
}

async function carregar(guildID) {
	const atual = cache.get(guildID);
	if (atual && Date.now() - atual.em < TTL_MS) return atual.cfg;
	try {
		const doc = await whitelistglobal.findOne({ guildID }).lean();
		const cfg = normalizar(doc);
		cache.set(guildID, { cfg, em: Date.now() });
		return cfg;
	} catch (erro) {
		console.error("[WHITELIST GLOBAL] Erro ao carregar:", erro.message);
		return atual?.cfg || normalizar(null);
	}
}

function invalidar(guildID) {
	if (guildID) cache.delete(guildID);
	else cache.clear();
}

const valeNoSistema = (cfg, sistema) =>
	cfg.ativo && (cfg.usuarios.length || cfg.cargos.length) && (!sistema || !cfg.sistemas || cfg.sistemas.includes(sistema));

function confere(cfg, userId, membro, sistema) {
	if (!userId || !valeNoSistema(cfg, sistema)) return false;
	if (cfg.usuarios.includes(userId)) return true;
	return !!membro && cfg.cargos.some((id) => membro.roles?.cache?.has(id));
}

async function ehWhitelistGlobal(guild, userId, sistema) {
	if (!guild || !userId) return false;
	const cfg = await carregar(guild.id);
	if (!valeNoSistema(cfg, sistema)) return false;
	if (cfg.usuarios.includes(userId)) return true;
	if (!cfg.cargos.length) return false;
	const membro = guild.members.cache.get(userId) || (await guild.members.fetch(userId).catch(() => null));
	return confere(cfg, userId, membro, sistema);
}

function ehWhitelistGlobalMembro(membro, sistema) {
	if (!membro?.guild) return false;
	const atual = cache.get(membro.guild.id);
	if (!atual || Date.now() - atual.em >= TTL_MS) carregar(membro.guild.id).catch(() => {});
	return !!atual && confere(atual.cfg, membro.id, membro, sistema);
}

module.exports = {
	SISTEMAS,
	CHAVES,
	carregar,
	invalidar,
	normalizar,
	ehWhitelistGlobal,
	ehWhitelistGlobalMembro,
};
