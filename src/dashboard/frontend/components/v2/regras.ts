import type { V2 } from "@/lib/types-v2";

export const LIMITE = { fora: 10, pecas: 40, letras: 4000, botoes: 5, imagens: 10, textos: 3 };
export type RegrasDef = { acoes: Record<string, string>; obrigatorias?: string[]; exigeImagem?: boolean };
export type Situacao = { porBloco: Record<number, string[]>; gerais: string[]; faltam: string[]; faltaImagem: boolean; pecas: number; letras: number; usadas: Set<string> };

const filhos = (c: V2): V2[] => [...(c.components ?? []), ...(c.accessory ? [c.accessory] : [])];
const contar = (c: V2): number => 1 + filhos(c).reduce((n, f) => n + contar(f), 0);
export const pecasDe = contar;

export function acoesDe(c: V2): string[] {
	return [...((c.type === 2 || c.type === 3) && c.custom_id ? [c.custom_id] : []), ...filhos(c).flatMap(acoesDe)];
}

function erroBotao(b: V2, acoes: Record<string, string>) {
	const nome = b.label?.trim() ? `"${b.label.trim()}"` : "sem texto";
	if (!b.label?.trim() && !b.emoji) return "Há um botão vazio: ponha um texto ou um emoji.";
	if (b.style === 5) return /^(https:\/\/\S+|\{[a-z0-9_]+\})$/.test(String(b.url ?? "")) ? null : `O botão ${nome} precisa de um link que comece com https://`;
	return acoes[b.custom_id] ? null : `Escolha o que o botão ${nome} faz.`;
}

export function conferir(blocos: V2[], caixa: boolean, def: RegrasDef): Situacao {
	const porBloco: Record<number, string[]> = {};
	const gerais: string[] = [];
	const usadas = new Set<string>();
	const ativas = new Set<string>();
	let letras = 0;

	blocos.forEach((c, i) => {
		const erros: string[] = [];
		if (c.type === 10) letras += (c.content ?? "").length;
		if (c.type === 9) {
			for (const t of c.components ?? []) letras += (t.content ?? "").length;
			if (c.accessory?.type === 11 && !c.accessory.media?.url) erros.push("Escolha a imagem que fica ao lado do texto.");
		}
		if (c.type === 12) {
			const itens = c.items ?? [];
			if (!itens.length) erros.push("Ponha pelo menos uma imagem.");
			else if (itens.some((it: V2) => !it.media?.url)) erros.push(itens.length > 1 ? "Há uma imagem sem link." : "Escolha a imagem.");
			else if (itens.some((it: V2) => !/^(https?:\/\/\S+|attachment:\/\/\S+|\$?\{.+\}\S*)$/.test(it.media.url))) erros.push("O link da imagem precisa começar com https://");
		}
		if (c.type === 1 && !c.components?.length) erros.push("Ponha pelo menos um botão ou apague este bloco.");
		for (const b of filhos(c)) {
			if (b.type === 2) {
				const erro = erroBotao(b, def.acoes);
				if (erro) erros.push(erro);
				if (b.custom_id && !b.disabled) ativas.add(b.custom_id);
			}
			if (b.type === 3 && b.options?.some((o: V2) => !String(o.label ?? "").trim())) erros.push("Toda opção do menu precisa de um nome.");
		}
		for (const id of acoesDe(c)) {
			if (usadas.has(id)) erros.push(`"${def.acoes[id] ?? "Este menu"}" já está em outro lugar da mensagem.`);
			usadas.add(id);
		}
		if (erros.length) porBloco[i] = [...new Set(erros)];
	});

	const pecas = blocos.reduce((n, c) => n + contar(c), caixa ? 1 : 0);
	if (!blocos.length) gerais.push("A mensagem está vazia.");
	if (!caixa && blocos.length > LIMITE.fora) gerais.push(`Sem a caixa em volta cabem ${LIMITE.fora} blocos. Você tem ${blocos.length}.`);
	if (pecas > LIMITE.pecas) gerais.push(`O Discord aceita ${LIMITE.pecas} peças por mensagem. Você tem ${pecas}.`);
	if (letras > LIMITE.letras) gerais.push(`O texto passou de ${LIMITE.letras} letras. Você tem ${letras}.`);
	const faltaImagem = !!def.exigeImagem && !blocos.some((c) => c.type === 12 && c.items?.some((it: V2) => it.media?.url === "{imagem}"));
	return { porBloco, gerais, faltam: (def.obrigatorias ?? []).filter((a) => !ativas.has(a)), faltaImagem, pecas, letras, usadas };
}

export function copiarBloco(c: V2): V2 | null {
	const copia = structuredClone(c);
	const presa = (b?: V2) => (b?.type === 2 || b?.type === 3) && b.custom_id;
	if (copia.type === 9 && presa(copia.accessory)) return { type: 10, content: (copia.components ?? []).map((t: V2) => t.content ?? "").join("\n") };
	if (copia.type === 1) {
		copia.components = (copia.components ?? []).filter((b: V2) => !presa(b));
		return copia.components.length ? copia : null;
	}
	return copia;
}
