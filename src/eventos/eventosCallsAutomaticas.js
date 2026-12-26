const { Events, ChannelType } = require("discord.js");
const { callsautomaticasconfig, NOMES_PADRAO } = require("../database/models/callsautomaticasconfig");
const { marcarAcaoBot } = require("../utils/antinuke");

const DEBOUNCE_MS = 2000;
const SINCRONIZAR_MS = 5 * 60 * 1000;
const TTL_CONFIG_MS = 60 * 1000;
const ESPERA_RENOMEAR_MS = 8000;
const MAX_CANAIS_CATEGORIA = 50;
const MARCA_MS = 15 * 1000;

const timers = new Map();
const filas = new Map();
let cacheConfig = null;

function emFila(chave, fn) {
	const anterior = filas.get(chave) || Promise.resolve();
	const proxima = anterior.catch(() => {}).then(fn);
	filas.set(chave, proxima);
	proxima
		.catch((erro) => console.error(`[CALLS-AUTO] Erro na fila ${chave}:`, erro))
		.finally(() => {
			if (filas.get(chave) === proxima) filas.delete(chave);
		});
	return proxima;
}

async function obterConfig(guildID) {
	if (cacheConfig && cacheConfig.expira > Date.now() && cacheConfig.config?.guildID === guildID) {
		return cacheConfig.config;
	}
	const config = await callsautomaticasconfig.findOne({ guildID }).lean();
	cacheConfig = { config, expira: Date.now() + TTL_CONFIG_MS };
	return config;
}

function invalidarConfig() {
	cacheConfig = null;
}

const humanos = (canal) => canal.members.filter((m) => !m.user.bot).size;

function callsDaCategoria(guild, categoriaId) {
	return [
		...guild.channels.cache
			.filter((c) => c.parentId === categoriaId && c.type === ChannelType.GuildVoice)
			.values(),
	].sort((a, b) => a.rawPosition - b.rawPosition);
}

const normalizar = (nome) =>
	String(nome || "")
		.toLowerCase()
		.replace(/^[^\p{L}\p{N}]+/u, "")
		.replace(/\s+/g, " ")
		.trim();

function escolherNome(guild, cfg) {
	const usados = new Set(
		guild.channels.cache
			.filter((c) => c.type === ChannelType.GuildVoice || c.type === ChannelType.GuildStageVoice)
			.map((c) => normalizar(c.name))
	);
	const lista = cfg.nomes?.length ? cfg.nomes : NOMES_PADRAO;
	const livres = lista.filter((n) => n && !usados.has(normalizar(n)));
	let base = livres[Math.floor(Math.random() * livres.length)];
	if (!base) {
		let n = 1;
		while (usados.has(`call ${n}`)) n++;
		base = `call ${n}`;
	}
	return `${cfg.prefixo ?? ""}${base}`.slice(0, 100);
}

function categoriaAtiva(cfg, categoriaId) {
	if (!cfg?.ativo || !categoriaId) return null;
	return (cfg.categorias || []).find((c) => c.categoriaID === categoriaId && c.ativo !== false) || null;
}

