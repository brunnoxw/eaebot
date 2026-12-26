"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, BarChart3, Hash, Loader2, Plus, RefreshCw, Settings2, Trash2, Volume2 } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Campo, EmptyState, GlassPanel, Section, SettingRow, StatTile, StatusPill, Carregando } from "@/components/dash-ui";
import { ChannelPicker, RolePicker, type CanalOpcao, type CargoOpcao } from "@/components/seletores";
import { UnsavedChangesAlert } from "@/components/UnsavedChangesAlert";
import { CampoNumero } from "@/components/CampoNumero";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { SelectSimples } from "@/components/SelectSimples";

type Contador = { id: string; ativo: boolean; canal: string; tipo: string; cargo: string; formato: string };
type Config = { ativo: boolean; intervalo_min: number; contadores: Contador[] };
type Resposta = {
	sucesso: boolean;
	erro?: string;
	config: Config;
	previa: Record<string, { nome: string; ultima_troca: string | null }>;
	tipos: { id: string; label: string; valor: number | null }[];
	canais: CanalOpcao[];
	cargos: CargoOpcao[];
};

const FORMATOS: Record<string, string> = {
	membros: "👥 Membros: {valor}",
	humanos: "🙋 Humanos: {valor}",
	bots: "🤖 Bots: {valor}",
	em_call: "🔊 Em call: {valor}",
	boosts: "🚀 Boosts: {valor}",
	cargos: "🏷️ Cargos: {valor}",
	canais: "💬 Canais: {valor}",
	emojis: "😀 Emojis: {valor}",
	cargo: "⭐ Staff: {valor}",
};
const fmt = (n: number | null) => (n == null ? "?" : n.toLocaleString("pt-BR"));

