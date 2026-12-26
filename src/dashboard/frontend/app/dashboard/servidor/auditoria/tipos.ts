import type { MensagemDef, V2 } from "@/lib/types-v2";

export type Personalizado = { nome?: string; emoji?: string };
export type TipoAcao = { chave: string; nome: string; emoji: string; categoria: string };
export type Foto = "autor" | "alvo" | "nenhuma";
export type Pessoa = { id: string; nome: string; avatar: string | null };
export type Opcao = { valor: string; label: string };

export type Config = {
	mensagem: V2[] | null;
	registro: string | null;
	tipos: Record<string, Personalizado>;
	foto: Foto;
};

export type Resposta = {
	sucesso: boolean;
	erro?: string;
	config: Config;
	mensagem: MensagemDef;
	registro: {
		padrao: string;
		variaveis: { key: string; description: string }[];
		opcionais: string[];
		exemplos: { chave: string; vars: Record<string, string> }[];
	};
	tipos: TipoAcao[];
	categorias: Opcao[];
	periodos: Opcao[];
	previa: { cor: string; bot_nome: string; bot_avatar: string | null };
};

export type Registro = {
	id: string;
	em: string;
	chave: string;
	categoria: string;
	emoji: string;
	acao: string;
	alvoTipo: string;
	alvoID?: string;
	apagou?: boolean;
	como: string;
	alvo: string;
	canal: string;
	origem: string;
	regra: string;
	mensagens: { autor: string; texto: string; anexos: number }[];
	permissaoDe: string;
	adicionado: string;
	removido: string;
	mudancas: { campo: string; antes: string | null; depois: string }[];
	quantidade: string;
	motivo: string;
	autor: Pessoa;
	pessoa: Pessoa | null;
};

export type Referencia = { nome: string; vivo: boolean; avatar?: string; cor?: string };
export type Referencias = Record<string, Referencia>;

export type Resumo = {
	dias: { dia: string; acoes: number }[];
	categorias: Record<string, number>;
	autores: (Pessoa & { total: number })[];
};

export function montarRegistro(modelo: string, vars: Record<string, string>, opcionais: string[]) {
	return modelo
		.split("\n")
		.filter((linha) => {
			const usadas = [...linha.matchAll(/\{([a-z0-9_]{1,40})\}/g)].map((m) => m[1]).filter((k) => opcionais.includes(k));
			return !usadas.length || usadas.some((k) => vars[k]);
		})
		.join("\n")
		.replace(/\{([a-z0-9_]{1,40})\}/g, (m, k) => vars[k] ?? m)
		.replace(/ · *$/gm, "")
		.replace(/\n{2,}/g, "\n")
		.trim();
}
