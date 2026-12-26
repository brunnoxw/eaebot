"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import {
	Area,
	AreaChart,
	Bar,
	BarChart,
	CartesianGrid,
	Cell,
	XAxis,
	YAxis,
} from "recharts";
import {
	Activity,
	AlertTriangle,
	ArrowUpRight,
	Bot,
	CalendarDays,
	Clock,
	Cpu,
	Gauge,
	Hash,
	Headphones,
	LayoutDashboard,
	RefreshCw,
	ScrollText,
	Shield,
	Smile,
	Sparkles,
	Ticket,
	Trophy,
	Users,
	Wifi,
	type LucideIcon,
} from "lucide-react";
import api from "@/lib/api";
import { cn } from "@/lib/utils";
import { AcoesRapidas, type AcoesDisponiveis } from "@/components/home/AcoesRapidas";
import { confirmar } from "@/components/Confirmar";
import { BarrasPorDia } from "@/components/graficos/BarrasPorDia";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, GlassPanel, Section, StatusPill } from "@/components/dash-ui";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import {
	ChartContainer,
	ChartTooltip,
	ChartTooltipContent,
	type ChartConfig,
} from "@/components/ui/chart";

type Tom = "primary" | "amber" | "destructive" | "muted";
type Periodo = "24h" | "7d" | "30d";

interface ItemAtividade {
	id: string;
	titulo: string;
	tom: Tom;
	alvo: string | null;
	autor: { nome: string; avatar: string; bot: boolean } | null;
	motivo: string | null;
	data: number;
}

interface Resumo {
	geradoEm: number;
	servidor: {
		id: string;
		nome: string;
		icone: string | null;
		banner: string | null;
		criadoEm: number;
		membros: number;
		online: number | null;
		emCall: number;
		canais: { total: number; texto: number; voz: number; categorias: number };
		cargos: number;
		emojis: number;
		boosts: number;
		nivelBoost: number;
	};
	bot: {
		nome: string;
		avatar: string | null;
		pronto: boolean;
		ping: number;
		uptimeMs: number;
		prontoDesde: string | null;
		memoriaMb: number;
		servidores: number;
	};
	sistemas: { id: string; nome: string; grupo: string; href: string; ativo: boolean; alternavel: boolean; detalhe: string }[];
	pendencias: { total: number; texto: string; href: string }[];
	tickets: null | { abertos: number; sem_atendente: number; por_dia: { dia: string; tickets: number }[] };
	tempocall: null | { por_dia: { dia: string; horas: number }[] };
	acoes: AcoesDisponiveis;
	atividade: null | {
		disponivel: boolean;
		itens: ItemAtividade[];
		porHora: { t: number; acoes: number }[];
		porTipo: { tipo: string; total: number }[];
		analisadas: number;
	};
	rankingCall:
		| null
		| {
				id: string;
				nome: string;
				avatar: string | null;
				tempoMs: number;
				emCall: boolean;
		  }[];
}

interface PontoHistorico {
	t: number;
	membros: number;
	online: number | null;
	emCall: number;
}

const INTERVALO_RESUMO_MS = 30_000;
const INTERVALO_HISTORICO_MS = 120_000;

const numero = new Intl.NumberFormat("pt-BR");
const compacto = new Intl.NumberFormat("pt-BR", {
	notation: "compact",
	maximumFractionDigits: 1,
});
const relativo = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });

function tempoRelativo(ts: number, agora = Date.now()) {
	const seg = Math.round((ts - agora) / 1000);
	const abs = Math.abs(seg);
	if (abs < 45) return "agora";
	if (abs < 3600) return relativo.format(Math.round(seg / 60), "minute");
	if (abs < 86400) return relativo.format(Math.round(seg / 3600), "hour");
	return relativo.format(Math.round(seg / 86400), "day");
}

function duracao(ms: number, comSegundos = false) {
	const total = Math.max(0, Math.floor(ms / 1000));
	const d = Math.floor(total / 86400);
	const h = Math.floor((total % 86400) / 3600);
	const m = Math.floor((total % 3600) / 60);
	const s = total % 60;
	const partes: string[] = [];
	if (d) partes.push(`${d}d`);
	if (d || h) partes.push(`${h}h`);
	partes.push(`${m}m`);
	if (comSegundos && !d) partes.push(`${String(s).padStart(2, "0")}s`);
	return partes.join(" ");
}

function rotuloEixo(t: number, periodo: Periodo) {
	const d = new Date(t);
	if (periodo === "24h") return `${String(d.getHours()).padStart(2, "0")}h`;
	return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

function rotuloTooltip(t: number, periodo: Periodo) {
	const d = new Date(t);
	return periodo === "30d"
		? d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })
		: d.toLocaleString("pt-BR", {
				day: "2-digit",
				month: "short",
				hour: "2-digit",
				minute: "2-digit",
			});
}

const TONS: Record<Tom, string> = {
	primary: "bg-primary",
	amber: "border border-primary",
	destructive: "bg-destructive",
	muted: "bg-forte",
};

