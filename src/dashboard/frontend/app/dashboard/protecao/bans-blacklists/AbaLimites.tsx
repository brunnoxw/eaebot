"use client";

import { useState } from "react";
import {
	Ban,
	Crown,
	FileDown,
	FileText,
	Gavel,
	History,
	Infinity as InfinityIcon,
	Loader2,
	RotateCcw,
	Search,
	ShieldOff,
	Timer,
	Trophy,
	UserMinus,
	Users,
} from "lucide-react";
import { Campo, Carregando, EmptyState, FotoUsuario, GlassPanel, Section, SettingRow, StatTile } from "@/components/dash-ui";
import type { CargoOpcao } from "@/components/seletores";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { Opcoes, Selo } from "./componentes";
import { CargosComLimite, RenovaACada } from "./LimitePorCargo";
import {
	PERIODOS,
	quando,
	dataHora,
	type Ciclo,
	type ConfigLimites,
	type Estatisticas,
	type ItemRanking,
	type Periodo,
	type PunicaoExcesso,
	type Resets,
} from "./tipos";
import { CampoNumero } from "@/components/CampoNumero";

const PUNICOES: { valor: PunicaoExcesso; label: string; icone: typeof Ban }[] = [
	{ valor: "nenhuma", label: "Só desfazer", icone: RotateCcw },
	{ valor: "remover_cargos", label: "Remover cargos", icone: UserMinus },
	{ valor: "castigo", label: "Castigo", icone: Timer },
];

function Medalha({ posicao }: { posicao: number }) {
	return (
		<span
			className={cn(
				"numero flex h-7 min-w-7 shrink-0 items-center justify-center border px-1 text-xs",
				posicao === 1
					? "border-primary bg-primary text-primary-foreground"
					: posicao <= 3
						? "border-forte text-foreground"
						: "border-border text-muted-foreground"
			)}
		>
			{posicao}
		</span>
	);
}

function UsoDoLimite({ item }: { item: ItemRanking }) {
	const c = item.ciclo;
	if (c.ilimitado) return <Selo tom="amber"><InfinityIcon className="h-3 w-3" /> sem limite</Selo>;
	if (c.sem_cargo) return <Selo tom="muted"><ShieldOff className="h-3 w-3" /> sem cargo</Selo>;
	const limite = c.limite || 0;
	const pct = limite ? Math.min(100, (c.usados / limite) * 100) : 100;
	const cheio = c.usados >= limite;
	return (
		<div className="flex w-36 items-center gap-2">
			<div className="h-2 flex-1 border border-forte">
				<div className={cn("h-full", cheio ? "bg-destructive" : "bg-primary")} style={{ width: `${pct}%` }} />
			</div>
			<span className={cn("numero min-w-10 text-right text-xs", cheio ? "text-destructive" : "text-muted-foreground")}>
				{c.usados}/{limite}
			</span>
		</div>
	);
}