async function reconciliar(guild, cfg, catCfg) {
	const categoria = guild.channels.cache.get(catCfg.categoriaID);
	if (!categoria || categoria.type !== ChannelType.GuildCategory) return;

	const minimo = Math.max(0, catCfg.minimo ?? 5);
	const alvoVazias = Math.max(1, catCfg.vazias ?? 3);
	const maximo = Math.max(minimo, catCfg.maximo ?? 25);
	const calls = callsDaCategoria(guild, categoria.id);
	const vazias = calls.filter((c) => humanos(c) === 0);

	const espacoCategoria =
		MAX_CANAIS_CATEGORIA - guild.channels.cache.filter((c) => c.parentId === categoria.id).size;
	let criar = Math.max(0, alvoVazias - vazias.length, minimo - calls.length);
	criar = Math.min(criar, Math.max(0, maximo - calls.length), Math.max(0, espacoCategoria));
	const overwrites = categoria.permissionOverwrites.cache.map((o) => ({
		id: o.id,
		type: o.type,
		allow: o.allow.bitfield,
		deny: o.deny.bitfield,
	}));
	for (let i = 0; i < criar; i++) {
		await guild.channels
			.create({
				name: escolherNome(guild, cfg),
				type: ChannelType.GuildVoice,
				parent: categoria.id,
				userLimit: Math.min(99, Math.max(0, catCfg.limite ?? 0)),
				permissionOverwrites: overwrites,
				reason: "[CALLS AUTOMÁTICAS] Mantendo calls vazias disponíveis",
			})
			.catch((erro) => console.error("[CALLS-AUTO] Erro ao criar call:", erro.message));
	}

	if (criar === 0) {
		let sobra = Math.min(vazias.length - alvoVazias, calls.length - minimo);
		sobra = Math.max(sobra, Math.min(vazias.length, calls.length - maximo));
		const candidatas = [...vazias].reverse();
		for (const canal of candidatas) {
			if (sobra <= 0) break;
			const atual = guild.channels.cache.get(canal.id);
			if (!atual || humanos(atual) > 0) continue;
			marcarAcaoBot(atual.id, MARCA_MS);
			const ok = await atual
				.delete("[CALLS AUTOMÁTICAS] Call vazia sobrando")
				.then(() => true)
				.catch((erro) => {
					console.error("[CALLS-AUTO] Erro ao apagar call:", erro.message);
					return false;
				});
			if (ok) sobra--;
		}
	}

	if (cfg.sincronizar_permissoes !== false) {
		for (const canal of callsDaCategoria(guild, categoria.id)) {
			if (canal.permissionsLocked !== false) continue;
			marcarAcaoBot(canal.id, MARCA_MS);
			await canal
				.lockPermissions()
				.catch((erro) => console.error("[CALLS-AUTO] Erro ao sincronizar permissões:", erro.message));
		}
	}

	await ordenarVaziasNoFim(guild, categoria.id);
}

async function ordenarVaziasNoFim(guild, categoriaId) {
	const calls = callsDaCategoria(guild, categoriaId);
	if (calls.length < 2) return;
	const desejada = [...calls.filter((c) => humanos(c) > 0), ...calls.filter((c) => humanos(c) === 0)];
	if (desejada.every((c, i) => c.id === calls[i].id)) return;
	const base = Math.min(...calls.map((c) => c.rawPosition));
	await guild.channels
		.setPositions(desejada.map((c, i) => ({ channel: c.id, position: base + i })))
		.catch((erro) => console.error("[CALLS-AUTO] Erro ao reordenar calls:", erro.message));
}

function agendar(guild, categoriaId, atraso = DEBOUNCE_MS) {
	if (!categoriaId) return;
	clearTimeout(timers.get(categoriaId));
	timers.set(
		categoriaId,
		setTimeout(() => {
			timers.delete(categoriaId);
			emFila(categoriaId, async () => {
				const cfg = await obterConfig(guild.id);
				const catCfg = categoriaAtiva(cfg, categoriaId);
				if (catCfg) await reconciliar(guild, cfg, catCfg);
			});
		}, atraso)
	);
}

async function reconciliarTudo(guild, atraso = 0) {
	const cfg = await obterConfig(guild.id);
	if (!cfg?.ativo) return;
	for (const cat of cfg.categorias || []) {
		if (cat.ativo !== false) agendar(guild, cat.categoriaID, atraso);
	}
}

function infoCall(canal) {
	const ocupantes = canal.members
		.filter((m) => !m.user.bot)
		.map((m) => ({ id: m.id, nome: m.displayName, avatar: m.displayAvatarURL({ size: 64 }) }));
	return {
		id: canal.id,
		nome: canal.name,
		membros: ocupantes.length,
		limite: canal.userLimit || 0,
		sincronizada: canal.permissionsLocked !== false,
		ocupantes,
	};
}

function listarCalls(guild, cfg) {
	return (cfg?.categorias || []).map((cat) => {
		const categoria = guild.channels.cache.get(cat.categoriaID);
		const calls = categoria ? callsDaCategoria(guild, categoria.id).map(infoCall) : [];
		return {
			categoriaID: cat.categoriaID,
			nome: categoria?.name || null,
			existe: !!categoria,
			calls,
			vazias: calls.filter((c) => c.membros === 0).length,
			ocupadas: calls.filter((c) => c.membros > 0).length,
			pessoas: calls.reduce((t, c) => t + c.membros, 0),
		};
	});
}