function usePolling<T>(carregar: () => Promise<T>, intervalo: number) {
	const [dados, setDados] = useState<T | null>(null);
	const [erro, setErro] = useState<string | null>(null);
	const [carregando, setCarregando] = useState(true);
	const [atualizando, setAtualizando] = useState(false);
	const carregarRef = useRef(carregar);
	carregarRef.current = carregar;
	const sequencia = useRef(0);

	const atualizar = useCallback(async () => {
		const meu = ++sequencia.current;
		setAtualizando(true);
		try {
			const novo = await carregarRef.current();
			if (meu !== sequencia.current) return;
			setDados(novo);
			setErro(null);
		} catch (e) {
			if (meu !== sequencia.current) return;
			setErro(e instanceof Error ? e.message : "Erro ao carregar dados");
		} finally {
			if (meu === sequencia.current) {
				setCarregando(false);
				setAtualizando(false);
			}
		}
	}, []);

	useEffect(() => {
		atualizar();
		const id = setInterval(() => {
			if (document.visibilityState === "visible") atualizar();
		}, intervalo);
		const aoVoltar = () => {
			if (document.visibilityState === "visible") atualizar();
		};
		document.addEventListener("visibilitychange", aoVoltar);
		return () => {
			clearInterval(id);
			document.removeEventListener("visibilitychange", aoVoltar);
		};
	}, [atualizar, intervalo]);

	return { dados, erro, carregando, atualizando, atualizar };
}

function useAgora(intervalo = 1000) {
	const [agora, setAgora] = useState(() => Date.now());
	useEffect(() => {
		const id = setInterval(() => setAgora(Date.now()), intervalo);
		return () => clearInterval(id);
	}, [intervalo]);
	return agora;
}

export default function Dashboard() {
	const [periodo, setPeriodo] = useState<Periodo>("24h");

	const resumo = usePolling<Resumo>(
		useCallback(async () => {
			const res = await api.get("/api/dashboard/resumo");
			if (!res?.success) throw new Error(res?.message || "Resposta inválida");
			return res.data as Resumo;
		}, []),
		INTERVALO_RESUMO_MS,
	);

	const carregarHistorico = useCallback(async () => {
		const res = await api.get(`/api/dashboard/historico?periodo=${periodo}`);
		if (!res?.success) throw new Error(res?.message || "Resposta inválida");
		return res.data.serie as PontoHistorico[];
	}, [periodo]);
	const historico = usePolling<PontoHistorico[]>(
		carregarHistorico,
		INTERVALO_HISTORICO_MS,
	);
	const { atualizar: atualizarHistorico } = historico;
	const periodoInicial = useRef(periodo);
	useEffect(() => {
		if (periodo === periodoInicial.current) return;
		periodoInicial.current = periodo;
		atualizarHistorico();
	}, [periodo, atualizarHistorico]);

	const d = resumo.dados;

	return (
		<div className="relative min-h-full w-full min-w-0">
			<div className="w-full min-w-0 space-y-6 p-4 md:p-6">
				<PageHeader
					eyebrow="Visão geral"
					title={d ? d.servidor.nome : "Dashboard"}
					description="Tudo o que está acontecendo no seu servidor, em tempo real."
					icon={LayoutDashboard}
					actions={
						<>
							<IndicadorAoVivo
								geradoEm={d?.geradoEm}
								erro={!!resumo.erro && !!d}
							/>
							<Button
								variant="outline"
								size="sm"
								className="gap-2"
								onClick={() => {
									resumo.atualizar();
									historico.atualizar();
								}}
								disabled={resumo.atualizando}
								aria-label="Atualizar dados"
							>
								<RefreshCw
									className={cn("h-4 w-4", resumo.atualizando && "animate-spin")}
								/>
								<span className="hidden sm:inline">Atualizar</span>
							</Button>
						</>
					}
				/>

				{resumo.carregando && !d ? (
					<EsqueletoPagina />
				) : !d ? (
					<EmptyState
						icon={AlertTriangle}
						title="Não foi possível carregar o painel"
						description={resumo.erro || "Tente novamente em alguns instantes."}
						action={
							<Button onClick={resumo.atualizar} className="gap-2">
								<RefreshCw className="h-4 w-4" />
								Tentar de novo
							</Button>
						}
					/>
				) : (
					<Conteudo
						d={d}
						atualizar={resumo.atualizar}
						historico={historico.dados}
						historicoCarregando={historico.carregando}
						historicoErro={historico.erro}
						periodo={periodo}
						setPeriodo={setPeriodo}
					/>
				)}
			</div>
		</div>
	);
}

