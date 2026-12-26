const JANELA_MS = 10 * 1000;
const recentes = new Map();

function reservarPunicao(guildId, userId, sistema, agora = Date.now()) {
	const chave = `${guildId}:${userId}`;
	const anterior = recentes.get(chave);
	if (anterior && anterior.expira > agora && anterior.sistema !== sistema) return false;
	if (recentes.size > 1000) {
		for (const [k, v] of recentes) if (v.expira <= agora) recentes.delete(k);
	}
	recentes.set(chave, { sistema, expira: agora + JANELA_MS });
	return true;
}

module.exports = { reservarPunicao, JANELA_MS };
