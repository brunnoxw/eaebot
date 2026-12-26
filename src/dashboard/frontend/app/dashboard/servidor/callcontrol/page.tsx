"use client";

import { useEffect, useMemo, useState } from "react";
import {
	Ban,
	Brush,
	FolderOpen,
	Headphones,
	Lock,
	LockOpen,
	RefreshCw,
	ShieldCheck,
	Users,
	Volume2
} from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, GlassPanel, Section, SettingRow, StatTile, StatusPill, Campo, Carregando, FotoUsuario } from "@/components/dash-ui";
import {
	ChannelChip,
	ChannelPicker,
	RoleChip,
	RolePicker,
	type CanalOpcao,
	type CargoOpcao,
} from "@/components/seletores";
import { UnsavedChangesAlert } from "@/components/UnsavedChangesAlert";
import { Button } from "@/components/ui/button";
import { CampoNumero } from "@/components/CampoNumero";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

interface Config {
	ativo: boolean;
	categorias_calls_publicas: string[];
	cargos_perms_invadir: string[];
	limite_call_padrao: number;
	intervalo_limpeza_min: number;
}

interface Categoria extends CanalOpcao {
	canais_voz: number;
}

interface CallAtiva {
	id: string;
	nome: string;
	dono: string;
	dono_avatar: string | null;
	membros: number;
	limite: number;
	trancada: boolean;
	permitidos: number;
	bloqueados: number;
	status: string;
	desde: string;
}

interface Estatisticas {
	canais_gerenciados: number;
	calls_ativas: number;
	trancadas: number;
	pessoas_em_call: number;
}

const PRESETS_LIMPEZA = [
	{ label: "Desligado", valor: 0 },
	{ label: "15 min", valor: 15 },
	{ label: "30 min", valor: 30 },
	{ label: "1 hora", valor: 60 },
	{ label: "6 horas", valor: 360 },
];

function tempoDesde(data: string) {
	const min = Math.max(0, Math.floor((Date.now() - new Date(data).getTime()) / 60000));
	if (min < 1) return "agora";
	if (min < 60) return `${min} min`;
	const h = Math.floor(min / 60);
	return h < 24 ? `${h}h ${min % 60}min` : `${Math.floor(h / 24)}d ${h % 24}h`;
}

