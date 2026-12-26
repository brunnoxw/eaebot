const GUARDAR_MS = 2 * 60 * 1000;
const MAX_ENTRADAS = 500;

const entradas = [];
const esperando = new Set();

function limpar() {
	const limite = Date.now() - GUARDAR_MS;
	while (
		entradas.length > 0 &&
		(entradas.length > MAX_ENTRADAS || entradas[0].createdTimestamp < limite)
	) {
		entradas.shift();
	}
}

function registrarEntrada(entry, guild) {
	entry.guildId = guild.id;
	entradas.push(entry);
	limpar();
	for (const espera of esperando) {
		if (espera.combina(entry)) espera.resolver(entry);
	}
}

async function comExecutor(entry, guild) {
	if (entry && !entry.executor && entry.executorId) {
		entry.executor = await guild.client.users.fetch(entry.executorId).catch(() => null);
	}
	return entry;
}

async function buscarEntrada(guild, { tipo, alvoId, filtro, janelaMs = 10000, esperarMs = 3000 }) {
	if (!guild) return null;
	const tipos = Array.isArray(tipo) ? tipo : [tipo];
	const desde = Date.now() - janelaMs;
	const combina = (entry) =>
		entry.guildId === guild.id &&
		tipos.includes(entry.action) &&
		entry.createdTimestamp >= desde &&
		(!alvoId || entry.targetId === alvoId) &&
		(!filtro || filtro(entry));

	limpar();
	for (let i = entradas.length - 1; i >= 0; i--) {
		if (combina(entradas[i])) return comExecutor(entradas[i], guild);
	}
	if (esperarMs <= 0) return null;

	const entry = await new Promise((resolve) => {
		const espera = {
			combina,
			resolver: (e) => {
				clearTimeout(timer);
				esperando.delete(espera);
				resolve(e);
			},
		};
		const timer = setTimeout(() => espera.resolver(null), esperarMs);
		esperando.add(espera);
	});
	return entry ? comExecutor(entry, guild) : null;
}

module.exports = { registrarEntrada, buscarEntrada };
