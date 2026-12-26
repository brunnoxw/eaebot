import type { CanalOpcao, CargoOpcao } from "@/components/seletores";
import type { UsuarioOpcao } from "@/components/UserPicker";

export interface ConfigBans {
	ativo: boolean;
	config: {
		limite_infinito: boolean;
		cargos_perm_ban_antiban: string[];
		cargo_antiban: string;
		logs: { logs_ativo: boolean; webhook_logs_ban: string };
		proxy: { ativo: boolean; servidor_proxy_invite: string };
	};
}

export type PunicaoExcesso = "nenhuma" | "remover_cargos" | "castigo";

export interface CargoComLimite {
	cargoID: string;
	maximo: number;
}

export interface ConfigKick {
	ativo: boolean;
	limite_infinito: boolean;
	avisar_dm: boolean;
	dias_reset: number;
	cargos: CargoComLimite[];
}

export interface ConfigLimites {
	dias_reset: number;
	cargos: CargoComLimite[];
	bans_manuais: { contar: boolean; bloquear: boolean };
	punicao_excesso: { tipo: PunicaoExcesso; castigo_minutos: number };
}

export interface ConfigBlacklistUsuarios {
	ativo: boolean;
	perms_gerenciar_bl: { cargos_permitidos: string[]; usuarios_permitidos: string[] };
	logs: { ativo: boolean; canal_logs: string; webhook_logs_bl: string };
}

export interface ConfigBlacklistCargos {
	ativo: boolean;
	perms_gerenciar: { cargos_permitidos: string[]; usuarios_permitidos: string[] };
	cargos_bloqueados: string[];
}

export interface Configs {
	bans: ConfigBans;
	limites: ConfigLimites;
	kick: ConfigKick;
	blacklist_usuarios: ConfigBlacklistUsuarios;
	blacklist_cargos: ConfigBlacklistCargos;
}

export type Periodo = "ciclo" | "7" | "30" | "total";

export const PERIODOS: { valor: Periodo; label: string }[] = [
	{ valor: "ciclo", label: "Ciclo atual" },
	{ valor: "7", label: "7 dias" },
	{ valor: "30", label: "30 dias" },
	{ valor: "total", label: "Tudo" },
];

export interface ItemRanking {
	posicao: number;
	usuario: UsuarioOpcao;
	total: number;
	pelo_discord: number;
	ultimo: string;
	no_servidor: boolean;
	ciclo: {
		usados: number;
		limite: number | null;
		ilimitado: boolean;
		sem_cargo: boolean;
		cargo: { id: string; nome: string; cor: string } | null;
	};
	resetado_em: string | null;
	resets: number;
}

export interface Estatisticas {
	total: number;
	bloqueados: number;
	pelo_discord: number;
	pelo_comando: number;
	desbanidos: number;
	staff: number;
	no_limite: number;
}

export interface Resets {
	automaticos: number;
	todos: number;
	usuarios: number;
	total: number;
}

export interface Ciclo {
	inicio: string;
	fim: string | null;
	dias: number;
}

export interface Painel {
	cargos: CargoOpcao[];
	canais: CanalOpcao[];
	usuarios: UsuarioOpcao[];
	ciclo: Ciclo;
	cicloKick: Ciclo;
	ranking: ItemRanking[];
	estatisticas: Estatisticas;
	resets: Resets;
	totalBlacklist: number;
	totalBlacklistCargos: number;
}

export interface Pessoa {
	id: string;
	username: string;
	avatar: string | null;
}

export interface Paginacao {
	pagina_atual: number;
	total_paginas: number;
	total_items: number;
}

export function quando(data: string | null | undefined) {
	if (!data) return "-";
	const diff = Date.now() - new Date(data).getTime();
	const futuro = diff < 0;
	const min = Math.floor(Math.abs(diff) / 60000);
	if (min < 1) return "agora";
	const texto = min < 60 ? `${min} min` : min < 1440 ? `${Math.floor(min / 60)}h` : `${Math.floor(min / 1440)}d`;
	return futuro ? `em ${texto}` : `há ${texto}`;
}

export const dataHora = (data: string) =>
	new Date(data).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" });

export function baixarTexto(nome: string, conteudo: string) {
	const blob = new Blob([conteudo], { type: "text/plain;charset=utf-8" });
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = nome;
	a.click();
	URL.revokeObjectURL(url);
}

export const usuarioVazio = (id: string): UsuarioOpcao => ({ id, nome: id, avatar: null, bot: false, noServidor: false });