function Conteudo({
	d,
	atualizar,
	historico,
	historicoCarregando,
	historicoErro,
	periodo,
	setPeriodo,
}: {
	d: Resumo;
	atualizar: () => void;
	historico: PontoHistorico[] | null;
	historicoCarregando: boolean;
	historicoErro: string | null;
	periodo: Periodo;
	setPeriodo: (p: Periodo) => void;
}) {
	const s = d.servidor;
	const serie = historico ?? [];
	const pctOnline =
		s.online !== null && s.membros > 0 ? Math.round((s.online / s.membros) * 100) : null;
	const variacaoMembros =
		serie.length >= 2 ? s.membros - serie[0].membros : null;

	const media = (campo: "online" | "emCall") => {
		const v = serie.map((p) => p[campo]).filter((x): x is number => typeof x === "number");
		return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
	};
	const mediaCall = media("emCall");
	const horas = d.tempocall?.por_dia || [];
	const hoje = horas.at(-1)?.horas ?? 0;
	const ontem = horas.at(-2)?.horas ?? 0;
	const doisGraficos = !!d.tickets && !!d.tempocall;

	return (
		<>
			{d.pendencias.length > 0 && (
				<GlassPanel title="Precisa da sua atenção" icon={AlertTriangle} bodyClassName="flex flex-wrap gap-2 p-4">
					{d.pendencias.map((p) => (
						<Link key={p.texto} href={p.href} className="group flex items-center gap-2 border border-forte bg-background px-3 py-2 text-sm transition-colors hover:border-primary">
							<span className="numero">{p.total}</span>
							{p.texto}
							<ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-foreground" />
						</Link>
					))}
				</GlassPanel>
			)}

			<div className="grid grid-cols-2 gap-px border border-border bg-border md:grid-cols-3 xl:grid-cols-6">
				<Kpi
					icon={Users}
					label="Membros"
					valor={numero.format(s.membros)}
					sub={
						variacaoMembros !== null
							? `${variacaoMembros >= 0 ? "+" : ""}${numero.format(variacaoMembros)} em ${periodo}`
							: "Total no servidor"
					}
					subTom={variacaoMembros !== null && variacaoMembros < 0 ? "destructive" : "primary"}
					serie={serie.map((p) => p.membros)}
				/>
				<Kpi
					icon={Wifi}
					label="Online"
					valor={s.online !== null ? numero.format(s.online) : "—"}
					sub={pctOnline !== null ? `${pctOnline}% dos membros` : "Indisponível"}
					serie={serie.map((p) => p.online ?? 0)}
				/>
				<Kpi
					icon={Headphones}
					label="Em call"
					valor={numero.format(s.emCall)}
					sub={mediaCall !== null ? `Média de ${numero.format(mediaCall)} em ${periodo}` : "Membros em canais de voz"}
					serie={serie.map((p) => p.emCall)}
				/>
				{d.tickets ? (
					<Kpi
						icon={Ticket}
						label="Tickets"
						valor={numero.format(d.tickets.abertos)}
						sub={d.tickets.sem_atendente ? `${d.tickets.sem_atendente} sem atendente` : "Todos atendidos"}
						serie={d.tickets.por_dia.map((x) => x.tickets)}
					/>
				) : (
					<Kpi
					icon={Hash}
					label="Canais"
					valor={numero.format(s.canais.total)}
					sub={`${s.canais.texto} texto · ${s.canais.voz} voz`}
				/>
				)}
				{d.tempocall ? (
					<Kpi
						icon={Clock}
						label="Horas hoje"
						valor={`${numero.format(hoje)}h`}
						sub={`Em call · ontem ${numero.format(ontem)}h`}
						serie={horas.map((x) => x.horas)}
					/>
				) : (
					<Kpi
					icon={Shield}
					label="Cargos"
					valor={numero.format(s.cargos)}
					sub={`${numero.format(s.emojis)} emojis`}
				/>
				)}
				<Kpi
					icon={Sparkles}
					label="Boosts"
					valor={numero.format(s.boosts)}
					sub={s.nivelBoost ? `Nível ${s.nivelBoost}` : "Sem nível"}
				/>
			</div>

			<AcoesRapidas acoes={d.acoes} aoMudar={atualizar} />

			<div className="grid min-w-0 gap-6 lg:grid-cols-3">
				<GraficoPresenca
					className="lg:col-span-2"
					serie={serie}
					carregando={historicoCarregando && !historico}
					erro={historicoErro}
					periodo={periodo}
					setPeriodo={setPeriodo}
				/>
				<SaudeBot d={d} />
			</div>

			{(d.tickets || d.tempocall) && (
				<div className={cn("grid min-w-0 gap-6", doisGraficos && "lg:grid-cols-2")}>
					{d.tempocall && (
						<GlassPanel className="min-w-0" title="Horas em call por dia" description="Soma de todos os membros, 14 dias" icon={Headphones} action={<VerTudo href="/dashboard/staff/tempocall" />}>
							<BarrasPorDia dados={d.tempocall.por_dia} campo="horas" rotulo="Horas" unidade="h" />
						</GlassPanel>
					)}
					{d.tickets && (
						<GlassPanel className="min-w-0" title="Tickets abertos por dia" description="Últimos 14 dias" icon={Ticket} action={<VerTudo href="/dashboard/outros/tickets" />}>
							<BarrasPorDia dados={d.tickets.por_dia} campo="tickets" rotulo="Tickets" />
						</GlassPanel>
					)}
				</div>
			)}

			{d.atividade &&
				(d.atividade.disponivel ? (
					<div className="grid min-w-0 gap-6 lg:grid-cols-3">
						<GraficoAtividade className="lg:col-span-2" atividade={d.atividade} />
						<TiposAcao atividade={d.atividade} />
					</div>
				) : (
					<GlassPanel title="Atividade do servidor" icon={Activity}>
						<EmptyState
							icon={AlertTriangle}
							title="Registro de auditoria indisponível"
							description="O bot precisa da permissão “Ver registro de auditoria” no servidor para mostrar a atividade."
						/>
					</GlassPanel>
				))}

			<div className="grid min-w-0 gap-6 lg:grid-cols-3">
				{d.atividade?.disponivel && (
					<UltimasLogs className="lg:col-span-2" itens={d.atividade.itens} />
				)}
				<div
					className={cn(
						"grid min-w-0 gap-6",
						d.atividade?.disponivel
							? "content-start"
							: "lg:col-span-3 lg:grid-cols-2",
					)}
				>
					{d.rankingCall && <RankingCall ranking={d.rankingCall} />}
					<CardServidor d={d} />
				</div>
			</div>

			<Sistemas sistemas={d.sistemas} atualizar={atualizar} />
		</>
	);
}