async function callGerenciada(guild, canalId) {
	const cfg = await obterConfig(guild.id);
	const canal = guild.channels.cache.get(canalId);
	if (!canal || canal.type !== ChannelType.GuildVoice) return { erro: "Call não encontrada." };
	if (!(cfg?.categorias || []).some((c) => c.categoriaID === canal.parentId)) {
		return { erro: "Essa call não está numa categoria das Calls Automáticas." };
	}
	return { canal };
}

async function renomearCall(guild, canalId, nome) {
	const { canal, erro } = await callGerenciada(guild, canalId);
	if (erro) return { ok: false, erro };
	const limpo = String(nome || "").replace(/\s+/g, " ").trim().slice(0, 100);
	if (!limpo) return { ok: false, erro: "Digite um nome." };
	if (limpo === canal.name) return { ok: true, pendente: false };
	marcarAcaoBot(canal.id, 11 * 60 * 1000);
	const renomear = canal.setName(limpo, "[CALLS AUTOMÁTICAS] Renomeada pelo painel");
	const resultado = await Promise.race([
		renomear.then(() => "ok"),
		new Promise((r) => setTimeout(() => r("pendente"), ESPERA_RENOMEAR_MS)),
	]).catch((e) => ({ erro: e.message }));
	if (resultado?.erro) return { ok: false, erro: resultado.erro };
	renomear.catch(() => {});
	return { ok: true, pendente: resultado === "pendente" };
}

async function excluirCall(guild, canalId) {
	const { canal, erro } = await callGerenciada(guild, canalId);
	if (erro) return { ok: false, erro };
	const categoriaId = canal.parentId;
	marcarAcaoBot(canal.id, MARCA_MS);
	await canal.delete("[CALLS AUTOMÁTICAS] Excluída pelo painel");
	agendar(guild, categoriaId);
	return { ok: true };
}

let iniciado = false;

module.exports = {
	name: Events.ClientReady,
	once: true,
	invalidarConfig,
	reconciliarTudo,
	listarCalls,
	renomearCall,
	excluirCall,
	async categoriaAutomatica(guildID, categoriaId) {
		return !!categoriaAtiva(await obterConfig(guildID), categoriaId);
	},
	async execute(client) {
		if (iniciado) return;
		iniciado = true;
		const guild = client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!guild) return;

		const doServidor = (g) => g?.id === guild.id;
		const tocar = async (categoriaId) => {
			const cfg = await obterConfig(guild.id);
			if (categoriaAtiva(cfg, categoriaId)) agendar(guild, categoriaId);
		};

		client.on(Events.VoiceStateUpdate, (oldState, newState) => {
			if (!doServidor(newState.guild) || oldState.channelId === newState.channelId) return;
			const ids = new Set([oldState.channel?.parentId, newState.channel?.parentId].filter(Boolean));
			for (const id of ids) tocar(id).catch(() => {});
		});
		client.on(Events.ChannelCreate, (canal) => {
			if (doServidor(canal.guild) && canal.parentId) tocar(canal.parentId).catch(() => {});
		});
		client.on(Events.ChannelDelete, (canal) => {
			if (doServidor(canal.guild) && canal.parentId) tocar(canal.parentId).catch(() => {});
		});
		client.on(Events.ChannelUpdate, (antes, canal) => {
			if (!doServidor(canal.guild)) return;
			if (canal.type === ChannelType.GuildCategory) tocar(canal.id).catch(() => {});
			else if (canal.type === ChannelType.GuildVoice && antes.parentId !== canal.parentId) {
				for (const id of [antes.parentId, canal.parentId].filter(Boolean)) tocar(id).catch(() => {});
			}
		});

		setTimeout(() => reconciliarTudo(guild).catch(() => {}), 10 * 1000);
		setInterval(() => reconciliarTudo(guild).catch(() => {}), SINCRONIZAR_MS);
	},
};