export default function CallControlPage() {
	const { toast } = useToast();
	const [carregando, setCarregando] = useState(true);
	const [salvando, setSalvando] = useState(false);
	const [atualizando, setAtualizando] = useState(false);
	const [config, setConfig] = useState<Config | null>(null);
	const [original, setOriginal] = useState<Config | null>(null);
	const [cargos, setCargos] = useState<CargoOpcao[]>([]);
	const [categorias, setCategorias] = useState<Categoria[]>([]);
	const [calls, setCalls] = useState<CallAtiva[]>([]);
	const [stats, setStats] = useState<Estatisticas | null>(null);

	const aplicar = (res: any, sobrescreverConfig = true) => {
		if (sobrescreverConfig) {
			setConfig(res.config);
			setOriginal(res.config);
		}
		setCargos(res.cargos || []);
		setCategorias(res.categorias || []);
		setCalls(res.calls || []);
		setStats(res.estatisticas || null);
	};

	const carregar = async (sobrescreverConfig = true) => {
		const res = await api.get("/api/callcontrol/config");
		if (!res?.sucesso) throw new Error(res?.erro || "Falha ao carregar");
		aplicar(res, sobrescreverConfig);
	};

	useEffect(() => {
		carregar()
			.catch((e: any) =>
				toast({ title: "Erro ao carregar", description: e?.message, variant: "destructive" })
			)
			.finally(() => setCarregando(false));
	}, []);

	const cargoPorId = useMemo(() => new Map(cargos.map((c) => [c.id, c])), [cargos]);
	const categoriaPorId = useMemo(() => new Map(categorias.map((c) => [c.id, c])), [categorias]);

	if (carregando || !config || !original) {
		return (
			<Carregando />
		);
	}

	const alterado = JSON.stringify(config) !== JSON.stringify(original);
	const set = (parcial: Partial<Config>) => setConfig((c) => (c ? { ...c, ...parcial } : c));

	const salvar = async () => {
		try {
			setSalvando(true);
			const res = await api.put("/api/callcontrol/config", config);
			if (!res?.sucesso) throw new Error(res?.erro || "Falha ao salvar");
			aplicar(res);
			toast({ title: "Salvo!", description: "O Call Control já está usando a nova configuração." });
		} catch (e: any) {
			toast({ title: "Erro ao salvar", description: e?.message, variant: "destructive" });
		} finally {
			setSalvando(false);
		}
	};

	const atualizarCalls = async () => {
		try {
			setAtualizando(true);
			await carregar(false);
		} catch (e: any) {
			toast({ title: "Erro ao atualizar", description: e?.message, variant: "destructive" });
		} finally {
			setAtualizando(false);
		}
	};

	const semCategorias = config.categorias_calls_publicas.length === 0;

	return (
		<div className={cn("relative space-y-6 p-4 md:p-6", alterado && "pb-24")}>
			<PageHeader
				eyebrow="Canais e calls"
				title="Call Control"
				description="Cada call das categorias escolhidas ganha um dono e um painel para trancar, limitar, expulsar e bloquear."
				icon={Headphones}
				actions={<StatusPill active={original.ativo} activeLabel="Sistema ativo" inactiveLabel="Sistema desligado" />}
			/>

			<UnsavedChangesAlert
				show={alterado}
				onSave={salvar}
				onDiscard={() => setConfig(original)}
				loading={salvando}
			/>

			{stats && (
				<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
					<StatTile icon={Volume2} label="Calls gerenciadas" value={stats.canais_gerenciados} />
					<StatTile icon={Headphones} label="Calls ativas" value={stats.calls_ativas} />
					<StatTile icon={Lock} label="Trancadas" value={stats.trancadas} tone="amber" />
					<StatTile icon={Users} label="Pessoas em call" value={stats.pessoas_em_call} tone="muted" />
				</div>
			)}

			<div className="grid gap-6 lg:grid-cols-2">
				<Section label="Funcionamento">
					<GlassPanel
						title="Calls gerenciadas"
						description="Onde o sistema funciona."
						icon={FolderOpen}
						bodyClassName="space-y-4"
					>
						<SettingRow
							label="Ativar Call Control"
							description="Quando ativo, o primeiro a entrar numa call vazia vira o dono e recebe o painel."
						>
							<Switch checked={config.ativo} onCheckedChange={(v) => set({ ativo: v })} />
						</SettingRow>

						<Campo
							label="Categorias"
							ajuda="Todas as calls de voz dentro destas categorias passam a ter dono e painel."
						>
							<ChannelPicker
								canais={categorias}
								selecionados={config.categorias_calls_publicas}
								onChange={(ids) => set({ categorias_calls_publicas: ids })}
								placeholder="Escolher categorias"
							/>
							{config.categorias_calls_publicas.length > 0 && (
								<div className="flex flex-wrap gap-1.5">
									{config.categorias_calls_publicas.map((id) => {
										const cat = categoriaPorId.get(id);
										return (
											<span key={id} className="inline-flex items-center gap-1.5">
												<ChannelChip
													canal={cat}
													onRemove={() =>
														set({
															categorias_calls_publicas: config.categorias_calls_publicas.filter(
																(c) => c !== id
															),
														})
													}
												/>
												{cat && (
													<span className="font-mono text-[11px] text-muted-foreground">
														{cat.canais_voz} {cat.canais_voz === 1 ? "call" : "calls"}
													</span>
												)}
											</span>
										);
									})}
								</div>
							)}
						</Campo>

						{config.ativo && semCategorias && (
							<p className="border border-forte bg-background px-3 py-2 text-xs">
								O sistema está ativo, mas nenhuma categoria foi escolhida. Nada vai acontecer até você escolher uma.
							</p>
						)}
					</GlassPanel>
				</Section>

				<Section label="Regras">
					<GlassPanel
						title="Padrões e limpeza"
						description="Como as calls se comportam."
						icon={Brush}
						bodyClassName="space-y-5"
					>
						<Campo
							label="Limite padrão"
							ajuda="Aplicado quando a call esvazia ou muda de dono. 0 = sem limite."
						>
							<CampoNumero className="w-36" min={0} max={99} valor={config.limite_call_padrao} onChange={(limite_call_padrao) => set({ limite_call_padrao })} />
						</Campo>

						<Campo
							label="Limpeza automática do chat"
							ajuda="De tempos em tempos o chat da call é apagado e fica só o painel do bot."
						>
							<div className="flex flex-wrap items-center gap-2">
								{PRESETS_LIMPEZA.map((p) => (
									<Button
										key={p.valor}
										type="button"
										size="sm"
										variant={config.intervalo_limpeza_min === p.valor ? "default" : "outline"}
										onClick={() => set({ intervalo_limpeza_min: p.valor })}
									>
										{p.label}
									</Button>
								))}
								<div className="flex items-center gap-2">
									<CampoNumero className="h-9 w-40" sufixo="min" min={0} max={1440} valor={config.intervalo_limpeza_min} onChange={(intervalo_limpeza_min) => set({ intervalo_limpeza_min })} />
								</div>
							</div>
						</Campo>

						<Campo
							label="Cargos de staff"
							ajuda="Entram em calls trancadas, ignoram bloqueios e não podem ser expulsos pelo dono."
						>
							<RolePicker
								cargos={cargos}
								selecionados={config.cargos_perms_invadir}
								onChange={(ids) => set({ cargos_perms_invadir: ids })}
								placeholder="Escolher cargos"
								paraDar={false}
							/>
							{config.cargos_perms_invadir.length > 0 && (
								<div className="flex flex-wrap gap-1.5">
									{config.cargos_perms_invadir.map((id) => (
										<RoleChip
											key={id}
											cargo={cargoPorId.get(id)}
											onRemove={() =>
												set({ cargos_perms_invadir: config.cargos_perms_invadir.filter((c) => c !== id) })
											}
										/>
									))}
								</div>
							)}
						</Campo>
					</GlassPanel>
				</Section>
			</div>

			<Section label="Agora">
				<GlassPanel
					title="Calls ativas"
					description="Calls com gente dentro neste momento."
					icon={Headphones}
					action={
						<Button variant="outline" size="sm" onClick={atualizarCalls} disabled={atualizando}>
							<RefreshCw className={cn("mr-2 h-4 w-4", atualizando && "animate-spin")} />
							Atualizar
						</Button>
					}
					bodyClassName={calls.length ? "p-0" : undefined}
				>
					{calls.length === 0 ? (
						<EmptyState
							icon={Volume2}
							title="Nenhuma call ativa"
							description="Quando alguém entrar numa call gerenciada, ela aparece aqui."
						/>
					) : (
						<div className="divide-y divide-border">
							{calls.map((call) => (
								<div key={call.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
									<div className="flex min-w-0 flex-1 items-center gap-3">
										<FotoUsuario src={call.dono_avatar} className="h-9 w-9" />
										<div className="min-w-0">
											<p className="truncate text-sm font-medium">
												{call.nome}
												{call.status && (
													<span className="text-muted-foreground"> · {call.status}</span>
												)}
											</p>
											<p className="truncate text-xs text-muted-foreground">
												Dono: {call.dono} · há <span className="font-mono">{tempoDesde(call.desde)}</span>
											</p>
										</div>
									</div>
									<div className="flex flex-wrap items-center gap-2 font-mono text-xs">
										<span
											className={cn(
												"inline-flex items-center gap-1.5 border px-2.5 py-1",
												call.trancada ? "border-forte text-foreground" : "border-border text-muted-foreground"
											)}
										>
											{call.trancada ? <Lock className="h-3 w-3" /> : <LockOpen className="h-3 w-3" />}
											{call.trancada ? "Trancada" : "Aberta"}
										</span>
										<span className="inline-flex items-center gap-1.5 border border-border px-2.5 py-1 text-muted-foreground">
											<Users className="h-3 w-3" />
											{call.membros}
											{call.limite ? `/${call.limite}` : ""}
										</span>
										{call.permitidos > 0 && (
											<span className="inline-flex items-center gap-1.5 border border-border px-2.5 py-1 text-muted-foreground" title="Permitidos">
												<ShieldCheck className="h-3 w-3" />
												{call.permitidos}
											</span>
										)}
										{call.bloqueados > 0 && (
											<span className="inline-flex items-center gap-1.5 border border-forte px-2.5 py-1" title="Bloqueados">
												<Ban className="h-3 w-3" />
												{call.bloqueados}
											</span>
										)}
									</div>
								</div>
							))}
						</div>
					)}
				</GlassPanel>
			</Section>
		</div>
	);
}