function VerTudo({ href, texto = "Ver tudo" }: { href: string; texto?: string }) {
	return (
		<Button asChild variant="ghost" size="sm" className="h-8 gap-1 text-xs">
			<Link href={href}>
				{texto} <ArrowUpRight className="h-3.5 w-3.5" />
			</Link>
		</Button>
	);
}

function IndicadorAoVivo({ geradoEm, erro }: { geradoEm?: number; erro: boolean }) {
	const agora = useAgora();
	const seg = geradoEm ? Math.max(0, Math.round((agora - geradoEm) / 1000)) : null;
	return (
		<span
			className={cn(
				"rotulo inline-flex h-9 items-center gap-2 border px-3",
				erro
					? "border-destructive text-destructive"
					: "border-border text-foreground",
			)}
		>
			<span className="relative flex h-2 w-2">
				{!erro && (
					<span className="absolute inline-flex h-full w-full animate-ping bg-primary opacity-60" />
				)}
				<span
					className={cn(
						"relative inline-flex h-2 w-2",
						erro ? "bg-destructive" : "bg-primary",
					)}
				/>
			</span>
			{erro
				? "Falha ao atualizar"
				: seg === null
					? "Conectando…"
					: seg < 5
						? "Ao vivo"
						: `Atualizado há ${seg}s`}
		</span>
	);
}

function Kpi({
	icon: Icon,
	label,
	valor,
	sub,
	subTom = "muted",
	serie,
}: {
	icon: LucideIcon;
	label: string;
	valor: ReactNode;
	sub: string;
	subTom?: "primary" | "destructive" | "muted";
	serie?: number[];
}) {
	const temSerie = !!serie && serie.length >= 2;
	return (
		<div className="flex min-w-0 flex-col overflow-hidden bg-card p-4">
			<div className="flex items-center justify-between gap-2">
				<span className="truncate rotulo text-muted-foreground">
					{label}
				</span>
				<Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
			</div>
			<div className="mt-2 numero truncate text-2xl">
				{valor}
			</div>
			<div
				className={cn(
					"mt-0.5 truncate text-xs",
					subTom === "primary" && "text-foreground",
					subTom === "destructive" && "text-destructive",
					subTom === "muted" && "text-muted-foreground",
				)}
			>
				{sub}
			</div>
			{temSerie && <Sparkline valores={serie} />}
		</div>
	);
}

function Sparkline({ valores }: { valores: number[] }) {
	const dados = valores.map((v, i) => ({ i, v }));
	return (
		<div className="pointer-events-none -mx-4 -mb-4 mt-auto h-12 pt-2">
			<ChartContainer
				config={{ v: { label: "Valor", color: "oklch(var(--chart-1))" } }}
				className="aspect-auto h-full w-full"
			>
				<AreaChart data={dados} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
					<YAxis hide domain={["dataMin", "dataMax"]} />
					<Area
						type="monotone"
						dataKey="v"
						stroke="var(--color-v)"
						strokeWidth={1.5}
						fill="var(--color-v)"
						fillOpacity={0.1}
						isAnimationActive={false}
					/>
				</AreaChart>
			</ChartContainer>
		</div>
	);
}

const SERIES_PRESENCA = {
	online: { label: "Online", color: "oklch(var(--chart-1))" },
	emCall: { label: "Em call", color: "oklch(var(--chart-1))" },
	membros: { label: "Membros", color: "oklch(var(--chart-1))" },
} satisfies ChartConfig;
type SeriePresenca = keyof typeof SERIES_PRESENCA;

