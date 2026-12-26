const { RE2 } = require("re2-wasm");
const { limparTruques, semAcentos } = require("./textoSeguro");

const MAX_REGEX = 10;
const MAX_TAMANHO_REGEX = 260;
const compiladas = new Map();

function compilarRegex(padrao, flags = "iu") {
	const chave = `${flags}:${padrao}`;
	if (compiladas.has(chave)) return compiladas.get(chave);
	const regex = new RE2(padrao, flags);
	if (compiladas.size >= 200) compiladas.delete(compiladas.keys().next().value);
	compiladas.set(chave, regex);
	return regex;
}

const usaLimite = (padrao) => /(?:^|[^\\])(?:\\\\)*\\b/.test(padrao);
const semLimite = (padrao) => padrao.replace(/\\([\s\S])/g, (tudo, c) => (c === "b" ? "" : tudo));

function casaComLimite(padrao, texto) {
	const plano = semAcentos(texto);
	const letras = Array.from(texto);
	const busca = compilarRegex(semAcentos(padrao.normalize("NFC")), "giu");
	const exato = compilarRegex(`^(?:${semLimite(padrao.normalize("NFC"))})$`);
	busca.lastIndex = 0;
	for (let m = busca.exec(plano); m; m = busca.exec(plano)) {
		const fim = m.index + Array.from(m[0]).length;
		if (exato.test(letras.slice(m.index, fim).join("")) || exato.test(m[0])) return true;
		busca.lastIndex = Math.max(fim, m.index + 1);
	}
	return false;
}

function casaRegex(padrao, texto) {
	const versoes = new Set([String(texto).normalize("NFC"), limparTruques(texto)]);
	if (usaLimite(padrao)) return [...versoes].some((v) => casaComLimite(padrao, v));
	const regex = compilarRegex(padrao);
	return [...versoes].some((v) => regex.test(v) || regex.test(semAcentos(v)));
}

const amplos = new Map();
function casaComTudo(padrao) {
	if (!amplos.has(padrao)) {
		const vazio = ["", "a", "bom dia!"].some(
			(amostra) => compilarRegex(padrao, "giu").exec(amostra)?.[0] === ""
		);
		if (amplos.size >= 200) amplos.clear();
		amplos.set(padrao, vazio || ["a", "Z", "7", "?", "é"].every((a) => compilarRegex(padrao).test(a)));
	}
	return amplos.get(padrao);
}

function validarPadroes(padroes) {
	if (!Array.isArray(padroes))
		throw new Error("Envie uma lista de expressões regulares.");
	if (padroes.length > MAX_REGEX)
		throw new Error(`Use no máximo ${MAX_REGEX} expressões regulares.`);
	const unicos = new Set();
	for (const [i, padrao] of padroes.entries()) {
		if (typeof padrao !== "string" || !padrao.trim()) {
			throw new Error(`Regex ${i + 1}: o padrão não pode estar vazio.`);
		}
		if (padrao.length > MAX_TAMANHO_REGEX) {
			throw new Error(
				`Regex ${i + 1}: use no máximo ${MAX_TAMANHO_REGEX} caracteres.`
			);
		}
		try {
			compilarRegex(padrao);
		} catch {
			throw new Error(
				`Regex ${i + 1} inválida ou incompatível com RE2. Confira a sintaxe; lookaround e referências a grupos não são aceitos.`
			);
		}
		if (casaComTudo(padrao)) {
			throw new Error(
				`Regex ${i + 1}: o padrão combina com qualquer mensagem. Deixe-o mais específico.`
			);
		}
		unicos.add(padrao);
	}
	return [...unicos];
}

function regexBloqueada(texto, padroes = []) {
	if (!texto) return null;
	for (const padrao of padroes.slice(0, MAX_REGEX)) {
		try {
			if (
				typeof padrao === "string" &&
				padrao.length <= MAX_TAMANHO_REGEX &&
				!casaComTudo(padrao) &&
				casaRegex(padrao, texto)
			)
				return padrao;
		} catch {
		}
	}
	return null;
}

module.exports = {
	MAX_REGEX,
	MAX_TAMANHO_REGEX,
	compilarRegex,
	casaRegex,
	validarPadroes,
	regexBloqueada,
};
