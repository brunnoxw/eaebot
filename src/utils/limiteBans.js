const { banconfig, limites, bans } = require("../database/models/banconfig");
const { ehWhitelistGlobalMembro } = require("./whitelistGlobal");

const DIA_MS = 24 * 60 * 60 * 1000;
const num = (v) => {
	const n = Number.parseInt(v, 10);
	return Number.isFinite(n) && n > 0 ? n : 0;
};

async function obterLimites(guildID) {
	return (
		(await limites.findOne({ guildID })) ||
		limites.create({ guildID, ultimo_reset: new Date(), dias_reset: 7, cargos: [] })
	);
}

async function cicloAtual(doc, agora = Date.now()) {
	const dias = Number(doc.dias_reset) || 0;
	const salvo = new Date(doc.ultimo_reset || agora).getTime();
	if (dias <= 0) return { inicio: salvo, fim: null, dias: 0 };
	const periodo = dias * DIA_MS;
	let inicio = salvo;
	const vencidos = agora >= inicio + periodo ? Math.floor((agora - inicio) / periodo) : 0;
	if (vencidos > 0) {
		inicio += vencidos * periodo;
		doc.ultimo_reset = new Date(inicio);
		await limites
			.updateOne(
				{ _id: doc._id, ultimo_reset: new Date(salvo) },
				{
					$set: { ultimo_reset: doc.ultimo_reset },
					$push: {
						historico_resets: {
							$each: [{ tipo: "automatico", data: doc.ultimo_reset, quantidade: vencidos }],
							$slice: -MAX_HISTORICO_RESETS,
						},
					},
				}
			)
			.catch(() => {});
	}
	return { inicio, fim: inicio + periodo, dias };
}

const MAX_HISTORICO_RESETS = 1000;
const registrarReset = (guildID, entrada) =>
	limites.updateOne(
		{ guildID },
		{ $push: { historico_resets: { $each: [{ ...entrada, data: new Date() }], $slice: -MAX_HISTORICO_RESETS } } }
	);

function contarResets(doc, desde = 0) {
	const lista = (doc.historico_resets || []).filter((r) => new Date(r.data).getTime() >= desde);
	const porUsuario = new Map();
	let automaticos = 0;
	let todos = 0;
	let usuarios = 0;
	for (const r of lista) {
		if (r.tipo === "automatico") automaticos += r.quantidade || 1;
		else if (r.tipo === "todos") todos++;
		else if (r.tipo === "usuario" && r.userID) {
			usuarios++;
			porUsuario.set(r.userID, (porUsuario.get(r.userID) || 0) + 1);
		}
	}
	return { automaticos, todos, usuarios, porUsuario, lista };
}

function limiteDoMembro(membro, doc, cfgBan) {
	if (!membro) return { permitido: false };
	if (membro.id === membro.guild.ownerId) {
		return { permitido: true, ilimitado: true, cargoID: null, motivo: "Dono do servidor" };
	}
	if (ehWhitelistGlobalMembro(membro, "limite_bans")) {
		return { permitido: true, ilimitado: true, cargoID: null, motivo: "Whitelist Global" };
	}
	const configs = (doc.cargos || []).filter((c) => c.cargoID && membro.roles.cache.has(c.cargoID));
	if (configs.length === 0) return { permitido: false };
	const melhor = configs.reduce((a, b) => (num(b.maximo) > num(a.maximo) ? b : a));
	if (cfgBan?.config?.limite_infinito) {
		return { permitido: true, ilimitado: true, cargoID: melhor.cargoID, motivo: "Limite infinito ligado" };
	}
	return { permitido: true, ilimitado: false, limite: num(melhor.maximo), cargoID: melhor.cargoID };
}

function inicioDaContagem(doc, userID, ciclo) {
	const reset = (doc.resets || []).find((r) => r.userID === userID);
	return Math.max(ciclo.inicio, reset ? new Date(reset.data).getTime() : 0);
}

const contarBans = (guildID, userID, desde) =>
	bans.countDocuments({ guildID, executorID: userID, data: { $gte: new Date(desde) }, desfeito: { $ne: true } });

async function verificarLimite(membro) {
	const guildID = membro.guild.id;
	const [doc, cfgBan] = await Promise.all([obterLimites(guildID), banconfig.findOne({ guildID }).lean()]);
	const ciclo = await cicloAtual(doc);
	const lim = limiteDoMembro(membro, doc, cfgBan);
	const usados = await contarBans(guildID, membro.id, inicioDaContagem(doc, membro.id, ciclo));
	const base = { usados, renova_em: ciclo.fim, cargoID: lim.cargoID ?? null };
	if (!lim.permitido) return { ...base, pode: false, motivo: "sem_cargo", limite: null, ilimitado: false };
	if (lim.ilimitado) return { ...base, pode: true, motivo: null, limite: null, ilimitado: true };
	const pode = usados < lim.limite;
	return { ...base, pode, motivo: pode ? null : "limite", limite: lim.limite, ilimitado: false };
}

async function resetarUsuario(guildID, userID, por = null) {
	await obterLimites(guildID);
	await limites.updateOne({ guildID }, { $pull: { resets: { userID } } });
	await limites.updateOne({ guildID }, { $push: { resets: { userID, data: new Date(), por } } });
	await registrarReset(guildID, { tipo: "usuario", userID, por });
}

async function resetarTodos(guildID, por = null) {
	await obterLimites(guildID);
	await limites.updateOne({ guildID }, { $set: { ultimo_reset: new Date(), resets: [] } });
	await registrarReset(guildID, { tipo: "todos", por });
}

module.exports = {
	DIA_MS,
	num,
	obterLimites,
	cicloAtual,
	limiteDoMembro,
	inicioDaContagem,
	contarBans,
	contarResets,
	verificarLimite,
	resetarUsuario,
	resetarTodos,
};
