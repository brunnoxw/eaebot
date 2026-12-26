const PADRAO_MINUTOS = 7 * 1440;
const MAX_MINUTOS = 525600;

function minutosParaExpirar(avisos) {
	const valor = avisos?.expira_minutos ?? (avisos?.expira_dias !== undefined && avisos?.expira_dias !== null ? avisos.expira_dias * 1440 : PADRAO_MINUTOS);
	return Math.min(MAX_MINUTOS, Math.max(0, Number(valor) || 0));
}

function duracao(min) {
	const dias = Math.floor(min / 1440);
	const horas = Math.floor((min % 1440) / 60);
	const minutos = min % 60;
	const partes = [];
	if (dias) partes.push(`${dias} ${dias === 1 ? "dia" : "dias"}`);
	if (horas) partes.push(`${horas} ${horas === 1 ? "hora" : "horas"}`);
	if (minutos) partes.push(`${minutos} ${minutos === 1 ? "minuto" : "minutos"}`);
	return partes.join(" e ") || "0 minutos";
}

const expirou = (ultimoAviso, minutos, agora = Date.now()) =>
	minutos > 0 && !!ultimoAviso && agora - new Date(ultimoAviso).getTime() > minutos * 60 * 1000;

module.exports = { PADRAO_MINUTOS, MAX_MINUTOS, minutosParaExpirar, duracao, expirou };