export default function ContadoresPage() {
	const { toast } = useToast();
	const { can } = useAuth();
	const podeEditar = can("contadores");
	const [dados, setDados] = useState<Resposta | null>(null);
	const [config, setConfig] = useState<Config | null>(null);
	const [original, setOriginal] = useState<Config | null>(null);
	const [carregando, setCarregando] = useState(true);
	const [salvando, setSalvando] = useState(false);
	const [atualizando, setAtualizando] = useState(false);
	const [criando, setCriando] = useState(false);
	const [categoria, setCategoria] = useState("");

	const aplicar = (r: Resposta) => {
		setDados(r);
		setConfig(r.config);
		setOriginal(r.config);
	};
	useEffect(() => {
		api
			.get("/api/contadores/config")
			.then((r: Resposta) => {
				if (!r?.sucesso) throw new Error(r?.erro);
				aplicar(r);
			})
			.catch((e: any) => toast({ title: "Erro ao carregar", description: e?.message, variant: "destructive" }))
			.finally(() => setCarregando(false));
	}, []);

	const valores = useMemo(() => new Map((dados?.tipos || []).map((t) => [t.id, t])), [dados]);
	const cargoPorId = useMemo(() => new Map((dados?.cargos || []).map((c) => [c.id, c])), [dados]);

	const cabecalho = (ativo?: boolean) => (
		<PageHeader
			eyebrow="Canais e calls"
			title="Contadores"
			description="Canais que mostram números do servidor no nome, atualizados sozinhos (respeitando o limite do Discord de 2 trocas a cada 10 minutos)."
			icon={BarChart3}
			actions={ativo === undefined ? undefined : <StatusPill active={ativo} activeLabel="Contadores ativos" inactiveLabel="Desligados" />}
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
	const setC = (i: number, p: Partial<Contador>) => set({ contadores: config.contadores.map((c, j) => (j === i ? { ...c, ...p } : c)) });
	const categorias = dados.canais.filter((c) => c.tipo === 4);

	const previaNome = (c: Contador) => {
		const valor = c.tipo === "cargo" ? (cargoPorId.get(c.cargo)?.membros ?? 0) : (valores.get(c.tipo)?.valor ?? 0);
		return (c.formato || "{valor}").replaceAll("{valor}", fmt(valor as number));
	};

	const salvar = async () => {
		try {
			setSalvando(true);
			const r = await api.put("/api/contadores/config", config);
			if (!r?.sucesso) throw new Error(r?.erro);
			aplicar(r);
			toast({ title: "Salvo!", description: "Os canais serão renomeados na próxima atualização." });
		} catch (e: any) {
			toast({ title: "Erro ao salvar", description: e?.message, variant: "destructive" });
		} finally {
			setSalvando(false);
		}
	};
	const atualizarAgora = async () => {
		if (alterado) return toast({ title: "Salve antes de atualizar" });
		try {
			setAtualizando(true);
			const r = await api.post("/api/contadores/atualizar", {});
			aplicar(r);
			toast({ title: r.atualizados ? `${r.atualizados} canal(is) renomeado(s)` : "Tudo já estava atualizado" });
		} catch (e: any) {
			toast({ title: "Erro", description: e?.message, variant: "destructive" });
		} finally {
			setAtualizando(false);
		}
	};
	const criarCanal = async () => {
		try {
			setCriando(true);
			const nome = "Contador";
			const r = await api.post("/api/contadores/criar-canal", { categoria, nome });
			setDados((d) => (d ? { ...d, canais: [...d.canais, r.canal] } : d));
			set({ contadores: [...config.contadores, { id: "", ativo: true, canal: r.canal.id, tipo: "membros", cargo: "", formato: FORMATOS.membros }] });
			toast({ title: "Canal criado", description: "Já vinculado a um novo contador. Salve para valer." });
		} catch (e: any) {
			toast({ title: "Erro ao criar canal", description: e?.message, variant: "destructive" });
		} finally {
			setCriando(false);
		}
	};

	return (
		<div className={cn("relative space-y-6 p-4 md:p-6", alterado && "pb-24")}>
			{cabecalho(original.ativo)}
			{podeEditar && <UnsavedChangesAlert show={alterado} onSave={salvar} onDiscard={() => setConfig(original)} loading={salvando} />}

			<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
				<StatTile icon={BarChart3} label="Membros" value={fmt(valores.get("membros")?.valor ?? null)} />
				<StatTile icon={Volume2} label="Em call agora" value={fmt(valores.get("em_call")?.valor ?? null)} tone="amber" />
				<StatTile icon={Hash} label="Canais" value={fmt(valores.get("canais")?.valor ?? null)} tone="muted" />
				<StatTile icon={Settings2} label="Contadores" value={config.contadores.length} tone="muted" />
			</div>

			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
				<Section label="Contadores">
					<div className="space-y-3">
						{config.contadores.length === 0 && (
							<EmptyState icon={BarChart3} title="Nenhum contador" description="Crie um canal ou adicione um contador num canal existente." />
						)}
						{config.contadores.map((c, i) => (
							<GlassPanel key={`${c.id}-${i}`} bodyClassName="space-y-3">
								<div className="flex flex-wrap items-center justify-between gap-2">
									<div className="min-w-0">
										<p className="rotulo text-muted-foreground">Prévia do nome</p>
										<p className="truncate text-lg font-bold tracking-tight">{previaNome(c)}</p>
									</div>
									<div className="flex items-center gap-2">
										<Switch disabled={!podeEditar} checked={c.ativo} onCheckedChange={(v) => setC(i, { ativo: v })} />
										{podeEditar && (
											<Button size="icon" variant="ghost" className="text-muted-foreground hover:text-destructive" aria-label="Remover contador" onClick={() => set({ contadores: config.contadores.filter((_, j) => j !== i) })}>
												<Trash2 className="h-4 w-4" />
											</Button>
										)}
									</div>
								</div>
								<div className="grid gap-3 sm:grid-cols-2">
									<Campo label="O que contar">
										<SelectSimples
											disabled={!podeEditar}
											valor={c.tipo}
											onChange={(tipo) => {
												const formatoPadrao = Object.values(FORMATOS).includes(c.formato);
												setC(i, { tipo, formato: formatoPadrao ? FORMATOS[tipo] : c.formato });
											}}
											opcoes={dados.tipos.map((t) => ({ valor: t.id, label: t.label }))}
										/>
									</Campo>
									<Campo label="Canal renomeado">
										<ChannelPicker canais={dados.canais} multiplo={false} selecionados={c.canal ? [c.canal] : []} onChange={(ids) => setC(i, { canal: ids[0] || "" })} placeholder="Escolher canal ou categoria" />
									</Campo>
									<Campo className="sm:col-span-2" label="Formato (use {valor})">
										<Input disabled={!podeEditar} value={c.formato} maxLength={90} onChange={(e) => setC(i, { formato: e.target.value })} />
									</Campo>
									{c.tipo === "cargo" && (
										<Campo className="sm:col-span-2" label="Cargo contado">
											<RolePicker cargos={dados.cargos} paraDar={false} multiplo={false} selecionados={c.cargo ? [c.cargo] : []} onChange={(ids) => setC(i, { cargo: ids[0] || "" })} placeholder="Escolher cargo" />
										</Campo>
									)}
								</div>
								{dados.previa[c.id]?.ultima_troca && (
									<p className="font-mono text-xs text-muted-foreground">Última troca: {new Date(dados.previa[c.id].ultima_troca as string).toLocaleString("pt-BR")}</p>
								)}
							</GlassPanel>
						))}
						{podeEditar && config.contadores.length < 15 && (
							<Button variant="outline" onClick={() => set({ contadores: [...config.contadores, { id: "", ativo: true, canal: "", tipo: "membros", cargo: "", formato: FORMATOS.membros }] })}>
								<Plus className="mr-2 h-4 w-4" /> Adicionar contador
							</Button>
						)}
					</div>
				</Section>

				<Section label="Geral">
					<GlassPanel title="Funcionamento" icon={Settings2} bodyClassName="space-y-3">
						<SettingRow label="Ativar contadores">
							<Switch disabled={!podeEditar} checked={config.ativo} onCheckedChange={(v) => set({ ativo: v })} />
						</SettingRow>
						<SettingRow label="Atualizar a cada (min)" description="Mínimo 5. Entradas, saídas e calls também disparam uma atualização.">
							<CampoNumero valor={config.intervalo_min} min={5} max={1440} disabled={!podeEditar} className="w-24" onChange={(v) => set({ intervalo_min: v })} />
						</SettingRow>
						<Button variant="outline" className="w-full" onClick={atualizarAgora} disabled={atualizando || !podeEditar}>
							<RefreshCw className={cn("mr-2 h-4 w-4", atualizando && "animate-spin")} /> Atualizar agora
						</Button>
					</GlassPanel>
					<GlassPanel title="Criar canal de contador" description="Canal de voz trancado (ninguém entra), só para mostrar o número." icon={Volume2} bodyClassName="space-y-3" className="mt-6">
						<ChannelPicker canais={categorias} multiplo={false} selecionados={categoria ? [categoria] : []} onChange={(ids) => setCategoria(ids[0] || "")} placeholder="Categoria (opcional)" />
						<Button className="w-full" onClick={criarCanal} disabled={criando || !podeEditar}>
							{criando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
							Criar canal
						</Button>
					</GlassPanel>
				</Section>
			</div>
		</div>
	);
}
