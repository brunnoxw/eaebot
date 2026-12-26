const { AuditLogEvent, PermissionFlagsBits } = require("discord.js");
const { registrarVoz } = require("./historicoAuditoria");

const ESPERA_MS = 1000;
const ENTRADA_NOVA_MS = 5000;
const GUARDAR_MS = 10 * 60 * 1000;

const contadores = new Map();
const consultas = new Map();
let fila = Promise.resolve();

function limpar() {
	const limite = Date.now() - GUARDAR_MS;
	for (const [chave, dados] of contadores) if (dados.visto < limite) contadores.delete(chave);
}
setInterval(limpar, 5 * 60 * 1000).unref?.();

async function consultar(guild) {
	if (!guild.members.me?.permissions.has(PermissionFlagsBits.ViewAuditLog)) return null;
	const logs = await guild.fetchAuditLogs({ limit: 5, type: AuditLogEvent.MemberDisconnect });
	const agora = Date.now();
	let escolhida = null;
	for (const entry of logs.entries.values()) {
		const chave = `${guild.id}_${entry.id}`;
		const atual = entry.extra?.count || 1;
		const salvo = contadores.get(chave);
		const dados = salvo
			? { count: atual, creditos: salvo.creditos + Math.max(0, atual - salvo.count), visto: agora }
			: { count: atual, creditos: agora - entry.createdTimestamp < ENTRADA_NOVA_MS ? atual : 0, visto: agora };
		contadores.set(chave, dados);
		if (!escolhida && dados.creditos > 0) escolhida = { entry, dados };
	}
	if (!escolhida) return null;
	escolhida.dados.creditos--;
	const { entry } = escolhida;
	if (!entry.executor && entry.executorId) {
		entry.executor = await guild.client.users.fetch(entry.executorId).catch(() => null);
	}
	return entry.executor || (entry.executorId ? { id: entry.executorId } : null);
}

function detectarDesconexao(oldState) {
	const guild = oldState.guild;
	const chave = `${guild.id}:${oldState.id}:${oldState.channelId}`;
	if (consultas.has(chave)) return consultas.get(chave);
	const promessa = new Promise((r) => setTimeout(r, ESPERA_MS))
		.then(() => {
			const vez = fila.then(() => consultar(guild));
			fila = vez.catch(() => {});
			return vez;
		})
		.then((executor) => (executor && executor.id !== oldState.id ? executor : null))
		.catch((erro) => {
			console.error("[DESCONEXÃO] Erro ao consultar o registro de auditoria:", erro.message);
			return null;
		});
	consultas.set(chave, promessa);
	promessa.then((executor) => executor && registrarVoz(guild, { alvoID: oldState.id, executorID: executor.id, de: oldState.channelId }));
	setTimeout(() => consultas.delete(chave), 5 * 1000).unref?.();
	return promessa;
}

module.exports = { detectarDesconexao };