function Segmentado<T extends string>({
	opcoes,
	valor,
	onChange,
	rotulo,
}: {
	opcoes: { valor: T; rotulo: string }[];
	valor: T;
	onChange: (v: T) => void;
	rotulo: string;
}) {
	return (
		<fieldset className="inline-flex border border-border bg-background">
			<legend className="sr-only">{rotulo}</legend>
			{opcoes.map((o) => (
				<button
					key={o.valor}
					type="button"
					aria-pressed={valor === o.valor}
					onClick={() => onChange(o.valor)}
					className={cn(
						"px-3 py-2 text-xs font-medium transition-colors",
						valor === o.valor
							? "bg-primary text-primary-foreground"
							: "text-muted-foreground hover:text-foreground",
					)}
				>
					{o.rotulo}
				</button>
			))}
		</fieldset>
	);
}

function GraficoPresenca({
	serie,
	carregando,
	erro,
	periodo,
	setPeriodo,
	className,
}: {
	serie: PontoHistorico[];
	carregando: boolean;
	erro: string | null;
	periodo: Periodo;
	setPeriodo: (p: Periodo) => void;
	className?: string;
}) {
	const [metrica, setMetrica] = useState<SeriePresenca>("online");
	const id = "hachura-presenca";

	return (
		<GlassPanel
			className={cn("min-w-0", className)}
			title="Presença no servidor"
			description="Amostras a cada 10 minutos"
			icon={Activity}
			action={
				<Segmentado
					rotulo="Período"
					valor={periodo}
					onChange={setPeriodo}
					opcoes={[
						{ valor: "24h", rotulo: "24h" },
						{ valor: "7d", rotulo: "7d" },
						{ valor: "30d", rotulo: "30d" },
					]}
				/>
			}
		>
			<div className="mb-4 flex flex-wrap items-center gap-2">
				<Segmentado
					rotulo="Métrica"
					valor={metrica}
					onChange={setMetrica}
					opcoes={[
						{ valor: "online", rotulo: "Online" },
						{ valor: "emCall", rotulo: "Em call" },
						{ valor: "membros", rotulo: "Membros" },
					]}
				/>
			</div>
			{carregando ? (
				<Skeleton className="h-[260px] w-full bg-secondary" />
			) : erro && serie.length === 0 ? (
				<EmptyState
					className="h-[260px] p-6"
					icon={AlertTriangle}
					title="Não foi possível carregar o histórico"
					description={erro}
				/>
			) : serie.length < 2 ? (
				<EmptyState
					className="h-[260px] p-6"
					icon={Clock}
					title="Coletando dados"
					description="O bot grava uma amostra a cada 10 minutos. O gráfico aparece assim que houver pontos suficientes."
				/>
			) : (
				<ChartContainer
					config={SERIES_PRESENCA}
					className="aspect-auto h-[260px] w-full"
				>
					<AreaChart data={serie} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
						<defs>
							<pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
								<line y2="6" stroke={`var(--color-${metrica})`} strokeWidth="1.5" strokeOpacity={0.28} />
							</pattern>
						</defs>
						<CartesianGrid vertical={false} className="stroke-border" />
						<XAxis
							dataKey="t"
							type="number"
							scale="time"
							domain={["dataMin", "dataMax"]}
							tickFormatter={(t: number) => rotuloEixo(t, periodo)}
							tickLine={false}
							axisLine={false}
							minTickGap={24}
						/>
						<YAxis
							width={44}
							tickLine={false}
							axisLine={false}
							allowDecimals={false}
							domain={metrica === "membros" ? ["dataMin - 5", "dataMax + 5"] : [0, "auto"]}
							tickFormatter={(v: number) => compacto.format(v)}
						/>
						<ChartTooltip
							cursor={{ strokeDasharray: "3 3" }}
							content={
								<ChartTooltipContent
									indicator="line"
									labelFormatter={(_, p) =>
										p?.[0]?.payload?.t ? rotuloTooltip(p[0].payload.t, periodo) : ""
									}
								/>
							}
						/>
						<Area
							type="monotone"
							dataKey={metrica}
							stroke={`var(--color-${metrica})`}
							strokeWidth={2}
							fill={`url(#${id})`}
							connectNulls
							activeDot={{ r: 4, strokeWidth: 0 }}
							isAnimationActive={false}
						/>
					</AreaChart>
				</ChartContainer>
			)}
		</GlassPanel>
	);
}

