import type { CanalOpcao, CargoOpcao } from "@/components/seletores";
import type { UsuarioOpcao } from "@/components/UserPicker";
import type { MensagemDef, V2 } from "@/lib/types-v2";

export type Pergunta = { id: string; label: string; placeholder: string; paragrafo: boolean; obrigatorio: boolean; max: number };
export type Categoria = {
	id: string;
	nome: string;
	descricao: string;
	emoji: string;
	tipo: "suporte" | "migracao";
	departamento: string;
	cargos_suporte: string[];
	perguntas: Pergunta[];
	mensagem_abertura: V2[] | null;
};
export type Departamento = { id: string; nome: string; emoji: string; descricao: string; cargos: string[] };
export type Periodo = "semana" | "mes" | "total";
export type Prioridade = "baixa" | "normal" | "alta" | "urgente";
export type Config = {
	ativo: boolean;
	painel: { canal: string; estilo: "menu" | "botoes"; mensagem: V2[] | null };
	canal_threads: string;
	canal_logs: string;
	canal_transcripts: string;
	cargos_suporte: string[];
	usar_departamentos: boolean;
	departamentos: Departamento[];
	categorias: Categoria[];
	mensagem_abertura: V2[] | null;
	mensagem_assumido: V2[] | null;
	mensagem_fechado: V2[] | null;
	cargos_permitidos: string[];
	cargos_bloqueados: string[];
	horario: { ativo: boolean; dias: number[]; inicio: string; fim: string; fora: "avisar" | "bloquear"; aviso: string };
	assumir_ao_responder: boolean;
	ranking: { canal: string; periodo: Periodo; mensagem: V2[] | null };
	limite_por_usuario: number;
	nome_thread: string;
	mencionar_suporte: boolean;
	dono_pode_adicionar: boolean;
	dono_pode_fechar: boolean;
	pedir_motivo: boolean;
	apagar_ao_fechar: boolean;
	avaliacao: boolean;
	transcript_dm: boolean;
	inatividade_horas: number;
	inatividade_aviso_horas: number;
};
export type ChaveMsg = "painel" | "abertura" | "assumido" | "fechado" | "ranking";
export type Resposta = {
	sucesso: boolean;
	erro?: string;
	config: Config;
	painel_publicado: boolean;
	ranking_publicado: boolean;
	estatisticas: { abertos: number; sem_atendente: number; total: number; media_avaliacao: number | null; avaliacoes: number; primeira_resposta_ms: number | null };
	por_dia: { dia: string; tickets: number }[];
	por_categoria: { nome: string; total: number }[];
	mensagens: Record<ChaveMsg, MensagemDef>;
	cargos: CargoOpcao[];
	canais: CanalOpcao[];
	previa: { cor: string; bot_nome: string; bot_avatar: string | null };
};
export type TicketItem = {
	id: string;
	numero: number;
	status: "aberto" | "fechado";
	categoria: string;
	departamento: string;
	prioridade: Prioridade;
	usuario: UsuarioOpcao;
	assumido: UsuarioOpcao | null;
	fechado_por: UsuarioOpcao | null;
	motivo: string;
	mensagens: number;
	nota: number | null;
	aberto_em: string;
	fechado_em: string | null;
	resposta_ms: number | null;
	respostas: { pergunta: string; resposta: string }[];
	link: string;
	tem_transcript: boolean;
};

export const PRIORIDADES: { id: Prioridade; label: string; cls: string }[] = [
	{ id: "urgente", label: "Urgente", cls: "border-primary bg-primary text-primary-foreground" },
	{ id: "alta", label: "Alta", cls: "border-forte text-foreground" },
	{ id: "normal", label: "Normal", cls: "border-border text-muted-foreground" },
	{ id: "baixa", label: "Baixa", cls: "border-border text-muted-foreground" },
];

export function duracao(ms: number | null) {
	if (ms === null || ms === undefined) return "-";
	const min = Math.max(1, Math.round(ms / 60000));
	if (min < 60) return `${min} min`;
	const h = Math.floor(min / 60);
	if (h < 24) return min % 60 ? `${h}h ${min % 60}min` : `${h}h`;
	return h % 24 ? `${Math.floor(h / 24)}d ${h % 24}h` : `${Math.floor(h / 24)}d`;
}
