const FONTES = {
	inter: { pacote: "inter", nome: "inter", pesos: [400, 500, 600, 700, 800, 900] },
	poppins: { pacote: "poppins", nome: "pop", pesos: [400, 500, 600, 700, 800, 900] },
	grotesk: { pacote: "space-grotesk", nome: "gro", pesos: [400, 500, 600, 700] },
	montserrat: { pacote: "montserrat", nome: "mon", pesos: [400, 500, 600, 700, 800, 900] },
	bebas: { pacote: "bebas-neue", nome: "beb", pesos: [400], escala: 1.22 },
};
const OPCOES = {
	tema: ["escuro", "claro"],
	fonte: Object.keys(FONTES),
	textura: ["pontos", "eae", "grade", "linhas", "ondas", "nenhuma"],
	avatar_forma: ["quadrado", "arredondado", "circulo", "hexagono"],
	moldura: ["linha", "neon", "nenhuma"],
	layout: ["esquerda", "centro", "direita"],
	formato: ["padrao", "faixa", "alto"],
	texto_alinhamento: ["esquerda", "centro"],
	formato_tempo: ["completo", "compacto", "comparativo"],
	comparar: ["semana", "dia", "mes"],
	assinatura_fonte: ["serifada", "manuscrita", "card"],
	assinatura_lado: ["direita", "esquerda"],
	formato_tell: ["auto", "padrao", "quadrado"],
	fundo_tipo: ["cor", "imagem", "avatar"],
};
const CORES = ["cor", "cor2", "cor_fundo", "cor_fundo2", "cor_texto", "cor_suave"];

const numero = (v, padrao, min, max) => {
	const n = Number(v ?? padrao);
	return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : padrao;
};
const cor = (v) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toUpperCase() : "");
const escolher = (campo, v, padrao = OPCOES[campo][0]) => (OPCOES[campo].includes(v) ? v : padrao);
const imagem = (v) => {
	const s = String(v || "");
	if (/^data:image\/(webp|jpeg|png);base64,[a-z0-9+/=]+$/i.test(s)) return s.length <= 700_000 ? s : "";
	return /^https:\/\/\S+$/.test(s) ? s.slice(0, 512) : "";
};
const texto = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");

function comum(v) {
	return {
		ativo: v.ativo !== false,
		tema: escolher("tema", v.tema),
		fonte: escolher("fonte", v.fonte),
		textura: escolher("textura", v.textura),
		avatar_forma: escolher("avatar_forma", v.avatar_forma),
		...Object.fromEntries(CORES.map((c) => [c, cor(v[c])])),
		brilho: numero(v.brilho, 0, 0, 2),
		fundo: imagem(v.fundo),
		escurecer: numero(v.escurecer, 0.55, 0, 0.9),
		desfoque: numero(v.desfoque, 0, 0, 30),
		mostrar_servidor: v.mostrar_servidor !== false,
		moldura_raio: numero(v.moldura_raio, v.moldura === undefined ? 0 : 30, 0, 40),
	};
}

function limparVisualBoasVindas(v) {
	v = v?.toObject?.() ?? v ?? {};
	return {
		...comum({ ...v, tema: v.tema ?? (v.estilo === "claro" ? "claro" : "escuro") }),
		layout: escolher("layout", v.layout, v.estilo === "centro" ? "centro" : "esquerda"),
		formato: escolher("formato", v.formato),
		fundo_tipo: escolher("fundo_tipo", v.fundo_tipo, v.fundo ? "imagem" : "cor"),
		moldura: escolher("moldura", v.moldura),
		avatar_tamanho: numero(v.avatar_tamanho, 1, 0.6, 1.2),
		avatar_anel: v.avatar_anel === true,
		titulo: texto(v.titulo, 60),
		subtitulo: texto(v.subtitulo, 90),
		selo: texto(v.selo, 40),
	};
}

function limparVisualTell(v) {
	v = v?.toObject?.() ?? v ?? {};
	return {
		...comum(v),
		formato: escolher("formato_tell", v.formato),
		rotulo: texto(v.rotulo ?? "TELLONYM", 24),
		cor_cartao: cor(v.cor_cartao),
		cartao_opacidade: numero(v.cartao_opacidade, 1, 0, 1),
		cartao_raio: numero(v.cartao_raio, 0, 0, 60),
		texto_alinhamento: escolher("texto_alinhamento", v.texto_alinhamento),
		texto_tamanho: numero(v.texto_tamanho, 40, 28, 64),
		aspas: v.aspas === true,
		mostrar_numero: v.mostrar_numero !== false,
		mostrar_comentarios: v.mostrar_comentarios !== false,
		mostrar_data: v.mostrar_data !== false,
	};
}

const ELEMENTOS_TEMPO = ["posicao", "vizinho", "call", "usuario", "periodos", "grafico", "detalhes", "metas", "linha_tempo", "linha_mutado", "linha_surdo", "datas", "barras", "variacao", "icones"];
const TEXTOS_TEMPO = ["total", "hoje", "semana", "mes", "grafico", "detalhes", "meta", "coluna_atual", "coluna_anterior", "linha_tempo", "linha_mutado", "linha_surdo"];
function limparVisualTempo(v) {
	v = v?.toObject?.() ?? v ?? {};
	return {
		...comum(v),
		formato: escolher("formato_tempo", v.formato),
		fundo_tipo: escolher("fundo_tipo", v.fundo_tipo),
		moldura: escolher("moldura", v.moldura, "nenhuma"),
		rotulo: texto(v.rotulo ?? "Tempo em call", 30),
		cor_cartao: cor(v.cor_cartao),
		cartao_opacidade: numero(v.cartao_opacidade, 1, 0, 1),
		cartao_raio: numero(v.cartao_raio, 0, 0, 40),
		cor_borda: cor(v.cor_borda),
		cor_icone: cor(v.cor_icone),
		borda_espessura: numero(v.borda_espessura, 1, 0, 6),
		borda_brilho: numero(v.borda_brilho, 0, 0, 1),
		texto_brilho: numero(v.texto_brilho, 0, 0, 1),
		avatar_tamanho: numero(v.avatar_tamanho, 1, 0.7, 1.25),
		mostrar_segundos: v.mostrar_segundos === true,
		comparar: escolher("comparar", v.comparar),
		assinatura: texto(v.assinatura, 24),
		assinatura_fonte: escolher("assinatura_fonte", v.assinatura_fonte),
		assinatura_lado: escolher("assinatura_lado", v.assinatura_lado),
		assinatura_tamanho: numero(v.assinatura_tamanho, 64, 28, 110),
		cor_assinatura: cor(v.cor_assinatura),
		textos: Object.fromEntries(TEXTOS_TEMPO.map((t) => [t, texto(v.textos?.[t], 48)])),
		dias_grafico: [7, 14, 30].includes(Number(v.dias_grafico)) ? Number(v.dias_grafico) : 14,
		...Object.fromEntries(ELEMENTOS_TEMPO.map((e) => [`mostrar_${e}`, v[`mostrar_${e}`] !== false])),
	};
}

const visualTellDoBanco = (c) =>
	limparVisualTell(c?.visual ?? { tema: c?.tema, cor: c?.cor, mostrar_numero: c?.mostrar_numero });

module.exports = { FONTES, OPCOES, limparVisualBoasVindas, limparVisualTell, limparVisualTempo, visualTellDoBanco };