function SaudeBot({ d }: { d: Resumo }) {
	const agora = useAgora();
	const b = d.bot;
	const uptime = b.uptimeMs + Math.max(0, agora - d.geradoEm);
	const ping = b.ping;
	const pingOk = typeof ping === "number" && ping >= 0;
	const qualidade = !pingOk
		? { texto: "Medindo", tom: "text-muted-foreground", pct: 0 }
		: ping < 150
			? { texto: "Excelente", tom: "text-foreground", pct: 100 }
			: ping < 300
				? { texto: "Boa", tom: "text-foreground", pct: 60 }
				: { texto: "Alta", tom: "text-destructive", pct: 25 };

	const ativos = d.sistemas.filter((x) => x.ativo).length;
	const total = d.sistemas.length;

	return (
		<GlassPanel
			className="min-w-0"
			title="Saúde do bot"
			description="Conexão e recursos"
			icon={Bot}
			action={<StatusPill active={b.pronto} activeLabel="Online" inactiveLabel="Offline" />}
		>
			<div className="flex items-center gap-3">
				{b.avatar ? (
					<img
						src={b.avatar}
						alt=""
						className="h-12 w-12 shrink-0 rounded-foto"
					/>
				) : (
					<span className="flex h-12 w-12 items-center justify-center border border-border text-foreground">
						<Bot className="h-6 w-6" />
					</span>
				)}
				<div className="min-w-0">
					<p className="truncate font-bold">{b.nome}</p>
					<p className="text-xs text-muted-foreground">
						Em {numero.format(b.servidores)}{" "}
						{b.servidores === 1 ? "servidor" : "servidores"}
					</p>
				</div>
			</div>

			<div className="mt-5 space-y-4">
				<div>
					<div className="mb-1.5 flex items-center justify-between text-sm">
						<span className="flex items-center gap-2 text-muted-foreground">
							<Gauge className="h-4 w-4" /> Latência
						</span>
						<span className="numero">
							{pingOk ? `${ping} ms` : "—"}{" "}
							<span className={cn("text-xs font-medium", qualidade.tom)}>
								· {qualidade.texto}
							</span>
						</span>
					</div>
					<div className="h-1.5 overflow-hidden bg-secondary">
						<div
							className="h-full bg-primary transition-all duration-700"
							style={{ width: `${qualidade.pct}%` }}
						/>
					</div>
				</div>

				<LinhaInfo icon={Clock} label="Uptime" valor={duracao(uptime, true)} />
				<LinhaInfo icon={Cpu} label="Memória" valor={`${numero.format(b.memoriaMb)} MB`} />

				{total > 0 && (
					<div className="border border-border bg-background p-3">
						<div className="mb-2 flex items-center justify-between text-sm">
							<span className="text-muted-foreground">Sistemas ativos</span>
							<span className="numero">
								{ativos}
								<span className="text-muted-foreground">/{total}</span>
							</span>
						</div>
						<div className="flex gap-1">
							{d.sistemas.map((x) => (
								<span
									key={x.nome}
									title={`${x.nome}: ${x.ativo ? "ativo" : "desativado"}`}
									className={cn(
										"h-1.5 flex-1",
										x.ativo ? "bg-primary" : "bg-forte",
									)}
								/>
							))}
						</div>
					</div>
				)}
			</div>
		</GlassPanel>
	);
}

function LinhaInfo({
	icon: Icon,
	label,
	valor,
}: {
	icon: LucideIcon;
	label: string;
	valor: ReactNode;
}) {
	return (
		<div className="flex items-center justify-between gap-3 text-sm">
			<span className="flex items-center gap-2 text-muted-foreground">
				<Icon className="h-4 w-4" /> {label}
			</span>
			<span className="truncate numero">{valor}</span>
		</div>
	);
}

const CONFIG_ATIVIDADE = {
	acoes: { label: "Ações", color: "oklch(var(--chart-1))" },
} satisfies ChartConfig;

function GraficoAtividade({
	atividade,
	className,
}: {
	atividade: NonNullable<Resumo["atividade"]>;
	className?: string;
}) {
	const total = atividade.porHora.reduce((acc, p) => acc + p.acoes, 0);
	const pico = atividade.porHora.reduce(
		(max, p) => (p.acoes > max.acoes ? p : max),
		atividade.porHora[0] ?? { t: 0, acoes: 0 },
	);
	return (
		<GlassPanel
			className={cn("min-w-0", className)}
			title="Atividade no servidor · 24h"
			description={`Ações por hora, a partir das últimas ${atividade.analisadas} entradas do registro de auditoria`}
			icon={Activity}
			action={
				<div className="text-right">
					<div className="numero text-xl leading-none">{total}</div>
					<div className="mt-1 rotulo text-muted-foreground">
						ações
					</div>
				</div>
			}
		>
			{total === 0 ? (
				<EmptyState
					className="h-[220px] p-6"
					icon={Activity}
					title="Nenhuma ação nas últimas 24h"
					description="Banimentos, mudanças de cargos, canais e afins aparecem aqui."
				/>
			) : (
				<>
					<ChartContainer config={CONFIG_ATIVIDADE} className="aspect-auto h-[220px] w-full">
						<BarChart data={atividade.porHora} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
							<CartesianGrid vertical={false} className="stroke-border" />
							<XAxis
								dataKey="t"
								tickFormatter={(t: number) => rotuloEixo(t, "24h")}
								tickLine={false}
								axisLine={false}
								minTickGap={16}
							/>
							<YAxis width={32} tickLine={false} axisLine={false} allowDecimals={false} />
							<ChartTooltip
								cursor={{ className: "fill-muted" }}
								content={
									<ChartTooltipContent
										labelFormatter={(_, p) =>
											p?.[0]?.payload?.t ? rotuloTooltip(p[0].payload.t, "24h") : ""
										}
									/>
								}
							/>
							<Bar dataKey="acoes" maxBarSize={28}>
								{atividade.porHora.map((p) => (
									<Cell
										key={p.t}
										fill={p.t === pico.t ? "var(--color-acoes)" : "oklch(var(--chart-3))"}
									/>
								))}
							</Bar>
						</BarChart>
					</ChartContainer>
					<p className="mt-3 text-xs text-muted-foreground">
						Pico às{" "}
						<span className="numero text-foreground">{rotuloEixo(pico.t, "24h")}</span>{" "}
						com {pico.acoes} {pico.acoes === 1 ? "ação" : "ações"}.
					</p>
				</>
			)}
		</GlassPanel>
	);
}

