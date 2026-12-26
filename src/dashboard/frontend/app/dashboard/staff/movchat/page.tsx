"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowUpDown, Filter, Hash, MessageSquare, Plus, RotateCcw, Settings2, Trash2, Trophy, Users } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Campo, EmptyState, FotoUsuario, GlassPanel, Section, SettingRow, StatTile, StatusPill, Carregando } from "@/components/dash-ui";
import { ChannelChip, ChannelPicker, RoleChip, RolePicker, type CanalOpcao, type CargoOpcao } from "@/components/seletores";
import type { UsuarioOpcao } from "@/components/UserPicker";
import { UnsavedChangesAlert } from "@/components/UnsavedChangesAlert";
import { CampoNumero } from "@/components/CampoNumero";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { SelectSimples } from "@/components/SelectSimples";
import { confirmar } from "@/components/Confirmar";

type Config = {
	ativo: boolean;
	canais_contam: string[];
	canais_ignorados: string[];
	cargos_contam: string[];
	cooldown_seg: number;
	tamanho_min: number;
	ignorar_so_emoji: boolean;
	ignorar_comandos: boolean;
	multiplicador_fds: number;
	metas_mensais: boolean;
	remover_anteriores: boolean;
	recompensas: { mensagens: number; cargo: string }[];
	canal_logs: string;
};
type Resposta = {
	sucesso: boolean;
	erro?: string;
	config: Config;
	periodo: string;
	periodo_atual: string;
	periodos: string[];
	estatisticas: { mensagens: number; participantes: number };
	ranking: { posicao: number; usuario: UsuarioOpcao; pontos: number; ultima: string }[];
	canais: CanalOpcao[];
	cargos: CargoOpcao[];
};

