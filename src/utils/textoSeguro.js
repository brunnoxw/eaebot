const INVISIVEIS = /[\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFE00-\uFE0F\uFEFF]/gu;

const PARECIDAS = new Map(
	Object.entries({
		а: "a", в: "b", е: "e", ё: "e", к: "k", м: "m", н: "h", о: "o", р: "p", с: "c", т: "t", у: "y", х: "x",
		і: "i", ї: "i", ј: "j", ѕ: "s", ԁ: "d", ɡ: "g", һ: "h", ӏ: "l", ԛ: "q", ԝ: "w",
		α: "a", β: "b", ε: "e", η: "n", ι: "i", κ: "k", ν: "v", ο: "o", ρ: "p", τ: "t", υ: "u", χ: "x",
	}).flatMap(([de, para]) => [
		[de, para],
		[de.toUpperCase(), para.toUpperCase()],
	])
);

function trocarParecidas(texto) {
	return texto.replace(/[\p{L}\p{N}_]+/gu, (palavra) =>
		/\p{Script=Latin}/u.test(palavra) && /[\p{Script=Cyrillic}\p{Script=Greek}]/u.test(palavra)
			? Array.from(palavra, (c) => PARECIDAS.get(c) ?? c).join("")
			: palavra
	);
}

const limparTruques = (texto) =>
	trocarParecidas(String(texto || "").replace(INVISIVEIS, "").normalize("NFKC"));

const semAcentos = (texto) =>
	Array.from(String(texto || ""), (c) => {
		const base = c.normalize("NFD");
		return base.length > 1 && /^[a-z]\p{M}+$/iu.test(base) ? base[0] : c;
	}).join("");

module.exports = { limparTruques, semAcentos };
