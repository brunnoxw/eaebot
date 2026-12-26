const HistoricoServidor = require("../database/models/historicoservidor");

const INTERVALO_MS = 10 * 60 * 1000;
const PERIODOS = {
	"24h": { duracao: 24 * 60 * 60 * 1000, balde: 60 * 60 * 1000 },
	"7d": { duracao: 7 * 24 * 60 * 60 * 1000, balde: 6 * 60 * 60 * 1000 },
	"30d": { duracao: 30 * 24 * 60 * 60 * 1000, balde: 24 * 60 * 60 * 1000 },
};

let iniciado = false;

function contarEmCall(guild) {
	return guild.voiceStates.cache.filter(
		(v) => v.channelId && !v.member?.user.bot
	).size;
}

async function coletar(client) {
	const guild = client.guilds.cache.get(process.env.ID_SERVIDOR);
	if (!guild) return;
	try {
		const atualizado = await guild.fetch().catch(() => guild);
		await HistoricoServidor.create({
			guildID: guild.id,
			membros: atualizado.memberCount ?? guild.memberCount,
			online: atualizado.approximatePresenceCount ?? null,
			emCall: contarEmCall(guild),
		});
	} catch (error) {
		console.error("[HISTÓRICO] Erro ao salvar amostra do servidor:", error.message);
	}
}

function iniciar(client) {
	if (iniciado || typeof client?.once !== "function") return;
	iniciado = true;
	const comecar = () => {
		coletar(client);
		setInterval(() => coletar(client), INTERVALO_MS).unref?.();
	};
	if (client.isReady?.()) comecar();
	else client.once("clientReady", comecar);
}

async function obterSerie(guildID, periodo) {
	const cfg = PERIODOS[periodo] || PERIODOS["24h"];
	const desde = new Date(Date.now() - cfg.duracao);
	const amostras = await HistoricoServidor.find({ guildID, data: { $gte: desde } })
		.sort({ data: 1 })
		.select("data membros online emCall")
		.lean();

	const baldes = new Map();
	for (const a of amostras) {
		const t = Math.floor(a.data.getTime() / cfg.balde) * cfg.balde;
		const b = baldes.get(t) || { n: 0, membros: 0, online: 0, nOnline: 0, emCall: 0 };
		b.n += 1;
		b.membros += a.membros || 0;
		b.emCall += a.emCall || 0;
		if (typeof a.online === "number") {
			b.online += a.online;
			b.nOnline += 1;
		}
		baldes.set(t, b);
	}

	return [...baldes.entries()].map(([t, b]) => ({
		t,
		membros: Math.round(b.membros / b.n),
		online: b.nOnline ? Math.round(b.online / b.nOnline) : null,
		emCall: Math.round(b.emCall / b.n),
	}));
}

module.exports = { iniciar, obterSerie, PERIODOS };