export function AbaLimites({
	limites,
	setLimites,
	cargos,
	ciclo,
	ranking,
	estatisticas,
	resets,
	periodo,
	setPeriodo,
	carregandoRanking,
	limiteInfinito,
	onResetarUsuario,
	onResetarTodos,
	onRelatorio,
	gerandoRelatorio,
	onVerBans,
}: {
	limites: ConfigLimites;
	setLimites: (l: ConfigLimites) => void;
	cargos: CargoOpcao[];
	ciclo: Ciclo;
	ranking: ItemRanking[];
	estatisticas: Estatisticas;
	resets: Resets;
	periodo: Periodo;
	setPeriodo: (p: Periodo) => void;
	carregandoRanking: boolean;
	limiteInfinito: boolean;
	onResetarUsuario: (item: ItemRanking) => void;
	onResetarTodos: () => void;
	onRelatorio: (tipo: "resumido" | "completo") => void;
	gerandoRelatorio: string | null;
	onVerBans: (item: ItemRanking) => void;
}) {
	const [busca, setBusca] = useState("");
	const set = (parcial: Partial<ConfigLimites>) => setLimites({ ...limites, ...parcial });
	const filtrados = busca.trim()
		? ranking.filter((r) =>
				[r.usuario.nome, r.usuario.username, r.usuario.id].some((t) => t?.toLowerCase().includes(busca.trim().toLowerCase()))
			)
		: ranking;

	return (
		<div className="space-y-6">
			<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
				<StatTile icon={Gavel} label="Bans no período" value={estatisticas.total} />
				<StatTile icon={Users} label="Staff no limite" value={estatisticas.no_limite} tone="amber" />
				<StatTile icon={Ban} label="Bans bloqueados" value={estatisticas.bloqueados} tone="amber" />
				<StatTile icon={RotateCcw} label="Resets no período" value={resets.total} tone="muted" />
			</div>

			<div className="grid gap-6 xl:grid-cols-5">
				<Section label="Ranking" className="xl:col-span-3">
					<GlassPanel
						title="Quem mais baniu"
						description={`${estatisticas.pelo_comando} pelo comando · ${estatisticas.pelo_discord} pelo Discord · ${estatisticas.desbanidos} desbanidos depois`}
						icon={Trophy}
						className="min-w-0"
						bodyClassName="p-0"
					>
						<div className="flex flex-wrap items-center gap-2 border-b border-border px-5 py-3">
							<span className="rotulo mr-auto text-muted-foreground">Relatório</span>
							<Button
								size="sm"
								variant="outline"
								disabled={!!gerandoRelatorio}
								onClick={() => onRelatorio("resumido")}
								title="Configuração, números, resets e ranking"
							>
								{gerandoRelatorio === "resumido" ? (
									<Loader2 className="mr-2 h-4 w-4 animate-spin" />
								) : (
									<FileText className="mr-2 h-4 w-4" />
								)}
								Resumido
							</Button>
							<Button
								size="sm"
								variant="outline"
								disabled={!!gerandoRelatorio}
								onClick={() => onRelatorio("completo")}
								title="Tudo do resumido + cada ban, histórico de resets e bans por staff"
							>
								{gerandoRelatorio === "completo" ? (
									<Loader2 className="mr-2 h-4 w-4 animate-spin" />
								) : (
									<FileDown className="mr-2 h-4 w-4" />
								)}
								Completo
							</Button>
						</div>
						<div className="flex flex-col gap-2 border-b border-border px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
							<Opcoes opcoes={PERIODOS} valor={periodo} onChange={setPeriodo} tamanho="xs" />
							<div className="relative sm:w-56">
								<Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
								<Input className="h-9 pl-9" placeholder="Buscar staff" value={busca} onChange={(e) => setBusca(e.target.value)} />
							</div>
						</div>

						{carregandoRanking ? (
							<Carregando className="min-h-0 py-12" />
						) : filtrados.length === 0 ? (
							<div className="p-5">
								<EmptyState
									icon={Trophy}
									title={busca ? "Ninguém com esse nome" : "Ninguém baniu no período"}
									description="Bans pelo comando e pelo próprio Discord entram aqui."
								/>
							</div>
						) : (
							<div className="divide-y divide-border">
								{filtrados.map((item) => (
									<div key={item.usuario.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
										<div className="flex min-w-0 flex-1 items-center gap-3">
											<Medalha posicao={item.posicao} />
											<FotoUsuario src={item.usuario.avatar} className="h-9 w-9" />
											<div className="min-w-0">
												<p className="flex items-center gap-2 truncate text-sm font-medium">
													<span className="truncate">{item.usuario.nome}</span>
													{!item.no_servidor && <Selo>saiu</Selo>}
												</p>
												<p className="truncate text-xs text-muted-foreground">
													{item.ciclo.cargo ? (
														<span style={{ color: item.ciclo.cargo.cor !== "#000000" ? item.ciclo.cargo.cor : undefined }}>
															{item.ciclo.cargo.nome}
														</span>
													) : (
														"sem cargo de limite"
													)}{" "}
													· último {quando(item.ultimo)}
													{item.resets > 0 && ` · zerado ${item.resets}x`}
												</p>
											</div>
										</div>
										<div className="flex flex-wrap items-center gap-3">
											<div className="text-right">
												<p className="numero text-lg leading-none">{item.total}</p>
												<p className="rotulo text-muted-foreground">bans</p>
											</div>
											<UsoDoLimite item={item} />
											<div className="flex items-center">
												<Button
													size="icon"
													variant="ghost"
													className="h-8 w-8"
													title="Ver os bans dessa pessoa"
													onClick={() => onVerBans(item)}
												>
													<History className="h-4 w-4" />
												</Button>
												<Button
													size="icon"
													variant="ghost"
													className="h-8 w-8"
													title="Zerar o limite dessa pessoa"
													disabled={item.ciclo.usados === 0}
													onClick={() => onResetarUsuario(item)}
												>
													<RotateCcw className="h-4 w-4" />
												</Button>
											</div>
										</div>
									</div>
								))}
							</div>
						)}
					</GlassPanel>
				</Section>

				<div className="space-y-6 xl:col-span-2">
					<Section label="Limites por cargo">
						<GlassPanel
							title="Quantos bans cada cargo pode fazer"
							description="Por ciclo. Quem tem vários cargos fica com o maior limite; sem cargo daqui, não bane."
							icon={Crown}
							bodyClassName="space-y-3"
						>
							{limiteInfinito && (
								<p className="border border-forte bg-background px-3 py-2 text-xs">
									“Limite infinito” está ligado na aba Sistema: os cargos daqui podem banir sem limite.
								</p>
							)}
							<CargosComLimite
								cargos={cargos}
								valor={limites.cargos}
								onChange={(v) => set({ cargos: v })}
								unidade="bans"
								vazio="Sem cargos aqui, só o dono do servidor consegue banir."
							/>
						</GlassPanel>
					</Section>

					<Section label="Ciclo">
						<GlassPanel
							title="Renovação do limite"
							description={
								ciclo.fim
									? `Ciclo atual desde ${dataHora(ciclo.inicio)} · renova ${quando(ciclo.fim)}`
									: `Contando desde ${dataHora(ciclo.inicio)} · não renova sozinho`
							}
							icon={RotateCcw}
							bodyClassName="space-y-3"
							action={
								<Button size="sm" variant="outline" onClick={onResetarTodos}>
									Zerar todos
								</Button>
							}
						>
							<Campo caixa label="Renova a cada" ajuda="Quando renova, todo mundo volta para 0.">
								<RenovaACada dias={limites.dias_reset} onChange={(v) => set({ dias_reset: v })} />
							</Campo>
						</GlassPanel>
					</Section>

					<Section label="Bans pelo Discord">
						<GlassPanel
							title="Botão direito → Banir"
							description="Bans feitos direto no Discord, sem o comando."
							icon={ShieldOff}
							bodyClassName="space-y-3"
						>
							<SettingRow label="Contar no limite" description="Esses bans entram no ranking e gastam o limite.">
								<Switch
									checked={limites.bans_manuais.contar}
									onCheckedChange={(v) => set({ bans_manuais: { ...limites.bans_manuais, contar: v } })}
								/>
							</SettingRow>
							<SettingRow
								label="Desfazer acima do limite"
								description="Sem cargo de limite ou já no limite: o bot desbane na hora e avisa a pessoa."
							>
								<Switch
									disabled={!limites.bans_manuais.contar}
									checked={limites.bans_manuais.contar && limites.bans_manuais.bloquear}
									onCheckedChange={(v) => set({ bans_manuais: { ...limites.bans_manuais, bloquear: v } })}
								/>
							</SettingRow>
							{limites.bans_manuais.contar && limites.bans_manuais.bloquear && (
								<Campo caixa label="E quem tentou banir">
									<div role="radiogroup" className="grid grid-cols-3 gap-px">
										{PUNICOES.map((p) => {
											const ativo = limites.punicao_excesso.tipo === p.valor;
											return (
												<button
													key={p.valor}
													type="button"
													role="radio"
													aria-checked={ativo}
													onClick={() => set({ punicao_excesso: { ...limites.punicao_excesso, tipo: p.valor } })}
													className={cn(
														"flex flex-col items-center gap-1.5 border p-3 text-center text-xs font-medium transition-colors",
														ativo
															? "border-primary bg-primary text-primary-foreground"
															: "border-border text-muted-foreground hover:border-forte hover:text-foreground"
													)}
												>
													<p.icone className="h-4 w-4" />
													{p.label}
												</button>
											);
										})}
									</div>
									{limites.punicao_excesso.tipo === "castigo" && (
										<div className="flex items-center gap-2 pt-1">
											<CampoNumero
												valor={limites.punicao_excesso.castigo_minutos}
												min={1}
												max={40320}
												className="h-8 w-24"
												onChange={(v) => set({
														punicao_excesso: {
															...limites.punicao_excesso,
															castigo_minutos: v,
														},
													})}
											/>
											<span className="text-xs text-muted-foreground">minutos de castigo</span>
										</div>
									)}
								</Campo>
							)}
						</GlassPanel>
					</Section>
				</div>
			</div>
		</div>
	);
}
