const MINUTO = 60 * 1000;
const HORA = 60 * MINUTO;
const DIA = 24 * HORA;
const LIMITE_DISCORD = 28 * DIA;
const MEMBRO_SAIU = new Set([10007, 10013]);

const TEMPOS = {
	"5min": { nome: "5 minutos", ms: 5 * MINUTO },
	"30min": { nome: "30 minutos", ms: 30 * MINUTO },
	"1h": { nome: "1 hora", ms: HORA },
	"1d": { nome: "1 dia", ms: DIA },
	"1w": { nome: "1 semana", ms: 7 * DIA },
	"28d": { nome: "28 dias (máximo do Discord)", ms: LIMITE_DISCORD - MINUTO },
};

const duracaoCastigo = (tempo) => TEMPOS[tempo === "1mes" ? "28d" : tempo]?.ms ?? null;

const cargosPresos = (membro) => membro.roles.cache.filter((c) => c.id !== membro.guild.id && !c.editable).map((c) => c.id);

async function aplicarCastigo(modelo, { membro, executor, motivo, duracao }) {
	const agora = new Date();
	const cargos = membro.roles.cache.filter((c) => c.id !== membro.guild.id).map((c) => c.id);
	const presos = cargosPresos(membro);
	const registro = await modelo.create({
		guildID: membro.guild.id,
		executorID: executor.id,
		membroID: membro.id,
		cargos_membro: cargos,
		motivo,
		data: agora,
		data_fim: new Date(agora.getTime() + duracao),
		finalizado: false,
	});
	const razao = `Castigo aplicado por ${executor.tag} - ${motivo}`.slice(0, 512);
	let silenciado = false;
	try {
		await membro.timeout(duracao, razao);
		silenciado = true;
		if (cargos.length > presos.length) await membro.roles.set(presos, razao);
	} catch (erro) {
		await modelo.deleteOne({ _id: registro._id });
		if (silenciado) await membro.timeout(null, "Castigo desfeito: não deu para tirar os cargos").catch(() => {});
		throw erro;
	}
	return { registro, removidos: cargos.length - presos.length };
}

async function terminarCastigo(modelo, membro, registros, { razao, fora = [], por = null }) {
	const ids = registros.map((r) => r._id);
	const guardados = [...new Set(registros.flatMap((r) => r.cargos_membro || []))].filter((id) => id !== membro.guild.id && !fora.includes(id));
	const devolver = guardados.filter((id) => membro.guild.roles.cache.get(id)?.editable);
	await modelo.updateMany({ _id: { $in: ids } }, { $set: { finalizado: true, ...(por ? { removido_por: por, removido_em: new Date() } : {}) } });
	try {
		if (membro.communicationDisabledUntil > new Date()) await membro.timeout(null, razao);
		await membro.roles.set([...new Set([...cargosPresos(membro), ...devolver])], razao);
	} catch (erro) {
		await modelo.updateMany({ _id: { $in: ids } }, { $set: { finalizado: false, ...(por ? { removido_por: "", removido_em: null } : {}) } });
		throw erro;
	}
	return devolver.length;
}

const descartarInvalidos = (modelo) =>
	modelo.updateMany({ finalizado: false, $expr: { $gt: [{ $subtract: ["$data_fim", "$data"] }, LIMITE_DISCORD] } }, { $set: { finalizado: true } });

async function finalizarExpirados(client) {
	const { castigo, castigoconfig } = client.database;
	const agora = new Date();
	const vencidos = await castigo.find({ finalizado: false, data_fim: { $lte: agora } });
	const vistos = new Set();
	for (const vencido of vencidos) {
		const { guildID, membroID } = vencido;
		const chave = `${guildID}:${membroID}`;
		if (vistos.has(chave)) continue;
		vistos.add(chave);
		try {
			const guild = client.guilds.cache.get(guildID);
			if (!guild) continue;
			const config = await castigoconfig.findOne({ guildID });
			if (!config) continue;
			const ativos = await castigo.find({ guildID, membroID, finalizado: false });
			if (!ativos.length || ativos.some((c) => c.data_fim > agora)) continue;
			const membro = await guild.members.fetch(membroID).catch((erro) => {
				if (MEMBRO_SAIU.has(erro?.code)) return null;
				throw erro;
			});
			if (!membro) {
				await castigo.updateMany({ _id: { $in: ativos.map((c) => c._id) } }, { $set: { finalizado: true } });
				continue;
			}
			await terminarCastigo(castigo, membro, ativos, {
				razao: "Castigo finalizado automaticamente - cargos devolvidos",
				fora: config.cargo_suporte ? [config.cargo_suporte] : [],
			});
		} catch (erro) {
			console.error(`[CASTIGO] Erro ao finalizar ${membroID}:`, erro?.message || erro);
		}
	}
}

module.exports = { TEMPOS, LIMITE_DISCORD, duracaoCastigo, aplicarCastigo, terminarCastigo, descartarInvalidos, finalizarExpirados };
