const { tickets } = require("../database/models/tickets");

const DIA = 86_400_000;
const PRIORIDADES = {
	baixa: { nome: "Baixa", emoji: "🟢" },
	normal: { nome: "Normal", emoji: "🔵" },
	alta: { nome: "Alta", emoji: "🟠" },
	urgente: { nome: "Urgente", emoji: "🔴" },
};
const PERIODOS = { semana: { nome: "Últimos 7 dias", dias: 7 }, mes: { nome: "Últimos 30 dias", dias: 30 }, total: { nome: "Desde o início", dias: 0 } };

const minutos = (hhmm) => {
	const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm || "");
	return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

function dentroDoHorario(horario, data = new Date(), fuso = "America/Sao_Paulo") {
	if (!horario?.ativo) return true;
	const inicio = minutos(horario.inicio);
	const fim = minutos(horario.fim);
	if (inicio === null || fim === null) return true;
	const partes = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: fuso, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(data).map((p) => [p.type, p.value]));
	const dia = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(partes.weekday);
	const agora = Number(partes.hour) * 60 + Number(partes.minute);
	const dias = horario.dias || [];
	if (inicio === fim) return dias.includes(dia);
	if (inicio < fim) return dias.includes(dia) && agora >= inicio && agora < fim;
	return (dias.includes(dia) && agora >= inicio) || (dias.includes((dia + 6) % 7) && agora < fim);
}

const categoriaDe = (cfg, id) => (cfg?.categorias || []).find((c) => c.id === id) || null;
const departamentoDe = (cfg, id) => (cfg?.usar_departamentos && id ? (cfg.departamentos || []).find((d) => d.id === id) || null : null);

function equipeDe(cfg, alvo) {
	const daCategoria = categoriaDe(cfg, alvo?.categoria)?.cargos_suporte || [];
	const geral = cfg?.cargos_suporte || [];
	const depto = departamentoDe(cfg, alvo?.departamento);
	const chamar = [...new Set([...(depto ? depto.cargos : geral), ...daCategoria])];
	return { chamar, podem: [...new Set([...chamar, ...geral])] };
}

const inicioDe = (periodo) => (PERIODOS[periodo]?.dias ? new Date(Date.now() - PERIODOS[periodo].dias * DIA) : null);

async function rankingEquipe(guildID, periodo = "mes", departamento = "") {
	const desde = inicioDe(periodo);
	const base = { guildID, ...(desde ? { abertoEm: { $gte: desde } } : {}), ...(departamento ? { departamento } : {}) };
	const [assumidos, fechados, mensagens, respostas] = await Promise.all([
		tickets.aggregate([
			{ $match: { ...base, assumidoPor: { $ne: null } } },
			{ $group: { _id: "$assumidoPor", total: { $sum: 1 }, abertos: { $sum: { $cond: [{ $eq: ["$status", "aberto"] }, 1, 0] } }, nota: { $avg: "$avaliacao.nota" }, notas: { $sum: { $cond: [{ $gt: ["$avaliacao.nota", 0] }, 1, 0] } } } },
		]),
		tickets.aggregate([{ $match: { ...base, status: "fechado", fechadoPor: { $ne: null } } }, { $group: { _id: "$fechadoPor", total: { $sum: 1 } } }]),
		tickets.aggregate([{ $match: base }, { $unwind: "$atendentes" }, { $group: { _id: "$atendentes.id", total: { $sum: "$atendentes.mensagens" } } }]),
		tickets.aggregate([
			{ $match: { ...base, primeiraRespostaPor: { $ne: null } } },
			{ $group: { _id: "$primeiraRespostaPor", ms: { $avg: { $subtract: ["$primeiraRespostaEm", "$abertoEm"] } } } },
		]),
	]);
	const pessoas = new Map();
	const de = (id) => {
		if (!pessoas.has(id)) pessoas.set(id, { id, assumidos: 0, abertos: 0, fechados: 0, mensagens: 0, nota: null, avaliacoes: 0, resposta_ms: null });
		return pessoas.get(id);
	};
	for (const x of assumidos) Object.assign(de(x._id), { assumidos: x.total, abertos: x.abertos, nota: x.nota ? Number(x.nota.toFixed(2)) : null, avaliacoes: x.notas });
	for (const x of mensagens) de(x._id).mensagens = x.total;
	for (const x of respostas) de(x._id).resposta_ms = Math.round(x.ms);
	for (const x of fechados) if (pessoas.has(x._id)) pessoas.get(x._id).fechados = x.total;
	return [...pessoas.values()].sort((a, b) => b.assumidos - a.assumidos || b.mensagens - a.mensagens);
}

const duracao = (ms) => {
	const min = Math.max(1, Math.round(ms / 60000));
	if (min < 60) return `${min} min`;
	const h = Math.floor(min / 60);
	return h < 24 ? `${h}h ${min % 60}min` : `${Math.floor(h / 24)}d ${h % 24}h`;
};

module.exports = { PRIORIDADES, PERIODOS, minutos, dentroDoHorario, categoriaDe, departamentoDe, equipeDe, inicioDe, rankingEquipe, duracao };
