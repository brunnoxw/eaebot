import type { CanalOpcao, CargoOpcao } from "@/components/seletores";
import type { MensagemDef, V2 } from "@/lib/types-v2";

export type Estilo = "cinza" | "azul" | "verde" | "vermelho";

export interface EmojiBotao {
	id: string;
	nome: string;
	animado: boolean;
}

export interface Botao {
	chave: string;
	rotulo: string;
	cargoID: string;
	estilo: Estilo;
	emoji: EmojiBotao;
}

export interface Painel {
	id: string;
	nome: string;
	canalID: string;
	mensagemID: string;
	titulo: string;
	texto: string;
	imagem: string;
	cor: string;
	modo: "varios" | "um";
	pode_remover: boolean;
	botoes: Botao[];
	mensagemV2: V2[] | null;
}

export interface CargoBotao extends CargoOpcao {
	bloqueio: string | null;
}

export interface Resposta {
	paineis: Painel[];
	cargos: CargoBotao[];
	canais: CanalOpcao[];
	emojis: { bot: EmojiBotao[]; servidor: EmojiBotao[] };
	maxBotoes: number;
	def: MensagemDef;
}

export const ESTILOS: Record<Estilo, { nome: string; cor: string }> = {
	cinza: { nome: "Cinza", cor: "#4e5058" },
	azul: { nome: "Azul", cor: "#5865f2" },
	verde: { nome: "Verde", cor: "#248046" },
	vermelho: { nome: "Vermelho", cor: "#da373c" },
};

export const SEM_EMOJI: EmojiBotao = { id: "", nome: "", animado: false };

export const novaChave = () =>
	Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, "0")).join("");

export const novoBotao = (): Botao => ({
	chave: novaChave(),
	rotulo: "",
	cargoID: "",
	estilo: "cinza",
	emoji: { ...SEM_EMOJI },
});

export const novoPainel = (): Painel => ({
	id: "",
	nome: "",
	canalID: "",
	mensagemID: "",
	titulo: "Escolha seus cargos",
	texto: "Clique nos botões abaixo para pegar seus cargos.",
	imagem: "",
	cor: "#FFFFFF",
	modo: "varios",
	pode_remover: true,
	botoes: [novoBotao()],
	mensagemV2: null,
});

export const urlEmoji = (emoji: EmojiBotao) =>
	`https://cdn.discordapp.com/emojis/${emoji.id}.${emoji.animado ? "gif" : "png"}?size=48`;
