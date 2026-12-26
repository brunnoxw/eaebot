import { FolderTree, Hash, Megaphone, MessagesSquare, Mic, Volume2, type LucideIcon } from "lucide-react";
import type { UsuarioOpcao } from "@/components/UserPicker";

export interface Totais {
	cargos: number;
	canais: number;
	categorias: number;
	overwrites: number;
	membros: number;
}

export interface BackupMeta {
	id: string;
	criado: string;
	origem: "automatico" | "manual";
	criadoPor: string | null;
	totais: Totais;
	tamanho: number;
}

export interface Faltando {
	backup: { id: string; criado: string; origem: string };
	cargos: { id: string; nome: string; cor: number; membros: number }[];
	canais: { id: string; nome: string; tipo: number; categoria: string | null }[];
}

export interface CargoBackup {
	id: string;
	nome: string;
	cores: (number | null)[];
	hoist: boolean;
	mencionavel: boolean;
	permissoes: string;
	emoji: string | null;
	posicao: number;
	gerenciado: boolean;
	membros: string[];
}

export interface Overwrite {
	id: string;
	tipo: 0 | 1;
	allow: string;
	deny: string;
}

export interface CanalBackup {
	id: string;
	nome: string;
	tipo: number;
	parentId: string | null;
	posicao: number;
	topico: string | null;
	nsfw: boolean;
	slowmode: number;
	bitrate: number | null;
	limite: number | null;
	regiao: string | null;
	qualidade: number | null;
	arquivamento: number | null;
	overwrites: Overwrite[];
}

export interface BackupCompleto extends BackupMeta {
	cargos: CargoBackup[];
	canais: CanalBackup[];
}

export interface Restauracao {
	total: number;
	feitos: number;
	falhas: number;
}

export interface RespostaBackup {
	backup: BackupCompleto;
	faltando: Faltando | null;
	vizinhos: { anterior: string | null; proximo: string | null };
	autor: UsuarioOpcao | null;
	servidor: { id: string; nome: string; icone: string | null };
	pessoas: UsuarioOpcao[];
	cargos_fora: { id: string; nome: string; cor: string }[];
	restauracao: Restauracao | null;
}

export const CATEGORIA = 4;

export const ICONE_CANAL: Record<number, LucideIcon> = {
	0: Hash,
	2: Volume2,
	4: FolderTree,
	5: Megaphone,
	13: Mic,
	15: MessagesSquare,
	16: MessagesSquare,
};

export const NOME_CANAL: Record<number, string> = {
	0: "Canal de texto",
	2: "Canal de voz",
	4: "Categoria",
	5: "Canal de anúncios",
	13: "Canal palco",
	15: "Fórum",
	16: "Canal de mídia",
};

export const ehVoz = (tipo: number) => tipo === 2 || tipo === 13;

export const rotaBackup = (id: string) => `/dashboard/protecao/recriacao/backup/${id}`;

export const dataHora = (data: string) =>
	new Date(data).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export const tamanhoLegivel = (bytes: number) =>
	bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

export const hex = (cor?: number | null) => `#${(cor || 0).toString(16).padStart(6, "0")}`;

export const plural = (n: number, um: string, varios: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;

export function salvarJson(backup: BackupCompleto) {
	const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }));
	const a = document.createElement("a");
	a.href = url;
	a.download = `backup-servidor-${new Date(backup.criado).toISOString().slice(0, 16).replace(/[:T]/g, "-")}.json`;
	a.click();
	URL.revokeObjectURL(url);
}
