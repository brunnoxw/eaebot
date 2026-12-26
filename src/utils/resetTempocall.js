const { log } = require("../terminal");
const DIA_MS = 24 * 60 * 60 * 1000;
const DIAS = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function diaLocal(data, fuso) {
	return {
		dia: data.toLocaleDateString("en-CA", { timeZone: fuso }),
		semana: DIAS[data.toLocaleDateString("en-US", { timeZone: fuso, weekday: "short" })],
	};
}

function deveResetar(reset, agora, fuso) {
	if (!reset?.ativo || !reset.ultimo_reset) return false;
	const ultimo = new Date(reset.ultimo_reset);
	if (reset.tipo === "intervalo") {
		const dias = Number(reset.intervalo_dias);
		return dias >= 1 && agora - ultimo >= dias * DIA_MS;
	}
	if (reset.tipo !== "semanal" || reset.dia_semana === null || reset.dia_semana === undefined) return false;
	const hoje = diaLocal(agora, fuso);
	const antes = diaLocal(ultimo, fuso);
	if (hoje.dia === antes.dia) return false;
	const passados = Math.round((Date.parse(hoje.dia) - Date.parse(antes.dia)) / DIA_MS);
	const ateODia = (Number(reset.dia_semana) - antes.semana + 7) % 7 || 7;
	return passados >= ateODia;
}

async function verificarReset(client, fuso, agora = new Date()) {
	const { obterConfig, aoSalvarConfig, zerar } = require("../eventos/eventosTempocall");
	const config = await obterConfig();
	if (!config || !deveResetar(config.reset_automatico, agora, fuso)) return false;
	await zerar();
	await client.database.tempocallconfig.updateOne({ guildID: config.guildID }, { $set: { "reset_automatico.ultimo_reset": agora } });
	await aoSalvarConfig();
	log.info("tempo-call", "Zerei o tempo em call, como programado");
	return true;
}

module.exports = { deveResetar, verificarReset };
