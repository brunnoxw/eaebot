const CORES_LOG = Object.freeze({
	entrada: 0xffffff,
	saida: 0xff7a7a,
	atualizacao: 0xa3a3a3,
	neutro: 0x5c5c5c,
});

const APELIDOS = {
	entrou: "entrada",
	criou: "entrada",
	adicionou: "entrada",
	desbaniu: "entrada",
	aprovou: "entrada",

	saiu: "saida",
	removeu: "saida",
	deletou: "saida",
	ban: "saida",
	kick: "saida",
	punicao: "saida",
	negou: "saida",

	atualizou: "atualizacao",
	editou: "atualizacao",
	mudou: "atualizacao",
};

function corLog(tipo) {
	const chave = APELIDOS[tipo] || tipo;
	return CORES_LOG[chave] ?? CORES_LOG.neutro;
}

module.exports = { CORES_LOG, corLog };
