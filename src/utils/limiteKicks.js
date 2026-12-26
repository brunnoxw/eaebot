const { kickconfig, kicks } = require("../database/models/kickconfig");
const { DIA_MS, limiteDoMembro } = require("./limiteBans");

const obterConfig = (guildID) => kickconfig.findOneAndUpdate({ guildID }, { $setOnInsert: { guildID } }, { new: true, upsert: true, setDefaultsOnInsert: true }).lean();

function cicloDoKick(config, agora = Date.now()) {
	const dias = Number(config.dias_reset) || 0;
	const base = new Date(config.ultimo_reset || agora).getTime();
	if (dias <= 0) return { inicio: base, fim: null, dias: 0 };
	const periodo = dias * DIA_MS;
	const inicio = base + Math.max(0, Math.floor((agora - base) / periodo)) * periodo;
	return { inicio, fim: inicio + periodo, dias };
}

const contarKicks = (guildID, executorID, desde) => kicks.countDocuments({ guildID, executorID, data: { $gte: new Date(desde) } });

async function verificarLimiteKick(membro, config) {
	const ciclo = cicloDoKick(config);
	const lim = limiteDoMembro(membro, config, { config });
	const usados = await contarKicks(membro.guild.id, membro.id, ciclo.inicio);
	const base = { usados, renova_em: ciclo.fim };
	if (!lim.permitido) return { ...base, pode: false, motivo: "sem_cargo", limite: null };
	if (lim.ilimitado) return { ...base, pode: true, motivo: null, limite: null };
	const pode = usados < lim.limite;
	return { ...base, pode, motivo: pode ? null : "limite", limite: lim.limite };
}

module.exports = { obterConfig, cicloDoKick, contarKicks, verificarLimiteKick };