function TiposAcao({ atividade }: { atividade: NonNullable<Resumo["atividade"]> }) {
	const max = atividade.porTipo[0]?.total || 1;
	return (
		<GlassPanel
			className="min-w-0"
			title="O que mais acontece"
			description="Tipos de ação mais comuns"
			icon={ScrollText}
		>
			{atividade.porTipo.length === 0 ? (
				<EmptyState className="p-6" title="Sem ações registradas" />
			) : (
				<div className="space-y-3.5">
					{atividade.porTipo.map((t) => (
						<div key={t.tipo} className="min-w-0">
							<div className="mb-1 flex items-center justify-between gap-3 text-sm">
								<span className="truncate">{t.tipo}</span>
								<span className="shrink-0 numero">{t.total}</span>
							</div>
							<div className="h-1.5 overflow-hidden bg-secondary">
								<div
									className="h-full bg-primary transition-all duration-700"
									style={{ width: `${Math.max(4, (t.total / max) * 100)}%` }}
								/>
							</div>
						</div>
					))}
				</div>
			)}
		</GlassPanel>
	);
}

function UltimasLogs({ itens, className }: { itens: ItemAtividade[]; className?: string }) {
	const agora = useAgora(30_000);
	return (
		<GlassPanel
			className={cn("min-w-0", className)}
			title="Últimas logs"
			description="Registro de auditoria do servidor"
			icon={ScrollText}
			action={
				<VerTudo href="/dashboard/servidor/logs" texto="Configurar" />
			}
			bodyClassName="p-0"
		>
			{itens.length === 0 ? (
				<div className="p-5">
					<EmptyState icon={ScrollText} title="Nada registrado ainda" />
				</div>
			) : (
				<ul className="max-h-[520px] divide-y divide-border overflow-y-auto scrollbar-thin">
					{itens.map((item) => (
						<li
							key={item.id}
							className="flex items-start gap-3 px-5 py-3 transition-colors hover:bg-accent"
						>
							<span className={cn("mt-2 h-2 w-2 shrink-0", TONS[item.tom])} />
							<div className="min-w-0 flex-1">
								<div className="flex flex-wrap items-baseline gap-x-2">
									<p className="text-sm font-medium">{item.titulo}</p>
									{item.alvo && (
										<span className="truncate text-sm text-muted-foreground">{item.alvo}</span>
									)}
								</div>
								<div className="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
									{item.autor ? (
										<>
											<img src={item.autor.avatar} alt="" className="h-4 w-4 shrink-0 rounded-foto" />
											<span className="truncate">{item.autor.nome}</span>
											{item.autor.bot && (
												<span className="rotulo border border-forte px-1 leading-4 tracking-normal text-foreground">
													bot
												</span>
											)}
										</>
									) : (
										<span>Autor desconhecido</span>
									)}
									{item.motivo && (
										<span className="hidden truncate sm:inline">· {item.motivo}</span>
									)}
								</div>
							</div>
							<time
								dateTime={new Date(item.data).toISOString()}
								title={new Date(item.data).toLocaleString("pt-BR")}
								className="numero shrink-0 text-xs font-medium text-muted-foreground"
							>
								{tempoRelativo(item.data, agora)}
							</time>
						</li>
					))}
				</ul>
			)}
		</GlassPanel>
	);
}

function RankingCall({ ranking }: { ranking: NonNullable<Resumo["rankingCall"]> }) {
	const max = ranking[0]?.tempoMs || 1;
	return (
		<GlassPanel
			className="min-w-0"
			title="Top tempo em call"
			description="Quem mais ficou em call"
			icon={Trophy}
			action={
				<VerTudo href="/dashboard/staff/tempocall" />
			}
		>
			{ranking.length === 0 ? (
				<EmptyState className="p-6" icon={Headphones} title="Ninguém no ranking ainda" />
			) : (
				<ol className="space-y-3">
					{ranking.map((u, i) => (
						<li key={u.id} className="flex min-w-0 items-center gap-3">
							<span
								className={cn(
									"numero w-5 shrink-0 text-center text-sm",
									i === 0 ? "text-foreground" : "text-muted-foreground",
								)}
							>
								{i + 1}
							</span>
							<span className="relative shrink-0">
								{u.avatar ? (
									<img src={u.avatar} alt="" className="h-8 w-8 rounded-foto" />
								) : (
									<span className="flex h-8 w-8 items-center justify-center bg-muted text-muted-foreground">
										<Users className="h-4 w-4" />
									</span>
								)}
								{u.emCall && (
									<span
										title="Em call agora"
										className="absolute -bottom-0.5 -right-0.5 h-3 w-3 border-2 border-card bg-primary"
									/>
								)}
							</span>
							<div className="min-w-0 flex-1">
								<div className="flex items-center justify-between gap-2 text-sm">
									<span className="truncate font-medium">{u.nome}</span>
									<span className="numero shrink-0 text-xs text-muted-foreground">
										{duracao(u.tempoMs)}
									</span>
								</div>
								<div className="mt-1 h-1 overflow-hidden bg-secondary">
									<div
										className="h-full bg-primary"
										style={{ width: `${Math.max(4, (u.tempoMs / max) * 100)}%` }}
									/>
								</div>
							</div>
						</li>
					))}
				</ol>
			)}
		</GlassPanel>
	);
}

