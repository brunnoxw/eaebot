import {
	AtSign,
	Ban,
	Clock,
	Crown,
	DoorOpen,
	Edit3,
	FolderPlus,
	Gavel,
	Headphones,
	Layers,
	LogIn,
	LogOut,
	MicOff,
	MonitorPlay,
	MoveRight,
	PhoneOff,
	RotateCcw,
	Settings,
	ShieldAlert,
	ShieldCheck,
	SmilePlus,
	Trash2,
	UserCheck,
	UserMinus,
	UserPlus,
	UserRound,
	Video,
	type LucideIcon,
} from "lucide-react";

export type CategoriaLog = "geral" | "membros" | "mensagens" | "moderacao" | "voz" | "protecao";
export type EventoLog = { name: string; desc: string; icon: LucideIcon };

export const CATEGORIAS_LABEL: Record<CategoriaLog, string> = {
	mensagens: "Mensagens",
	membros: "Membros",
	moderacao: "Punições",
	voz: "Calls",
	geral: "Servidor",
	protecao: "Proteção",
};

export const EVENT_MAPPING: Record<CategoriaLog, Record<string, EventoLog>> = {
	mensagens: {
		mensagem_deletada: { name: "Mensagem apagada", desc: "O texto e os arquivos que tinha", icon: Trash2 },
		mensagem_editada: { name: "Mensagem editada", desc: "Como era antes e como ficou", icon: Edit3 },
		mensagens_em_massa: { name: "Várias mensagens apagadas", desc: "Quando alguém limpa o chat", icon: Layers },
		reacao_adicionada: { name: "Reação colocada", desc: "Quem reagiu e em qual mensagem", icon: SmilePlus },
		reacao_removida: { name: "Reação tirada", desc: "Quem tirou e de qual mensagem", icon: SmilePlus },
	},
	membros: {
		membro_entrou: { name: "Entrou no servidor", desc: "Cada pessoa nova", icon: UserPlus },
		membro_saiu: { name: "Saiu do servidor", desc: "Quem saiu por conta própria", icon: UserMinus },
		cargo_adicionado: { name: "Recebeu um cargo", desc: "Qual cargo e quem deu", icon: Crown },
		cargo_removido: { name: "Perdeu um cargo", desc: "Qual cargo e quem tirou", icon: Crown },
		apelido_alterado: { name: "Mudou o apelido", desc: "O apelido antigo e o novo", icon: AtSign },
		membro_atualizado: { name: "Mudou o perfil", desc: "Nome, foto ou impulso no servidor", icon: UserRound },
	},
	moderacao: {
		membro_banido: { name: "Ban", desc: "Quem foi banido, por quem e o motivo", icon: Ban },
		membro_desbanido: { name: "Desban", desc: "Quem foi desbanido e por quem", icon: UserCheck },
		membro_expulso: { name: "Expulsão", desc: "Quem foi expulso, por quem e o motivo", icon: DoorOpen },
		membro_em_timeout: { name: "Castigo", desc: "Quem foi castigado, por quem e o motivo", icon: Clock },
		membro_advertido: { name: "Aviso da moderação automática", desc: "Quando o bot avisa alguém por quebrar uma regra", icon: ShieldAlert },
	},
	voz: {
		entrou_call: { name: "Entrou em call", desc: "Quem entrou e em qual call", icon: LogIn },
		saiu_call: { name: "Saiu da call", desc: "Quem saiu e de qual call", icon: LogOut },
		movido_call: { name: "Trocou de call", desc: "De qual call para qual", icon: MoveRight },
		desconectado_call: { name: "Desconectado por alguém", desc: "Quem foi tirado da call e por quem", icon: PhoneOff },
		mutado_desmutado: { name: "Mutado pela staff", desc: "Quando mutam ou desmutam alguém", icon: MicOff },
		ensurdecido: { name: "Ensurdecido pela staff", desc: "Quando tiram ou devolvem o áudio de alguém", icon: Headphones },
		inicio_fim_stream: { name: "Transmissão", desc: "Quando começa e quando termina", icon: MonitorPlay },
		camera_ligada_desligada: { name: "Câmera", desc: "Quando liga e quando desliga", icon: Video },
	},
	geral: {
		log_canal_criado: { name: "Canal criado", desc: "Qual canal e quem criou", icon: FolderPlus },
		log_canal_deletado: { name: "Canal apagado", desc: "Qual canal e quem apagou", icon: Trash2 },
		log_canal_atualizado: { name: "Canal editado", desc: "O que mudou, inclusive permissões", icon: Edit3 },
		log_cargo_criado: { name: "Cargo criado", desc: "Qual cargo e quem criou", icon: FolderPlus },
		log_cargo_deletado: { name: "Cargo apagado", desc: "Qual cargo e quem apagou", icon: Trash2 },
		log_cargo_atualizado: { name: "Cargo editado", desc: "O que mudou no cargo", icon: Edit3 },
		log_atualizacao_servidor: { name: "Servidor editado", desc: "Nome, ícone e outras configurações", icon: Settings },
	},
	protecao: {
		punicao_aplicada: { name: "Punição do Anti-Nuke", desc: "Quem foi punido e o que tentou fazer", icon: Gavel },
		criacao_bloqueada: { name: "Criação bloqueada", desc: "Canal, cargo ou figurinha barrados pelo Anti-Nuke", icon: ShieldAlert },
		cargo_revertido: { name: "Edição de cargo desfeita", desc: "O Anti-Nuke voltou o cargo como era", icon: RotateCcw },
		canal_revertido: { name: "Edição de canal desfeita", desc: "O Anti-Nuke voltou o canal como era", icon: RotateCcw },
		cargo_restaurado: { name: "Cargo recriado", desc: "Cargo apagado que o bot criou de novo", icon: ShieldCheck },
		canal_restaurado: { name: "Canal recriado", desc: "Canal apagado que o bot criou de novo", icon: ShieldCheck },
		limite_bans: { name: "Limite de bans", desc: "Quando alguém passa do limite de bans", icon: Ban },
		desconexao: { name: "Proteção de calls", desc: "Avisos e punições por mexer em calls", icon: PhoneOff },
		acoes_em_massa: { name: "Ações em massa", desc: "Muitos bans, expulsões ou castigos seguidos", icon: Layers },
	},
};

export const CATEGORIAS = Object.keys(EVENT_MAPPING) as CategoriaLog[];
export const chavesDe = (cat: CategoriaLog) => Object.keys(EVENT_MAPPING[cat]).map((ev) => `${cat}.${ev}`);
export const TODAS_CHAVES = CATEGORIAS.flatMap(chavesDe);

export function eventoDe(chave: string): EventoLog {
	const [cat, ev] = chave.split(".");
	return EVENT_MAPPING[cat as CategoriaLog][ev];
}

export function nomeDoEvento(chave: string): string {
	const [cat, ev] = chave.split(".");
	return EVENT_MAPPING[cat as CategoriaLog]?.[ev]?.name ?? ev;
}
