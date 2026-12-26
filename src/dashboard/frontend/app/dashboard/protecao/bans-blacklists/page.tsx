"use client";

import { useEffect, useState } from "react";
import { Gavel, Hash, History, Settings2, Trophy, UserMinus, UserX } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Abas, Carregando, StatusPill } from "@/components/dash-ui";
import { UnsavedChangesAlert } from "@/components/UnsavedChangesAlert";
import type { UsuarioOpcao } from "@/components/UserPicker";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { AbaBlacklistCargos, AbaBlacklistUsuarios } from "./AbaBlacklists";
import { AbaKick } from "./AbaKick";
import { AbaHistorico } from "./AbaHistorico";
import { AbaLimites } from "./AbaLimites";
import { AbaSistema } from "./AbaSistema";
import { baixarTexto, type Configs, type ItemRanking, type Painel, type Periodo } from "./tipos";

type Aba = "limites" | "historico" | "sistema" | "kick" | "blacklist" | "blcargos";

const ABAS: { id: Aba; label: string; icone: typeof Gavel }[] = [
	{ id: "limites", label: "Limites & Ranking", icone: Trophy },
	{ id: "historico", label: "Histórico", icone: History },
	{ id: "sistema", label: "Sistema de ban", icone: Settings2 },
	{ id: "kick", label: "Kick", icone: UserMinus },
	{ id: "blacklist", label: "Blacklist de usuários", icone: UserX },
	{ id: "blcargos", label: "Blacklist de cargos", icone: Hash },
];

function separar(res: any, kick: any): { configs: Configs; painel: Painel } {
	return {
		configs: {
			bans: res.bans,
			limites: res.limites,
			kick: kick.config,
			blacklist_usuarios: {
				ativo: res.blacklist_usuarios.ativo,
				perms_gerenciar_bl: res.blacklist_usuarios.perms_gerenciar_bl,
				logs: res.blacklist_usuarios.logs,
			},
			blacklist_cargos: {
				ativo: res.blacklist_cargos.ativo,
				perms_gerenciar: res.blacklist_cargos.perms_gerenciar,
				cargos_bloqueados: res.blacklist_cargos.cargos_bloqueados,
			},
		},
		painel: {
			cargos: res.cargos,
			canais: res.canais,
			usuarios: res.usuarios,
			ciclo: res.ciclo,
			cicloKick: kick.ciclo,
			ranking: res.ranking,
			estatisticas: res.estatisticas,
			resets: res.resets,
			totalBlacklist: res.blacklist_usuarios.total,
			totalBlacklistCargos: res.blacklist_cargos.total,
		},
	};
}

