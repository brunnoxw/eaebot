function temCor(saida) {
	if (process.env.NO_COLOR) return false;
	if (process.env.FORCE_COLOR) return process.env.FORCE_COLOR !== "0";
	return !!saida.isTTY;
}

function criarCores(saida) {
	const ligado = temCor(saida);
	const pintar = (codigo) => (texto) => (ligado ? `\x1b[${codigo}m${texto}\x1b[0m` : String(texto));
	return {
		forte: pintar("1"),
		fraco: pintar("90"),
		verde: pintar("32"),
		amarelo: pintar("33"),
		vermelho: pintar("31"),
		link: pintar("4;36"),
		fundoVermelho: pintar("1;97;41"),
		tom: (n) => pintar(`38;5;${n}`),
	};
}

const AREAS = [
	[75, ["painel", "login", "permissões", "configurações", "api", "discord", "banco", "bot", "atualização"]],
	[141, ["proteção", "anti-nuke", "anti-webhook", "recriação", "panela", "cargos", "moderação", "castigo", "bans", "blacklist", "auditoria", "logs", "whitelist"]],
	[80, ["tickets", "verificação", "boas-vindas", "migração", "emojis", "comandos", "contadores"]],
	[213, ["instagram", "tellonym", "influencers", "família", "primeira-dama", "tiktok", "sociais"]],
	[215, ["vip", "tempo-call", "mov-chat", "voz", "ranking"]],
];

const tomDe = new Map(AREAS.flatMap(([tom, nomes]) => nomes.map((n) => [n, tom])));

function tomDoSistema(nome) {
	if (tomDe.has(nome)) return tomDe.get(nome);
	let soma = 0;
	for (const letra of nome) soma = (soma * 31 + letra.codePointAt(0)) >>> 0;
	return AREAS[soma % AREAS.length][0];
}

module.exports = { criarCores, tomDoSistema };
