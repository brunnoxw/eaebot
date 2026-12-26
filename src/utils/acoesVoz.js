const { AuditLogEvent, PermissionFlagsBits } = require("discord.js");
const { buscarEntrada } = require("./auditoria");
const { registrarVoz } = require("./historicoAuditoria");

const ESPERA_MS = 1200;
const ENTRADA_NOVA_MS = 6000;
const CREDITO_MS = 3000;
const GUARDAR_MS = 60 * 60 * 1000;
const MAX_USADAS = 1000;

const CAMPOS = {
	mute: "serverMute",
	deaf: "serverDeaf",
};

function mudancaSilencio(oldState, newState, campo) {
	if (!oldState.channelId || !newState.channelId) return null;
	const antes = oldState[CAMPOS[campo]];
	const depois = newState[CAMPOS[campo]];
	if (typeof antes !== "boolean" || typeof depois !== "boolean" || antes === depois) return null;
	return depois;
}

async function usuarioExecutor(guild, entry) {
	if (entry.executor) return entry.executor;
	if (!entry.executorId) return null;
	return (await guild.client.users.fetch(entry.executorId).catch(() => null)) || { id: entry.executorId };
}

const usadas = new Set();
const consultasSilencio = new WeakMap();

async function consultarSilencio(guild, alvoId, campo, valor) {
	if (!guild.members.me?.permissions.has(PermissionFlagsBits.ViewAuditLog)) return null;
	const filtro = (entry) =>
		!usadas.has(`${entry.id}:${campo}`) &&
		(entry.changes || []).some((c) => c.key === campo && c.new === valor);
	for (let i = 0; i < 2; i++) {
		const entry = await buscarEntrada(guild, { tipo: AuditLogEvent.MemberUpdate, alvoId, filtro });
		if (!entry) return null;
		const chave = `${entry.id}:${campo}`;
		if (usadas.has(chave)) continue;
		usadas.add(chave);
		if (usadas.size > MAX_USADAS) usadas.delete(usadas.values().next().value);
		return usuarioExecutor(guild, entry);
	}
	return null;
}

function detectarSilencio(oldState, campo, valor) {
	let consultas = consultasSilencio.get(oldState);
	if (!consultas) consultasSilencio.set(oldState, (consultas = {}));
	consultas[campo] ??= consultarSilencio(oldState.guild, oldState.id, campo, valor).catch((erro) => {
		console.error("[VOZ] Erro ao procurar quem silenciou:", erro.message);
		return null;
	});
	return consultas[campo];
}

const contadores = new Map();
const consultasMovimento = new WeakMap();
const pendentes = new Map();
let fila = Promise.resolve();

async function lerMovimentos(guild, desde) {
	const logs = await guild.fetchAuditLogs({ limit: 25, type: AuditLogEvent.MemberMove });
	const agora = Date.now();
	for (const [chave, dados] of contadores) {
		if (agora - dados.visto > GUARDAR_MS) contadores.delete(chave);
	}
	const entradas = [];
	for (const entry of logs.entries.values()) {
		const chave = `${guild.id}_${entry.id}`;
		const count = Number(entry.extra?.count) || 1;
		const salvo = contadores.get(chave);
		let novos = 0;
		if (salvo) novos = Math.max(0, count - salvo.count);
		else if (desde !== null && desde - entry.createdTimestamp < ENTRADA_NOVA_MS) novos = count;
		const creditos = (salvo?.creditos || []).filter((t) => agora - t < CREDITO_MS);
		for (let i = 0; i < Math.min(novos, 99); i++) creditos.push(agora);
		const dados = { count, creditos, visto: agora };
		contadores.set(chave, dados);
		entradas.push({ entry, dados });
	}
	return entradas;
}

async function prepararMovimentos(guild) {
	if (!guild?.members.me?.permissions.has(PermissionFlagsBits.ViewAuditLog)) return;
	const vez = fila.then(() => lerMovimentos(guild, null));
	fila = vez.catch(() => {});
	await vez.catch((erro) => console.error("[VOZ] Erro ao ler movimentações:", erro.message));
}

async function resolverLote(guild, lote) {
	try {
		if (!guild.members.me?.permissions.has(PermissionFlagsBits.ViewAuditLog)) {
			for (const troca of lote) troca.resolver(null);
			return;
		}
		const entradas = await lerMovimentos(guild, lote[0].quando);
		for (const troca of lote) {
			const achou = entradas.find(
				({ entry, dados }) =>
					dados.creditos.length > 0 &&
					entry.extra?.channel?.id === troca.destino &&
					entry.executorId !== troca.alvoId
			);
			if (!achou) {
				troca.resolver(null);
				continue;
			}
			achou.dados.creditos.shift();
			troca.resolver(await usuarioExecutor(guild, achou.entry));
		}
	} catch (erro) {
		console.error("[VOZ] Erro ao procurar quem moveu:", erro.message);
		for (const troca of lote) troca.resolver(null);
	}
}

function detectarMovimento(oldState, destino) {
	if (consultasMovimento.has(oldState)) return consultasMovimento.get(oldState);
	const { guild } = oldState;
	const promessa = new Promise((resolver) => {
		let lote = pendentes.get(guild.id);
		if (!lote) {
			lote = [];
			pendentes.set(guild.id, lote);
			setTimeout(() => {
				pendentes.delete(guild.id);
				fila = fila.then(() => resolverLote(guild, lote));
			}, ESPERA_MS);
		}
		lote.push({ alvoId: oldState.id, destino, quando: Date.now(), resolver });
	});
	consultasMovimento.set(oldState, promessa);
	promessa.then((executor) => executor && registrarVoz(guild, { alvoID: oldState.id, executorID: executor.id, de: oldState.channelId, para: destino }));
	return promessa;
}

module.exports = { mudancaSilencio, detectarSilencio, detectarMovimento, prepararMovimentos };