const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export default function BansBlacklistsPage() {
	const { toast } = useToast();
	const [carregando, setCarregando] = useState(true);
	const [salvando, setSalvando] = useState(false);
	const [aba, setAba] = useState<Aba>("limites");
	const [painel, setPainel] = useState<Painel | null>(null);
	const [configs, setConfigs] = useState<Configs | null>(null);
	const [original, setOriginal] = useState<Configs | null>(null);
	const [conhecidos, setConhecidos] = useState<UsuarioOpcao[]>([]);

	const [periodo, setPeriodoState] = useState<Periodo>("ciclo");
	const [carregandoRanking, setCarregandoRanking] = useState(false);
	const [gerandoRelatorio, setGerandoRelatorio] = useState<string | null>(null);
	const [filtroHistorico, setFiltroHistorico] = useState<{ id: string; nome: string } | null>(null);
	const [confirmar, setConfirmar] = useState<{ tipo: "usuario"; item: ItemRanking } | { tipo: "todos" } | { tipo: "kicks" } | null>(null);

	const carregar = async (sobrescreverConfigs = true, p: Periodo = periodo) => {
		const [res, kick] = await Promise.all([api.get(`/api/bans/painel?periodo=${p}`), api.get("/api/kicks/config")]);
		if (!res?.sucesso || !kick?.sucesso) throw new Error(res?.erro || kick?.erro || "Falha ao carregar");
		const { configs: c, painel: d } = separar(res, kick);
		setPainel(d);
		if (sobrescreverConfigs) {
			setConfigs(c);
			setOriginal(c);
			setConhecidos(d.usuarios || []);
		}
	};

	useEffect(() => {
		carregar()
			.catch((e: any) => toast({ title: "Erro ao carregar", description: e?.message, variant: "destructive" }))
			.finally(() => setCarregando(false));
	}, []);

	if (carregando || !painel || !configs || !original) {
		return (
			<Carregando />
		);
	}

	const alterado = !igual(configs, original);
	const set = <K extends keyof Configs>(chave: K, valor: Configs[K]) => setConfigs((c) => (c ? { ...c, [chave]: valor } : c));

	const salvar = async () => {
		try {
			setSalvando(true);
			const pedidos: Promise<any>[] = [];
			if (!igual(configs.bans, original.bans)) pedidos.push(api.put("/api/bans/config", configs.bans));
			if (!igual(configs.limites, original.limites)) pedidos.push(api.put("/api/bans/limites", configs.limites));
			if (!igual(configs.kick, original.kick)) pedidos.push(api.put("/api/kicks/config", configs.kick));
			if (!igual(configs.blacklist_usuarios, original.blacklist_usuarios)) {
				pedidos.push(api.put("/api/blacklist/config", configs.blacklist_usuarios));
			}
			if (!igual(configs.blacklist_cargos, original.blacklist_cargos)) {
				pedidos.push(api.put("/api/blacklist-cargos/config", configs.blacklist_cargos));
			}
			const respostas = await Promise.all(pedidos);
			const falha = respostas.find((r) => !r?.sucesso);
			if (falha) throw new Error(falha?.erro || "Falha ao salvar");
			await carregar();
			toast({ title: "Salvo!", description: "As configurações já estão valendo." });
		} catch (e: any) {
			toast({ title: "Erro ao salvar", description: e?.message, variant: "destructive" });
		} finally {
			setSalvando(false);
		}
	};

	const setPeriodo = async (p: Periodo) => {
		setPeriodoState(p);
		try {
			setCarregandoRanking(true);
			const res = await api.get(`/api/bans/ranking?periodo=${p}`);
			if (!res?.sucesso) throw new Error(res?.erro || "Falha ao carregar o ranking");
			setPainel((d) => (d ? { ...d, ranking: res.ranking, estatisticas: res.estatisticas, resets: res.resets, ciclo: res.ciclo } : d));
		} catch (e: any) {
			toast({ title: "Erro no ranking", description: e?.message, variant: "destructive" });
		} finally {
			setCarregandoRanking(false);
		}
	};

	const relatorio = async (tipo: "resumido" | "completo") => {
		try {
			setGerandoRelatorio(tipo);
			const res = await api.get(`/api/bans/relatorio?tipo=${tipo}&periodo=${periodo}`);
			if (!res?.sucesso) throw new Error(res?.erro || "Falha ao gerar o relatório");
			baixarTexto(res.nome, res.conteudo);
		} catch (e: any) {
			toast({ title: "Erro no relatório", description: e?.message, variant: "destructive" });
		} finally {
			setGerandoRelatorio(null);
		}
	};

	const executarReset = async () => {
		if (!confirmar) return;
		const alvo = confirmar;
		setConfirmar(null);
		try {
			const res =
				alvo.tipo === "kicks"
					? await api.post("/api/kicks/resetar", {})
					: await api.post("/api/bans/limites/resetar", alvo.tipo === "todos" ? { todos: true } : { userID: alvo.item.usuario.id });
			if (!res?.sucesso) throw new Error(res?.erro || "Falha ao resetar");
			toast({ title: res.mensagem || "Limite zerado" });
			await carregar(false);
		} catch (e: any) {
			toast({ title: "Erro ao resetar", description: e?.message, variant: "destructive" });
		}
	};

	const contagem: Partial<Record<Aba, number>> = {
		blacklist: painel.totalBlacklist,
		blcargos: painel.totalBlacklistCargos,
	};

	return (
		<div className={cn("relative space-y-6 p-4 md:p-6", alterado && "pb-24")}>
			<PageHeader
				eyebrow="Moderação"
				title="Bans & Blacklists"
				description="Limite de bans e kicks por cargo com ranking da staff, histórico, relatórios e as blacklists de usuários e cargos."
				icon={Gavel}
				actions={
					<div className="flex flex-wrap gap-2">
						<StatusPill active={original.bans.ativo} activeLabel="Ban ativo" inactiveLabel="Ban desligado" />
						<StatusPill active={original.kick.ativo} activeLabel="Kick ativo" inactiveLabel="Kick desligado" />
						<StatusPill active={original.blacklist_usuarios.ativo} activeLabel="Blacklist ativa" inactiveLabel="Blacklist desligada" />
					</div>
				}
			/>

			<UnsavedChangesAlert show={alterado} onSave={salvar} onDiscard={() => setConfigs(original)} loading={salvando} />

			<Abas
				className="grid-cols-1"
				abas={ABAS.map((a) => ({ ...a, total: contagem[a.id] }))}
				valor={aba}
				onChange={setAba}
			/>

			{aba === "limites" && (
				<AbaLimites
					limites={configs.limites}
					setLimites={(l) => set("limites", l)}
					cargos={painel.cargos}
					ciclo={painel.ciclo}
					ranking={painel.ranking}
					estatisticas={painel.estatisticas}
					resets={painel.resets}
					periodo={periodo}
					setPeriodo={setPeriodo}
					carregandoRanking={carregandoRanking}
					limiteInfinito={original.bans.config.limite_infinito}
					onResetarUsuario={(item) => setConfirmar({ tipo: "usuario", item })}
					onResetarTodos={() => setConfirmar({ tipo: "todos" })}
					onRelatorio={relatorio}
					gerandoRelatorio={gerandoRelatorio}
					onVerBans={(item) => {
						setFiltroHistorico({ id: item.usuario.id, nome: item.usuario.nome });
						setAba("historico");
					}}
				/>
			)}
			{aba === "historico" && <AbaHistorico filtro={filtroHistorico} limparFiltro={() => setFiltroHistorico(null)} />}
			{aba === "sistema" && <AbaSistema bans={configs.bans} setBans={(b) => set("bans", b)} cargos={painel.cargos} />}
			{aba === "kick" && (
				<AbaKick
					kick={configs.kick}
					setKick={(k) => set("kick", k)}
					cargos={painel.cargos}
					ciclo={painel.cicloKick}
					onZerarTodos={() => setConfirmar({ tipo: "kicks" })}
				/>
			)}
			{aba === "blacklist" && (
				<AbaBlacklistUsuarios
					config={configs.blacklist_usuarios}
					setConfig={(c) => set("blacklist_usuarios", c)}
					cargos={painel.cargos}
					canais={painel.canais}
					conhecidos={conhecidos}
					setConhecidos={setConhecidos}
					onMudou={() => carregar(false).catch(() => {})}
				/>
			)}
			{aba === "blcargos" && (
				<AbaBlacklistCargos
					config={configs.blacklist_cargos}
					setConfig={(c) => set("blacklist_cargos", c)}
					cargos={painel.cargos}
					conhecidos={conhecidos}
					setConhecidos={setConhecidos}
					onMudou={() => carregar(false).catch(() => {})}
				/>
			)}

			<AlertDialog open={!!confirmar} onOpenChange={(v) => !v && setConfirmar(null)}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>
							{confirmar?.tipo === "usuario" ? `Zerar o limite de ${confirmar.item.usuario.nome}?` : confirmar?.tipo === "kicks" ? "Zerar os kicks de todos?" : "Zerar o limite de todos?"}
						</AlertDialogTitle>
						<AlertDialogDescription>
							{confirmar?.tipo === "usuario"
								? `${confirmar.item.usuario.nome} já usou ${confirmar.item.ciclo.usados} ban(s) neste ciclo e volta para 0. O histórico e o ranking não mudam; o reset fica registrado nos relatórios.`
								: confirmar?.tipo === "kicks"
									? "Todo mundo volta para 0 kicks agora. A lista de kicks não muda."
									: "Começa um ciclo novo agora: todo mundo volta para 0. O histórico e o ranking não mudam; o reset fica registrado nos relatórios."}
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>Cancelar</AlertDialogCancel>
						<AlertDialogAction onClick={executarReset}>Zerar</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}
