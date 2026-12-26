const HORA = 3600_000;
const DIA = 24 * HORA;
const DIAS = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

const diaLocal = (data, fuso) => data.toLocaleDateString("en-CA", { timeZone: fuso });

function chavesPeriodo(data, fuso, inicioSemana = 1) {
	const dia = diaLocal(data, fuso);
	const semana = DIAS[data.toLocaleDateString("en-US", { timeZone: fuso, weekday: "short" })];
	const volta = (semana - inicioSemana + 7) % 7;
	const inicio = new Date(Date.parse(`${dia}T12:00:00Z`) - volta * DIA).toISOString().slice(0, 10);
	return { dia: `dia:${dia}`, semana: `semana:${inicio}`, mes: `mes:${dia.slice(0, 7)}` };
}

const ordenarMetas = (lista) => [...(lista || [])].filter((m) => m?.cargo && Number(m.horas) > 0).sort((a, b) => a.horas - b.horas);

const nivelDosCargos = (lista, temCargo) => lista.reduce((n, m, i) => (temCargo(m.cargo) ? i : n), -1);

const nivelPorTempo = (lista, tempoMs) => lista.reduce((n, m, i) => (tempoMs >= m.horas * HORA ? i : n), -1);

function nivelNoPeriodo({ lista, modo, atual, tempoMs, jaSubiu }) {
	if (modo === "degraus") {
		const prox = lista[atual + 1];
		return !jaSubiu && prox && tempoMs >= prox.horas * HORA ? atual + 1 : atual;
	}
	return Math.max(atual, nivelPorTempo(lista, tempoMs));
}

function nivelNaVirada({ lista, modo, aoVirar, atual, tempoMs }) {
	if (atual < 0 || aoVirar === "manter") return atual;
	if (aoVirar === "zerar") return -1;
	if (modo === "degraus") return tempoMs >= lista[atual].horas * HORA ? atual : atual - 1;
	return Math.min(atual, nivelPorTempo(lista, tempoMs));
}

function mudancasDeCargo({ lista, nivel, acumular, temCargo }) {
	const quer = new Set(lista.filter((_, i) => (acumular ? i <= nivel : i === nivel)).map((m) => m.cargo));
	return {
		dar: [...quer].filter((id) => !temCargo(id)),
		tirar: [...new Set(lista.map((m) => m.cargo))].filter((id) => !quer.has(id) && temCargo(id)),
	};
}

function proximaMeta({ lista, modo, atual, tempoMs, jaSubiu }) {
	const meta = modo === "degraus" ? (jaSubiu ? null : lista[atual + 1]) : lista[Math.max(atual, nivelPorTempo(lista, tempoMs)) + 1];
	if (!meta) return null;
	const alvo = meta.horas * HORA;
	return { meta, falta: Math.max(0, alvo - tempoMs), pct: Math.min(100, Math.floor((tempoMs / alvo) * 100)) };
}

function formatarTempo(ms) {
	const s = Math.max(0, Math.floor((ms || 0) / 1000));
	const h = Math.floor(s / 3600);
	const m = Math.floor((s % 3600) / 60);
	if (h) return `${h}h ${m}m`;
	return m ? `${m}m ${s % 60}s` : `${s}s`;
}

const barra = (pct, tam = 12) => {
	const cheio = Math.min(tam, Math.max(0, Math.round((pct / 100) * tam)));
	return `${"█".repeat(cheio)}${"░".repeat(tam - cheio)}`;
};

module.exports = {
	HORA,
	DIA,
	diaLocal,
	chavesPeriodo,
	ordenarMetas,
	nivelDosCargos,
	nivelPorTempo,
	nivelNoPeriodo,
	nivelNaVirada,
	mudancasDeCargo,
	proximaMeta,
	formatarTempo,
	barra,
};