const nomePeriodo = (p: string) => {
	if (p === "total") return "Geral";
	const [a, m] = p.split("-").map(Number);
	return new Date(a, m - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
};

export default function MovChatPage() {
	const { toast } = useToast();
	const { can } = useAuth();
	const podeEditar = can("movchat");
	const [dados, setDados] = useState<Resposta | null>(null);
	const [config, setConfig] = useState<Config | null>(null);
	const [original, setOriginal] = useState<Config | null>(null);
	const [carregando, setCarregando] = useState(true);
	const [salvando, setSalvando] = useState(false);
	const [periodo, setPeriodo] = useState<string>("");

	const carregar = (p?: string, manterConfig = false) =>
		api.get(`/api/movchat/config${p ? `?periodo=${p}` : ""}`).then((r: Resposta) => {
			if (!r?.sucesso) throw new Error(r?.erro);
			setDados(r);
			setPeriodo(r.periodo);
			if (!manterConfig) {
				setConfig(r.config);
				setOriginal(r.config);
			}
		});
	useEffect(() => {
		carregar()
			.catch((e: any) => toast({ title: "Erro ao carregar", description: e?.message, variant: "destructive" }))
			.finally(() => setCarregando(false));
	}, []);

	const cargoPorId = useMemo(() => new Map((dados?.cargos || []).map((c) => [c.id, c])), [dados]);
	const canalPorId = useMemo(() => new Map((dados?.canais || []).map((c) => [c.id, c])), [dados]);

	const cabecalho = (ativo?: boolean) => (
		<PageHeader
			eyebrow="Equipe"
			title="Movimentação de Chat"
			description="Conta as mensagens de cada membro com filtros anti-farm, dá cargos ao bater metas e mostra o ranking do mês e geral. Cada pessoa vê a própria com /chat."
			icon={ArrowUpDown}
			actions={ativo === undefined ? undefined : <StatusPill active={ativo} activeLabel="Contando" inactiveLabel="Desligado" />}
		/>
	);
	if (carregando || !dados || !config || !original) {
		return (
			<div className="space-y-6 p-4 md:p-6">
				{cabecalho()}
				{carregando ? <Carregando /> : <EmptyState icon={AlertTriangle} title="Não consegui carregar" />}
			</div>
		);
	}

	const alterado = JSON.stringify(config) !== JSON.stringify(original);
	const set = (p: Partial<Config>) => setConfig((c) => (c ? { ...c, ...p } : c));
	const canaisTexto = dados.canais.filter((c) => c.tipo !== 4);

	const salvar = async () => {
		try {
			setSalvando(true);
			const r = await api.put("/api/movchat/config", config);
			if (!r?.sucesso) throw new Error(r?.erro);
			setDados(r);
			setConfig(r.config);
			setOriginal(r.config);
			toast({ title: "Salvo!" });
		} catch (e: any) {
			toast({ title: "Erro ao salvar", description: e?.message, variant: "destructive" });
		} finally {
			setSalvando(false);
		}
	};
	const zerar = async () => {
		if (!(await confirmar({ titulo: `Zerar a contagem de ${nomePeriodo(periodo)}?`, descricao: "Não dá para desfazer.", acao: "Zerar", perigo: true }))) return;
		try {
			const r = await api.post("/api/movchat/zerar", { periodo });
			toast({ title: `${r.removidos} contagem(ns) zerada(s)` });
			await carregar(periodo, true);
		} catch (e: any) {
			toast({ title: "Erro", description: e?.message, variant: "destructive" });
		}
	};

	const listaCanais = (ids: string[], campo: "canais_contam" | "canais_ignorados") => (
		<div className="flex flex-wrap gap-1.5">
			{ids.map((id) => (
				<ChannelChip key={id} canal={canalPorId.get(id) || { id, nome: "Canal apagado", tipo: 0 }} onRemove={podeEditar ? () => set({ [campo]: config[campo].filter((x) => x !== id) }) : undefined} />
			))}
		</div>
	);

	return (
		<div className={cn("relative space-y-6 p-4 md:p-6", alterado && "pb-24")}>
			{cabecalho(original.ativo)}
			{podeEditar && <UnsavedChangesAlert show={alterado} onSave={salvar} onDiscard={() => setConfig(original)} loading={salvando} />}

			<div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
				<StatTile icon={MessageSquare} label={`Mensagens · ${nomePeriodo(dados.periodo)}`} value={dados.estatisticas.mensagens.toLocaleString("pt-BR")} />
				<StatTile icon={Users} label="Participantes" value={dados.estatisticas.participantes} />
				<StatTile icon={Trophy} label="Metas de recompensa" value={config.recompensas.length} tone="muted" />
			</div>

			<div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
				<div className="space-y-6">
					<Section label="Regras">
						<div className="grid gap-6 lg:grid-cols-2">
							<GlassPanel title="Funcionamento" icon={Settings2} bodyClassName="space-y-3">
								<SettingRow label="Ativar contagem">
									<Switch disabled={!podeEditar} checked={config.ativo} onCheckedChange={(v) => set({ ativo: v })} />
								</SettingRow>
								<SettingRow label="1 mensagem conta a cada (s)" description="Evita farm com flood.">
									<CampoNumero valor={config.cooldown_seg} min={0} max={3600} disabled={!podeEditar} className="w-24" onChange={(v) => set({ cooldown_seg: v })} />
								</SettingRow>
								<SettingRow label="Multiplicador no fim de semana">
									<CampoNumero valor={config.multiplicador_fds} min={1} max={5} disabled={!podeEditar} className="w-20" onChange={(v) => set({ multiplicador_fds: v })} />
								</SettingRow>
								<Campo caixa label="Canal de logs">
									<ChannelPicker canais={canaisTexto} multiplo={false} selecionados={config.canal_logs ? [config.canal_logs] : []} onChange={(ids) => set({ canal_logs: ids[0] || "" })} placeholder="Sem logs" />
								</Campo>
							</GlassPanel>
							<GlassPanel title="Filtros" icon={Filter} bodyClassName="space-y-3">
								<SettingRow label="Tamanho mínimo (caracteres)">
									<CampoNumero valor={config.tamanho_min} min={0} max={200} disabled={!podeEditar} className="w-20" onChange={(v) => set({ tamanho_min: v })} />
								</SettingRow>
								<SettingRow label="Ignorar mensagens só de emoji">
									<Switch disabled={!podeEditar} checked={config.ignorar_so_emoji} onCheckedChange={(v) => set({ ignorar_so_emoji: v })} />
								</SettingRow>
								<SettingRow label="Ignorar comandos" description="Mensagens começando com ! . / ? etc.">
									<Switch disabled={!podeEditar} checked={config.ignorar_comandos} onCheckedChange={(v) => set({ ignorar_comandos: v })} />
								</SettingRow>
								<Campo caixa label="Só contar quem tem estes cargos" ajuda="Vazio = todos.">
									<RolePicker cargos={dados.cargos} paraDar={false} selecionados={config.cargos_contam} onChange={(ids) => set({ cargos_contam: ids })} placeholder="Todos" />
									<div className="flex flex-wrap gap-1.5">
										{config.cargos_contam.map((id) => (
											<RoleChip key={id} cargo={cargoPorId.get(id) || { id, nome: "Cargo apagado", cor: "#000000" }} onRemove={podeEditar ? () => set({ cargos_contam: config.cargos_contam.filter((x) => x !== id) }) : undefined} />
										))}
									</div>
								</Campo>
							</GlassPanel>
						</div>
					</Section>

					<Section label="Canais">
						<div className="grid gap-6 lg:grid-cols-2">
							<GlassPanel title="Só estes contam" description="Vazio = todos os canais." icon={Hash} bodyClassName="space-y-2">
								<ChannelPicker canais={canaisTexto} selecionados={config.canais_contam} onChange={(ids) => set({ canais_contam: ids })} placeholder="Adicionar canal" />
								{listaCanais(config.canais_contam, "canais_contam")}
							</GlassPanel>
							<GlassPanel title="Ignorados" icon={Hash} bodyClassName="space-y-2">
								<ChannelPicker canais={canaisTexto} selecionados={config.canais_ignorados} onChange={(ids) => set({ canais_ignorados: ids })} placeholder="Adicionar canal" />
								{listaCanais(config.canais_ignorados, "canais_ignorados")}
							</GlassPanel>
						</div>
					</Section>

					<Section label="Recompensas">
						<GlassPanel title="Cargos por meta" description="Ao bater a meta, o membro ganha o cargo." icon={Trophy} bodyClassName="space-y-3">
							<div className="grid gap-3 sm:grid-cols-2">
								<SettingRow label="Metas pelo mês" description="Desligado: pelo total de sempre.">
									<Switch disabled={!podeEditar} checked={config.metas_mensais} onCheckedChange={(v) => set({ metas_mensais: v })} />
								</SettingRow>
								<SettingRow label="Tirar os cargos anteriores" description="Fica só o da maior meta.">
									<Switch disabled={!podeEditar} checked={config.remover_anteriores} onCheckedChange={(v) => set({ remover_anteriores: v })} />
								</SettingRow>
							</div>
							{config.recompensas.length > 0 && (
								<div className="divide-y divide-border border border-border bg-background">
									{config.recompensas.map((r, i) => (
										<div key={`${r.cargo}-${i}`} className="grid items-center gap-2 p-3 sm:grid-cols-[140px_minmax(0,1fr)_auto]">
											<CampoNumero valor={r.mensagens} min={1} max={10000000} disabled={!podeEditar} onChange={(v) => set({ recompensas: config.recompensas.map((x, j) => (j === i ? { ...x, mensagens: v } : x)) })} />
											<RolePicker
												cargos={dados.cargos}
												paraDar
												multiplo={false}
												selecionados={r.cargo ? [r.cargo] : []}
												onChange={(ids) => set({ recompensas: config.recompensas.map((x, j) => (j === i ? { ...x, cargo: ids[0] || "" } : x)) })}
												placeholder="Cargo de recompensa"
											/>
											{podeEditar && (
												<Button size="icon" variant="ghost" aria-label="Remover meta" onClick={() => set({ recompensas: config.recompensas.filter((_, j) => j !== i) })}>
													<Trash2 className="h-4 w-4" />
												</Button>
											)}
										</div>
									))}
								</div>
							)}
							{podeEditar && (
								<Button variant="outline" onClick={() => set({ recompensas: [...config.recompensas, { mensagens: (config.recompensas.at(-1)?.mensagens || 0) + 500, cargo: "" }] })}>
									<Plus className="mr-2 h-4 w-4" /> Adicionar meta
								</Button>
							)}
						</GlassPanel>
					</Section>
				</div>

				<Section label="Ranking">
					<GlassPanel
						title={nomePeriodo(dados.periodo)}
						icon={Trophy}
						bodyClassName={dados.ranking.length ? "p-0" : undefined}
						action={
							<div className="flex items-center gap-1">
								<SelectSimples
									valor={periodo}
									onChange={(v) => carregar(v, true).catch(() => {})}
									className="h-8 w-auto gap-2 text-xs"
									rotulo="Período"
									opcoes={[
										{ valor: dados.periodo_atual, label: nomePeriodo(dados.periodo_atual) },
										...dados.periodos
											.filter((p) => p !== dados.periodo_atual)
											.map((p) => ({ valor: p, label: nomePeriodo(p) })),
										{ valor: "total", label: "Geral" },
									]}
								/>
								{podeEditar && (
									<Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Zerar este período" title="Zerar este período" onClick={zerar}>
										<RotateCcw className="h-4 w-4" />
									</Button>
								)}
							</div>
						}
					>
						{dados.ranking.length === 0 ? (
							<EmptyState icon={Trophy} title="Sem mensagens" description="Ative a contagem e o ranking aparece aqui." />
						) : (
							<div className="divide-y divide-border">
								{dados.ranking.map((r) => (
									<div key={r.usuario.id} className="flex items-center gap-3 px-4 py-2.5">
										<span className={cn("w-7 text-center font-mono text-xs", r.posicao <= 3 ? "font-bold text-foreground" : "text-muted-foreground")}>#{r.posicao}</span>
										<FotoUsuario src={r.usuario.avatar} className="h-7 w-7" />
										<span className="min-w-0 flex-1 truncate text-sm">{r.usuario.nome}</span>
										<span className="numero text-sm">{r.pontos.toLocaleString("pt-BR")}</span>
									</div>
								))}
							</div>
						)}
					</GlassPanel>
				</Section>
			</div>
		</div>
	);
}