function CardServidor({ d }: { d: Resumo }) {
	const s = d.servidor;
	return (
		<GlassPanel className="min-w-0" title="Servidor" icon={Hash} bodyClassName="space-y-3">
			<LinhaInfo icon={Hash} label="Canais" valor={`${s.canais.texto} de texto · ${s.canais.voz} de voz`} />
			<LinhaInfo icon={Shield} label="Cargos" valor={numero.format(s.cargos)} />
			<LinhaInfo icon={Smile} label="Emojis" valor={numero.format(s.emojis)} />
			<LinhaInfo icon={CalendarDays} label="Criado em" valor={new Date(s.criadoEm).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" })} />
		</GlassPanel>
	);
}

function Sistemas({ sistemas, atualizar }: { sistemas: Resumo["sistemas"]; atualizar: () => void }) {
	const { toast } = useToast();
	const [ocupado, setOcupado] = useState<string | null>(null);
	const ativos = sistemas.filter((x) => x.ativo).length;
	const alternar = async (x: Resumo["sistemas"][number], ativo: boolean) => {
		if (!ativo && x.href.startsWith("/dashboard/protecao/") && !(await confirmar({ titulo: `Desligar ${x.nome}?`, descricao: "O servidor fica sem essa proteção até você ligar de novo.", acao: "Desligar", perigo: true }))) return;
		try {
			setOcupado(x.id);
			toast({ title: (await api.post("/api/dashboard/acoes/sistema", { id: x.id, ativo })).mensagem });
			await atualizar();
		} catch (e: any) {
			toast({ title: `Não consegui ${ativo ? "ligar" : "desligar"} ${x.nome}`, description: e?.message, variant: "destructive" });
		} finally {
			setOcupado(null);
		}
	};
	return (
		<Section label={`Sistemas · ${ativos} de ${sistemas.length} ativos`}>
			{sistemas.length === 0 ? (
				<EmptyState
					icon={Shield}
					title="Nenhum sistema liberado para você"
					description="Peça a um administrador para conceder permissões aos módulos que você gerencia."
				/>
			) : (
				<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
					{sistemas.map((x) => (
						<div key={x.id} className={cn("flex min-w-0 items-center gap-3 border bg-card p-4 transition-colors", x.ativo ? "border-forte" : "border-border")}>
							<Link href={x.href} className="group min-w-0 flex-1">
								<p className="truncate text-sm font-bold group-hover:underline group-hover:underline-offset-4">{x.nome}</p>
								<p className="truncate text-xs text-muted-foreground">{[x.grupo, x.detalhe].filter(Boolean).join(" · ")}</p>
							</Link>
							{x.alternavel ? (
								<Switch aria-label={x.nome} checked={x.ativo} disabled={ocupado === x.id} onCheckedChange={(v) => alternar(x, v)} />
							) : (
								<StatusPill active={x.ativo} inactiveLabel="Desligado" />
							)}
						</div>
					))}
				</div>
			)}
		</Section>
	);
}

const ESQ_KPIS = ["membros", "online", "call", "canais", "cargos", "boosts"];
const ESQ_SISTEMAS = ["s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8"];

function EsqueletoPagina() {
	const bloco = "bg-secondary";
	return (
		<div className="space-y-6" aria-busy="true" aria-label="Carregando painel">
			<div className="grid grid-cols-2 gap-px md:grid-cols-3 xl:grid-cols-6">
				{ESQ_KPIS.map((k) => (
					<Skeleton key={k} className={cn(bloco, "h-[132px]")} />
				))}
			</div>
			<div className="grid gap-6 lg:grid-cols-3">
				<Skeleton className={cn(bloco, "h-[380px] lg:col-span-2")} />
				<Skeleton className={cn(bloco, "h-[380px]")} />
			</div>
			<div className="grid gap-6 lg:grid-cols-3">
				<Skeleton className={cn(bloco, "h-[320px] lg:col-span-2")} />
				<Skeleton className={cn(bloco, "h-[320px]")} />
			</div>
			<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
				{ESQ_SISTEMAS.map((k) => (
					<Skeleton key={k} className={cn(bloco, "h-[72px]")} />
				))}
			</div>
		</div>
	);
}
