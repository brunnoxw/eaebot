"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UnsavedChangesAlert } from "@/components/UnsavedChangesAlert";
import { EmptyState, GlassPanel, Carregando } from "@/components/dash-ui";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import {
	Activity,
	AlertTriangle,
	ArrowUpDown,
	Ban,
	Bot,
	Check,
	Clock,
	Copy,
	Crown,
	Gavel,
	Gem,
	HeartHandshake,
	HelpCircle,
	Instagram,
	Key,
	KeyRound,
	ListChecks,
	Loader2,
	Lock,
	MessageCircle,
	MessageSquare,
	Mic,
	MousePointerClick,
	Palette,
	RefreshCw,
	Repeat,
	Eye,
	ScrollText,
	Settings2,
	Search,
	Server,
	Shield,
	ShieldCheck,
	Smile,
	Sparkles,
	SquareSlash,
	Star,
	Terminal,
	Ticket,
	Trophy,
	User as UserIcon,
	UserCheck,
	Users,
	Wrench,
	type LucideIcon,
	LogIn,
	UserCog,
	Hash,
	Headphones,
} from "lucide-react";
import { confirmar } from "@/components/Confirmar";

type ModoComando = "padrao" | "restrito" | "desativado";
type TipoComando = "slash" | "msg" | "ctx";

const TIPOS_COMANDO: { valor: TipoComando; label: string }[] = [
	{ valor: "msg", label: "Prefixo" },
	{ valor: "slash", label: "Slash" },
	{ valor: "ctx", label: "Contexto" },
];

type Permissao = {
	key: string;
	categoria: string;
	label: string;
	desc: string;
	perigosa: boolean;
	comando?: {
		tipo: "slash" | "msg" | "ctx";
		nome: string;
		grupo: string;
		aliases: string[];
		nativas: string[];
		modo: ModoComando;
	};
};

type Cargo = {
	id: string;
	name: string;
	color: string;
	position: number;
	icon: string | null;
	unicode_emoji: string | null;
	editavel: boolean;
	acimaDoBot?: boolean;
	acimaDoEditor?: boolean;
	permissoes: string[];
};

type Usuario = {
	id: string;
	username: string;
	global_name: string | null;
	avatar: string | null;
	permissoes: string[];
	editavel: boolean;
	dono?: boolean;
	bot?: boolean;
	membro?: boolean;
	efetivas?: string[];
};

type Editor = { dono: boolean; permissoes: string[]; concediveis: string[] };

type Estado = {
	categorias: string[];
	permissoes: Permissao[];
	editor: Editor;
	donos: string[];
	bot: { cargo: string; posicao: number; cor: string } | null;
	cargos: Cargo[];
	usuarios: Usuario[];
};

type Alvo = { tipo: "cargo"; dados: Cargo } | { tipo: "usuario"; dados: Usuario };

const MODOS: { valor: ModoComando; label: string; desc: string }[] = [
	{ valor: "padrao", label: "Padrão", desc: "Comportamento original do comando (permissões nativas do Discord)." },
	{ valor: "restrito", label: "Restrito", desc: "Só donos e cargos/usuários com a permissão deste comando. Em /lock, /unlock e /historico, essa permissão já basta: não precisa ligar nada no Discord." },
	{ valor: "desativado", label: "Desativado", desc: "Ninguém usa, exceto donos (DEVS)." },
];

const ESTILO_MODO: Record<ModoComando, { ativo: string; badge: string }> = {
	padrao: {
		ativo: "bg-primary text-primary-foreground",
		badge: "border-border text-muted-foreground",
	},
	restrito: {
		ativo: "bg-primary text-primary-foreground",
		badge: "border-primary text-foreground",
	},
	desativado: {
		ativo: "bg-destructive text-destructive-foreground",
		badge: "border-destructive text-destructive",
	},
};

const ICONES_CATEGORIA: Record<string, LucideIcon> = {
	BOT: Bot,
	PROTEÇÃO: Shield,
	MODERAÇÃO: Gavel,
	MEMBROS: Users,
	"CANAIS E CALLS": Hash,
	EQUIPE: Headphones,
	COMUNIDADE: Star,
	"COMANDOS · SLASH": SquareSlash,
	"COMANDOS · PREFIXO": MessageSquare,
	"COMANDOS · CONTEXTO": MousePointerClick,
};

const ICONES_PERMISSAO: Record<string, LucideIcon> = {
	acessar_painel: LogIn,
	posse: Crown,
	mudar_aparencia: Palette,
	gerenciar_bot: Bot,
	gerenciar_permissoes: KeyRound,
	protecao_servidor: Server,
	protecao_cargos: ShieldCheck,
	protecao_recriacao: RefreshCw,
	bans_blacklists: Ban,
	autorole: UserCheck,
	gerenciar_emojis: Smile,
	mensagens_bot: MessageSquare,
	whitelist_global: ShieldCheck,
	auditoria: Eye,
	auditoria_configurar: Settings2,
	logs: ScrollText,
	boasvindas: MessageCircle,
	moderacao: Gavel,
	contadores: Activity,
	mensagens: MessageSquare,
	whitelist: ListChecks,
	panela: Users,
	gerenciar_cargos: UserCog,
	ferramentas: Wrench,
	movchat: ArrowUpDown,
	tempocall: Clock,
	migracao: Repeat,
	familia: HeartHandshake,
	primeiradama: Gem,
	unmute: Mic,
	instagram: Instagram,
	influencers: Star,
	tellonym: HelpCircle,
	tickets: Ticket,
	vips: Trophy,
};

const ICONE_TIPO_COMANDO: Record<string, LucideIcon> = {
	slash: SquareSlash,
	msg: MessageSquare,
	ctx: MousePointerClick,
};

const ehComando = (categoria: string) => categoria.startsWith("COMANDOS");
const nomeCategoria = (c: string) => (ehComando(c) ? c.replace("COMANDOS · ", "") : c);
const slug = (s: string) =>
	s
		.normalize("NFD")
		.replace(/[̀-ͯ]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-");
const mesmoConjunto = (a: string[], b: string[]) => a.length === b.length && a.every((k) => b.includes(k));
const corCargo = (c: string) => (!c || c === "#000000" ? "#99aab5" : c);

function iconePermissao(p: Permissao): LucideIcon {
	if (p.comando) return ICONE_TIPO_COMANDO[p.comando.tipo] ?? Terminal;
	return ICONES_PERMISSAO[p.key] ?? Key;
}

function CargoIcone({ cargo, size = "sm" }: { cargo: Cargo; size?: "sm" | "lg" }) {
	if (cargo.icon) {
		return <img src={cargo.icon} alt="" className={size === "lg" ? "h-8 w-8" : "h-5 w-5"} />;
	}
	if (cargo.unicode_emoji) {
		return <span className={size === "lg" ? "text-2xl" : "text-base"}>{cargo.unicode_emoji}</span>;
	}
	return (
		<span
			className={cn("block", size === "lg" ? "h-5 w-5" : "h-3 w-3")}
			style={{ backgroundColor: corCargo(cargo.color) }}
		/>
	);
}

function DivisorBot({ bot }: { bot: { cargo: string; posicao: number } }) {
	return (
		<div className="flex items-center gap-3 border-b border-primary bg-secondary px-3 py-2">
			<span className="w-8 shrink-0 text-right font-mono text-[11px] tabular-nums text-muted-foreground">{bot.posicao}</span>
			<span className="flex h-8 w-8 shrink-0 items-center justify-center border border-forte text-foreground">
				<Bot className="h-4 w-4" />
			</span>
			<span className="min-w-0 flex-1">
				<span className="block truncate text-sm font-bold">{bot.cargo}</span>
				<span className="block text-[11px] text-muted-foreground">
					Cargo do bot · só os cargos abaixo podem ser configurados
				</span>
			</span>
		</div>
	);
}

function Toggle({ ativo }: { ativo: boolean }) {
	return (
		<span
			aria-hidden
			className={cn(
				"relative inline-flex h-5 w-9 shrink-0 border transition-colors",
				ativo ? "border-primary bg-primary" : "border-forte bg-secondary"
			)}
		>
			<span
				className={cn(
					"absolute top-[3px] h-3 w-3 transition-all",
					ativo ? "left-[19px] bg-primary-foreground" : "left-[3px] bg-muted-foreground"
				)}
			/>
		</span>
	);
}

function Segmentado<T extends string>({
	valor,
	opcoes,
	onChange,
	className,
}: {
	valor: T;
	opcoes: { valor: T; label: string; icon?: LucideIcon; extra?: React.ReactNode }[];
	onChange: (v: T) => void;
	className?: string;
}) {
	return (
		<div className={cn("inline-flex border border-border bg-background", className)}>
			{opcoes.map((o) => (
				<button
					key={o.valor}
					type="button"
					onClick={() => onChange(o.valor)}
					className={cn(
						"flex flex-1 items-center justify-center gap-2 whitespace-nowrap px-3 py-2 text-sm font-medium transition-colors",
						valor === o.valor
							? "bg-primary text-primary-foreground"
							: "text-muted-foreground hover:bg-accent hover:text-foreground"
					)}
				>
					{o.icon && <o.icon className="h-4 w-4" />}
					{o.label}
					{o.extra}
				</button>
			))}
		</div>
	);
}

function Aviso({
	tom,
	icon: Icon,
	children,
}: {
	tom: "primary" | "amber" | "destructive";
	icon: LucideIcon;
	children: React.ReactNode;
}) {
	const tons = {
		primary: "border-border bg-background [&>svg]:text-foreground",
		amber: "border-forte bg-background [&>svg]:text-foreground",
		destructive: "border-destructive bg-background [&>svg]:text-destructive",
	};
	return (
		<div className={cn("flex items-start gap-2.5 border p-3 text-sm text-muted-foreground", tons[tom])}>
			<Icon className="mt-0.5 h-4 w-4 shrink-0" />
			<div className="leading-relaxed">{children}</div>
		</div>
	);
}

export default function PermissoesPage() {
	const { user, refreshPermissoes } = useAuth();
	const [estado, setEstado] = useState<Estado | null>(null);
	const [carregando, setCarregando] = useState(true);
	const [erro, setErro] = useState("");
	const [aba, setAba] = useState<"cargo" | "usuario">("cargo");
	const [buscaCargo, setBuscaCargo] = useState("");
	const [usuarioId, setUsuarioId] = useState("");
	const [buscandoUsuario, setBuscandoUsuario] = useState(false);
	const [erroUsuario, setErroUsuario] = useState("");
	const [alvo, setAlvo] = useState<Alvo | null>(null);
	const [rascunho, setRascunho] = useState<string[]>([]);
	const [isSaving, setIsSaving] = useState(false);
	const [secaoEditor, setSecaoEditor] = useState<"painel" | "comandos">("painel");
	const [buscaComando, setBuscaComando] = useState("");
	const [filtroModo, setFiltroModo] = useState<"todos" | ModoComando>("todos");
	const [filtroTipo, setFiltroTipo] = useState<"todos" | TipoComando>("todos");
	const [salvandoLote, setSalvandoLote] = useState(false);
	const [salvandoModo, setSalvandoModo] = useState<string | null>(null);

	const carregar = useCallback(async () => {
		setCarregando(true);
		setErro("");
		try {
			const result = await api.get("/api/rbac/estado");
			if (!result.success) throw new Error(result.message);
			setEstado(result);
			return result as Estado;
		} catch (e: any) {
			setErro(e?.message || "Não foi possível carregar as permissões.");
			return null;
		} finally {
			setCarregando(false);
		}
	}, []);

	useEffect(() => {
		carregar().then((res) => {
			const primeiro = res?.cargos.find((c) => c.editavel);
			if (primeiro) {
				setAlvo({ tipo: "cargo", dados: primeiro });
				setRascunho(primeiro.permissoes);
			}
		});
	}, [carregar]);

	const original = alvo?.dados.permissoes ?? [];
	const hasChanges = !!alvo && !mesmoConjunto(rascunho, original);
	const concediveis = useMemo(() => new Set(estado?.editor.concediveis ?? []), [estado]);
	const alvoEditavel =
		!!alvo && alvo.dados.editavel && !(alvo.tipo === "usuario" && alvo.dados.dono);

	async function confirmarTroca() {
		return (
			!hasChanges ||
			(await confirmar({ titulo: "Descartar as alterações não salvas?", acao: "Descartar", perigo: true }))
		);
	}

	async function selecionar(novo: Alvo) {
		if (alvo && alvo.tipo === novo.tipo && alvo.dados.id === novo.dados.id) return;
		if (!(await confirmarTroca())) return;
		setAlvo(novo);
		setRascunho(novo.dados.permissoes);
	}

	async function trocarAba(nova: "cargo" | "usuario") {
		if (nova === aba) return;
		if (!(await confirmarTroca())) return;
		setAba(nova);
		setAlvo(null);
		setRascunho([]);
		setUsuarioId("");
		setErroUsuario("");
	}

	useEffect(() => {
		if (aba !== "usuario") return;
		const id = usuarioId.trim();
		if (!id) {
			setErroUsuario("");
			return;
		}
		if (!/^\d{17,20}$/.test(id)) {
			setErroUsuario("Digite um ID do Discord válido (17 a 20 dígitos).");
			return;
		}
		const timer = setTimeout(async () => {
			setBuscandoUsuario(true);
			setErroUsuario("");
			try {
				const result = await api.get(`/api/rbac/usuario/${id}`);
				if (!result.success) throw new Error(result.message);
				selecionar({ tipo: "usuario", dados: result.usuario });
			} catch {
				setErroUsuario("Usuário não encontrado ou erro ao buscar.");
			} finally {
				setBuscandoUsuario(false);
			}
		}, 500);
		return () => clearTimeout(timer);
	}, [usuarioId, aba]);

	function toggle(key: string) {
		setRascunho((atual) => (atual.includes(key) ? atual.filter((k) => k !== key) : [...atual, key]));
	}

	function definirCategoria(categoria: string, ativar: boolean) {
		if (!estado) return;
		const chaves = estado.permissoes
			.filter((p) => p.categoria === categoria && concediveis.has(p.key))
			.map((p) => p.key);
		setRascunho((atual) =>
			ativar ? [...atual, ...chaves.filter((k) => !atual.includes(k))] : atual.filter((k) => !chaves.includes(k))
		);
	}

	async function handleSave() {
		if (!alvo) return;
		setIsSaving(true);
		try {
			const result = await api.put(`/api/rbac/permissoes/${alvo.tipo}/${alvo.dados.id}`, {
				permissoes: rascunho,
			});
			if (!result.success) throw new Error(result.message);
			const salvas: string[] = result.permissoes;
			setAlvo({ tipo: alvo.tipo, dados: { ...alvo.dados, permissoes: salvas } } as Alvo);
			setRascunho(salvas);
			toast({ title: "Permissões salvas!", description: result.message });
			await carregar();
			await refreshPermissoes();
		} catch (e: any) {
			toast({
				title: "Erro ao salvar",
				description: e?.message || "Não foi possível salvar as permissões.",
				variant: "destructive",
			});
		} finally {
			setIsSaving(false);
		}
	}

	function handleDiscard() {
		setRascunho(original);
		toast({ title: "Alterações descartadas", description: "As permissões voltaram ao estado salvo." });
	}

	async function definirModoLote(alvos: Permissao[], modo: ModoComando) {
		const chaves = alvos.filter((p) => p.comando && p.comando.modo !== modo).map((p) => p.key);
		const nome = MODOS.find((m) => m.valor === modo)?.label.toLowerCase();
		if (chaves.length === 0) {
			toast({ title: "Nada para alterar", description: `Os comandos filtrados já estão em ${nome}.` });
			return;
		}
		if (!(await confirmar({ titulo: `Definir ${chaves.length} comando(s) como ${nome}?` }))) return;
		setSalvandoLote(true);
		try {
			const result = await api.put("/api/rbac/comandos", { chaves, modo });
			if (!result.success) throw new Error(result.message);
			const alteradas = new Set<string>(chaves);
			setEstado((e) =>
				e
					? {
							...e,
							permissoes: e.permissoes.map((x) =>
								alteradas.has(x.key) && x.comando ? { ...x, comando: { ...x.comando, modo } } : x
							),
						}
					: e
			);
			toast({ title: "Comandos atualizados", description: result.message });
		} catch (e: any) {
			toast({
				title: "Erro ao salvar",
				description: e?.message || "Não foi possível alterar os comandos.",
				variant: "destructive",
			});
		} finally {
			setSalvandoLote(false);
		}
	}

	async function definirModo(p: Permissao, modo: ModoComando) {
		if (!p.comando || p.comando.modo === modo) return;
		setSalvandoModo(p.key);
		try {
			const result = await api.put(`/api/rbac/comandos/${p.key}`, { modo });
			if (!result.success) throw new Error(result.message);
			setEstado((e) =>
				e
					? {
							...e,
							permissoes: e.permissoes.map((x) =>
								x.key === p.key && x.comando ? { ...x, comando: { ...x.comando, modo } } : x
							),
						}
					: e
			);
			toast({ title: "Comando atualizado", description: result.message });
		} catch (e: any) {
			toast({
				title: "Erro ao salvar",
				description: e?.message || "Não foi possível alterar o comando.",
				variant: "destructive",
			});
		} finally {
			setSalvandoModo(null);
		}
	}

	const acessosPorChave = useMemo(() => {
		const mapa = new Map<string, number>();
		for (const a of [...(estado?.cargos ?? []), ...(estado?.usuarios ?? [])]) {
			for (const k of a.permissoes) mapa.set(k, (mapa.get(k) ?? 0) + 1);
		}
		return mapa;
	}, [estado]);

	const todosComandos = (estado?.permissoes ?? []).filter((p) => p.comando);
	const contagemModo = (m: ModoComando) => todosComandos.filter((p) => p.comando!.modo === m).length;
	const contagemTipo = (t: TipoComando | "todos") =>
		t === "todos" ? todosComandos.length : todosComandos.filter((p) => p.comando!.tipo === t).length;
	const comandosDoTipo = todosComandos.filter(
		(p) => filtroTipo === "todos" || p.comando!.tipo === filtroTipo
	);
	const comandosLista = comandosDoTipo.filter((p) => {
		const q = buscaComando.toLowerCase();
		const casaBusca = !q || p.label.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q);
		return casaBusca && (filtroModo === "todos" || p.comando!.modo === filtroModo);
	});
	const loteConfiguravel = comandosLista.filter((p) => concediveis.has(p.key));
	const cargosFiltrados = (estado?.cargos ?? []).filter((c) =>
		c.name.toLowerCase().includes(buscaCargo.toLowerCase())
	);
	const cargosConfigurados = (estado?.cargos ?? []).filter((c) => c.permissoes.length > 0).length;

	if (carregando && !estado) {
		return (
			<Carregando />
		);
	}

	if (!estado) {
		return (
			<div className="p-4 md:p-6">
				<EmptyState
					icon={AlertTriangle}
					title="Erro ao carregar permissões"
					description={erro}
					action={
						<Button variant="outline" onClick={carregar}>
							<RefreshCw className="mr-2 h-4 w-4" /> Tentar novamente
						</Button>
					}
				/>
			</div>
		);
	}

	const efetivasExtras =
		alvo?.tipo === "usuario" ? (alvo.dados.efetivas ?? []).filter((k) => !rascunho.includes(k)) : [];
	const categoriasVisiveis = estado.categorias.filter(
		(c) => ehComando(c) === (secaoEditor === "comandos") && estado.permissoes.some((p) => p.categoria === c)
	);
	const qtdSecao = (sec: "painel" | "comandos") =>
		estado.permissoes.filter((p) => !!p.comando === (sec === "comandos") && rascunho.includes(p.key)).length;
	const totalSecao = (sec: "painel" | "comandos") =>
		estado.permissoes.filter((p) => !!p.comando === (sec === "comandos")).length;
	const temPosse = rascunho.includes("posse");
	const progresso = temPosse ? 100 : Math.round((rascunho.length / Math.max(estado.permissoes.length, 1)) * 100);
	const nomeAlvo = alvo
		? alvo.tipo === "cargo"
			? alvo.dados.name
			: alvo.dados.global_name || alvo.dados.username
		: "";

	const stats = [
		{ icon: Shield, valor: cargosConfigurados, label: "Cargos com acesso" },
		{ icon: UserIcon, valor: estado.usuarios.length, label: "Usuários avulsos" },
		{ icon: Terminal, valor: `${todosComandos.length - contagemModo("padrao")}/${todosComandos.length}`, label: "Comandos controlados" },
		{ icon: Crown, valor: estado.donos.length, label: "Donos (DEVS)" },
	];

	return (
		<>
			<div className="relative space-y-6 p-4 pb-32 md:p-6">
				<PageHeader
					eyebrow="Bot"
					title="Permissões"
					description="Controle quem acessa cada página do painel e cada comando do bot."
					icon={Key}
					actions={
						<Button variant="outline" size="sm" onClick={carregar} disabled={carregando}>
							<RefreshCw className={cn("mr-2 h-4 w-4", carregando && "animate-spin")} />
							Atualizar
						</Button>
					}
				/>

				<section className="border border-border bg-card">
					<div className="flex flex-col gap-5 p-5 xl:flex-row xl:items-center xl:justify-between">
						<div className="flex items-start gap-4">
							<span
								className={cn(
									"flex h-12 w-12 shrink-0 items-center justify-center border",
									estado.editor.dono
										? "border-primary bg-primary text-primary-foreground"
										: "border-forte text-foreground"
								)}
							>
								{estado.editor.dono ? <Crown className="h-6 w-6" /> : <Lock className="h-6 w-6" />}
							</span>
							<div className="space-y-1">
								<div className="flex flex-wrap items-center gap-2">
									<h2 className="text-lg font-extrabold tracking-tight">
										{estado.editor.dono ? "Você é dono do painel" : "Seu acesso é limitado"}
									</h2>
									<span
										className={cn(
											"inline-flex items-center gap-1.5 border px-2.5 py-0.5 text-[11px] font-semibold",
											estado.editor.dono
												? "border-forte text-foreground"
												: "border-forte text-muted-foreground"
										)}
									>
										<span
											className={cn(
												"h-1.5 w-1.5",
												estado.editor.dono ? "bg-primary" : "border border-muted-foreground"
											)}
										/>
										{estado.editor.dono ? "Acesso total" : `${estado.editor.concediveis.length} permissões concedíveis`}
									</span>
								</div>
								<p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
									{estado.editor.dono
										? "Você pode conceder qualquer permissão, inclusive Posse, e configurar todos os comandos."
										: "Você só concede o que possui e só edita cargos/usuários abaixo do seu cargo mais alto."}{" "}
									Quem não tem nenhuma permissão de página não entra no painel.
								</p>
							</div>
						</div>
						<div className="grid grid-cols-2 gap-px border border-border bg-border sm:grid-cols-4 xl:w-[36rem] xl:shrink-0">
							{stats.map((s) => (
								<div key={s.label} className="flex flex-col justify-between bg-background px-3.5 py-3">
									<div className="flex items-start gap-1.5 text-muted-foreground">
										<s.icon className="mt-px h-3.5 w-3.5 shrink-0" />
										<span className="text-xs leading-tight">{s.label}</span>
									</div>
									<div className="mt-1.5 numero text-xl leading-none">{s.valor}</div>
								</div>
							))}
						</div>
					</div>
				</section>

				<GlassPanel
					icon={aba === "cargo" ? Shield : UserIcon}
					title="Quem você vai configurar"
					description={
						aba === "cargo"
							? "Membros recebem as permissões de todos os cargos que têm."
							: "Permissões individuais somam com as dos cargos do usuário."
					}
				>
					<Segmentado
						valor={aba}
						onChange={trocarAba}
						className="mb-4 w-full sm:w-auto"
						opcoes={[
							{ valor: "cargo", label: "Cargos", icon: Shield },
							{ valor: "usuario", label: "Usuários", icon: UserIcon },
						]}
					/>
					{aba === "cargo" ? (
						<div className="space-y-4">
							<div className="relative max-w-md">
								<Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
								<Input
									placeholder="Buscar cargo..."
									value={buscaCargo}
									onChange={(e) => setBuscaCargo(e.target.value)}
									className="pl-9"
								/>
							</div>
							{cargosFiltrados.length === 0 ? (
								<p className="py-6 text-center text-sm text-muted-foreground">Nenhum cargo encontrado</p>
							) : (
								<TooltipProvider delayDuration={150}>
									<div className="max-h-[28rem] overflow-y-auto border border-border bg-background">
										{cargosFiltrados.map((cargo, i) => {
											const selecionado = alvo?.tipo === "cargo" && alvo.dados.id === cargo.id;
											const legado = cargo.acimaDoBot && cargo.permissoes.length > 0;
											const clicavel = !cargo.acimaDoBot || legado;
											const mostrarDivisor =
												!!estado.bot &&
												cargo.position < estado.bot.posicao &&
												(i === 0 || cargosFiltrados[i - 1].position >= estado.bot.posicao);
											return (
												<div key={cargo.id}>
													{mostrarDivisor && <DivisorBot bot={estado.bot!} />}
													<button
														type="button"
														disabled={!clicavel}
														onClick={() => selecionar({ tipo: "cargo", dados: cargo })}
														className={cn(
															"group relative flex w-full items-center gap-3 border-b border-border py-2.5 pl-3 pr-3 text-left transition-colors last:border-b-0",
															selecionado
																? "bg-secondary"
																: clicavel
																	? "hover:bg-accent"
																	: "cursor-not-allowed",
															cargo.acimaDoBot && !selecionado && "bg-card"
														)}
													>
														{selecionado && <span className="absolute inset-y-0 left-0 w-0.5 bg-primary" />}
														<span className="w-8 shrink-0 text-right font-mono text-[11px] tabular-nums text-muted-foreground">
															{cargo.position}
														</span>
														<span
															className={cn(
																"flex h-8 w-8 shrink-0 items-center justify-center border border-border",
																cargo.acimaDoBot && "opacity-50 grayscale"
															)}
														>
															<CargoIcone cargo={cargo} />
														</span>
														<span className={cn("min-w-0 flex-1", cargo.acimaDoBot && "text-muted-foreground")}>
															<span className={cn("block truncate text-sm", selecionado ? "font-bold" : "font-medium")}>{cargo.name}</span>
															<span className="block text-[11px] text-muted-foreground">
																{legado
																	? `${cargo.permissoes.length} permiss${cargo.permissoes.length === 1 ? "ão antiga" : "ões antigas"} · clique p/ remover`
																	: cargo.permissoes.includes("posse")
																		? "Posse · acesso total"
																		: cargo.permissoes.length > 0
																			? `${cargo.permissoes.length} permiss${cargo.permissoes.length === 1 ? "ão" : "ões"}`
																			: "Sem permissões"}
															</span>
														</span>
														{cargo.acimaDoBot ? (
															<Tooltip>
																<TooltipTrigger asChild>
																	<span className="inline-flex shrink-0 items-center gap-1.5 border border-forte py-1 pl-1 pr-1 text-[11px] font-semibold text-foreground sm:pr-2.5">
																		<span className="flex h-5 w-5 items-center justify-center">
																			<Lock className="h-3 w-3" />
																		</span>
																		<span className="hidden sm:inline">Acima do bot</span>
																	</span>
																</TooltipTrigger>
																<TooltipContent side="left" className="max-w-56 text-xs">
																	Este cargo está acima do cargo do bot
																	{estado.bot ? ` (${estado.bot.cargo})` : ""} e não pode ser configurado. Mova o
																	cargo do bot para cima no Discord para liberar.
																</TooltipContent>
															</Tooltip>
														) : cargo.acimaDoEditor ? (
															<Tooltip>
																<TooltipTrigger asChild>
																	<span className="inline-flex shrink-0 items-center gap-1.5 border border-border py-1 pl-1 pr-1 text-[11px] font-medium text-muted-foreground sm:pr-2.5">
																		<span className="flex h-5 w-5 items-center justify-center">
																			<Lock className="h-3 w-3" />
																		</span>
																		<span className="hidden sm:inline">Acima de você</span>
																	</span>
																</TooltipTrigger>
																<TooltipContent side="left" className="max-w-56 text-xs">
																	Este cargo está no mesmo nível ou acima do seu cargo mais alto. Você só pode visualizar.
																</TooltipContent>
															</Tooltip>
														) : selecionado ? (
															<Check className="h-4 w-4 shrink-0" />
														) : cargo.permissoes.length > 0 ? (
															<span className="numero shrink-0 border border-forte px-2 py-0.5 text-[11px]">
																{cargo.permissoes.includes("posse") ? "Tudo" : cargo.permissoes.length}
															</span>
														) : null}
													</button>
												</div>
											);
										})}
										{estado.bot &&
											cargosFiltrados.length > 0 &&
											cargosFiltrados[cargosFiltrados.length - 1].position >= estado.bot.posicao && (
												<DivisorBot bot={estado.bot} />
											)}
									</div>
								</TooltipProvider>
							)}
						</div>
					) : (
						<div className="space-y-4">
							<div className="relative max-w-md">
								<Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
								<Input
									placeholder="Cole o ID do Discord (ex: 123456789012345678)"
									value={usuarioId}
									inputMode="numeric"
									onChange={(e) => setUsuarioId(e.target.value.trim())}
									className="pl-9 pr-10 font-mono"
								/>
								{buscandoUsuario && (
									<Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin" />
								)}
							</div>
							{erroUsuario && (
								<p className="text-sm text-destructive">{erroUsuario}</p>
							)}
							{estado.usuarios.length === 0 ? (
								<p className="text-sm text-muted-foreground">
									Nenhum usuário com permissões individuais ainda. Busque pelo ID acima.
								</p>
							) : (
								<div className="grid max-h-[19rem] gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
									{estado.usuarios.map((u) => {
										const selecionado = alvo?.tipo === "usuario" && alvo.dados.id === u.id;
										return (
											<button
												key={u.id}
												type="button"
												onClick={() => {
													setUsuarioId("");
													selecionar({ tipo: "usuario", dados: u });
												}}
												className={cn(
													"flex items-center gap-3 border p-3 text-left transition-all",
													selecionado
														? "border-primary bg-secondary"
														: "border-border bg-background hover:border-forte"
												)}
											>
												{u.avatar ? (
													<img src={u.avatar} alt="" className="h-9 w-9 rounded-foto object-cover" />
												) : (
													<span className="flex h-9 w-9 items-center justify-center bg-muted">
														<UserIcon className="h-4 w-4" />
													</span>
												)}
												<span className="min-w-0 flex-1">
													<span className={cn("block truncate text-sm", selecionado ? "font-bold" : "font-medium")}>
														{u.global_name || u.username}
													</span>
													<span className="block truncate text-[11px] text-muted-foreground">
														@{u.username} · {u.permissoes.length} permiss{u.permissoes.length === 1 ? "ão" : "ões"}
													</span>
												</span>
												{!u.editavel ? (
													<Lock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
												) : selecionado ? (
													<Check className="h-4 w-4 shrink-0" />
												) : null}
											</button>
										);
									})}
								</div>
							)}
						</div>
					)}
				</GlassPanel>

				{!alvo ? (
					<EmptyState
						icon={aba === "cargo" ? Shield : UserIcon}
						title="Nenhum alvo selecionado"
						description={
							aba === "cargo"
								? "Escolha um cargo acima para configurar as permissões dele."
								: "Busque um usuário pelo ID ou escolha um da lista acima."
						}
						className="min-h-[18rem]"
					/>
				) : (
					<section className="overflow-hidden border border-border bg-card">
						<div className="border-b border-border p-5">
							<div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
								<div className="flex min-w-0 items-center gap-4">
									{alvo.tipo === "cargo" ? (
										<span className="flex h-14 w-14 shrink-0 items-center justify-center border border-border">
											<CargoIcone cargo={alvo.dados} size="lg" />
										</span>
									) : alvo.dados.avatar ? (
										<img
											src={alvo.dados.avatar}
											alt=""
											className="h-14 w-14 shrink-0 rounded-foto object-cover"
										/>
									) : (
										<span className="flex h-14 w-14 shrink-0 items-center justify-center bg-muted">
											<UserIcon className="h-6 w-6" />
										</span>
									)}
									<div className="min-w-0">
										<p className="rotulo text-muted-foreground">
											{alvo.tipo === "cargo" ? "Editando cargo" : "Editando usuário"}
										</p>
										<h3 className="truncate text-xl font-extrabold tracking-tight">
											{nomeAlvo}
										</h3>
										<div className="flex items-center gap-1.5 text-xs text-muted-foreground">
											{alvo.tipo === "cargo" ? (
												<>Posição {alvo.dados.position} na hierarquia</>
											) : (
												<>
													@{alvo.dados.username} · <code className="font-mono">{alvo.dados.id}</code>
													<button
														type="button"
														className="p-0.5 hover:text-foreground"
														onClick={() => {
															navigator.clipboard.writeText(alvo.dados.id);
															toast({ title: "ID copiado!", duration: 1500 });
														}}
														aria-label="Copiar ID"
													>
														<Copy className="h-3 w-3" />
													</button>
												</>
											)}
										</div>
									</div>
								</div>

								<div className="flex items-center gap-4 md:w-80">
									<div className="flex-1 space-y-1.5">
										<div className="flex items-baseline justify-between">
											<span className="text-xs text-muted-foreground">Permissões ativas</span>
											<span className="numero text-sm">
												{temPosse ? "Todas" : `${rascunho.length}/${estado.permissoes.length}`}
											</span>
										</div>
										<div className="h-1.5 overflow-hidden bg-secondary">
											<div
												className="h-full bg-primary transition-all duration-500"
												style={{ width: `${progresso}%` }}
											/>
										</div>
									</div>
									{alvoEditavel && rascunho.length > 0 && (
										<Button
											variant="ghost"
											size="sm"
											className="shrink-0 text-muted-foreground hover:text-destructive"
											onClick={() => setRascunho((r) => r.filter((k) => !concediveis.has(k)))}
										>
											Limpar
										</Button>
									)}
								</div>
							</div>
						</div>

						<div className="space-y-6 p-5">
							{(alvo.tipo === "usuario" && alvo.dados.dono) ||
							(alvo.tipo === "usuario" && alvo.dados.id === user?.id && !estado.editor.dono) ||
							!alvo.dados.editavel ||
							temPosse ||
							efetivasExtras.length > 0 ? (
								<div className="grid gap-2 lg:grid-cols-2">
									{alvo.tipo === "usuario" && alvo.dados.dono && (
										<Aviso tom="primary" icon={Crown}>
											Este usuário é <b className="text-foreground">dono (DEVS)</b> e já tem acesso total. Donos só
											mudam pela variável DEVS do .env.
										</Aviso>
									)}
									{alvo.tipo === "usuario" && alvo.dados.id === user?.id && !estado.editor.dono && (
										<Aviso tom="amber" icon={Lock}>
											Você não pode editar suas próprias permissões.
										</Aviso>
									)}
									{alvo.tipo === "cargo" && alvo.dados.acimaDoBot && (
										<Aviso tom="amber" icon={Lock}>
											<b className="text-foreground">Cargo acima do bot.</b> Ele não pode ser configurado enquanto
											estiver acima de {estado.bot ? `“${estado.bot.cargo}”` : "o cargo do bot"} na hierarquia do
											Discord.
											{original.length > 0 && (
												<div className="mt-2">
													<Button
														size="sm"
														variant="outline"
														className="h-8 border-forte text-foreground hover:bg-muted hover:text-foreground"
														onClick={() => setRascunho([])}
														disabled={rascunho.length === 0}
													>
														Remover {original.length} permiss{original.length === 1 ? "ão antiga" : "ões antigas"}
													</Button>
												</div>
											)}
										</Aviso>
									)}
									{!alvo.dados.editavel &&
										!(alvo.tipo === "cargo" && alvo.dados.acimaDoBot) &&
										!(alvo.tipo === "usuario" && (alvo.dados.dono || alvo.dados.id === user?.id)) && (
											<Aviso tom="amber" icon={Lock}>
												{alvo.tipo === "usuario" && alvo.dados.bot
													? "Bots não podem receber permissões do painel."
													: "Este alvo está no mesmo nível ou acima do seu cargo mais alto. Você só pode visualizar."}
											</Aviso>
										)}
									{temPosse && (
										<Aviso tom="destructive" icon={AlertTriangle}>
											<b className="text-foreground">Posse</b> libera todas as páginas e comandos, mesmo os que estão
											desligados abaixo.
										</Aviso>
									)}
									{efetivasExtras.length > 0 && (
										<Aviso tom="primary" icon={Sparkles}>
											+{efetivasExtras.length} permiss{efetivasExtras.length === 1 ? "ão herdada" : "ões herdadas"} dos
											cargos deste usuário (marcadas como “via cargo”).
										</Aviso>
									)}
								</div>
							) : null}

							<div className="flex flex-col gap-3 2xl:flex-row 2xl:items-center 2xl:justify-between">
								<Segmentado
									valor={secaoEditor}
									onChange={setSecaoEditor}
									className="w-full sm:w-auto sm:self-start"
									opcoes={(["painel", "comandos"] as const).map((sec) => ({
										valor: sec,
										label: sec === "painel" ? "Páginas" : "Comandos",
										icon: sec === "painel" ? Key : Terminal,
										extra: (
											<span className="numero border border-current px-1.5 text-[11px]">
												{qtdSecao(sec)}/{totalSecao(sec)}
											</span>
										),
									}))}
								/>
								<div className="flex flex-wrap gap-1.5">
									{categoriasVisiveis.map((c) => {
										const perms = estado.permissoes.filter((p) => p.categoria === c);
										const ativas = perms.filter((p) => rascunho.includes(p.key)).length;
										return (
											<button
												key={c}
												type="button"
												onClick={() =>
													document.getElementById(`cat-${slug(c)}`)?.scrollIntoView({ behavior: "smooth", block: "start" })
												}
												className={cn(
													"border px-2.5 py-1 text-[11px] font-medium transition-colors",
													ativas > 0
														? "border-forte text-foreground hover:border-primary"
														: "border-border text-muted-foreground hover:border-forte hover:text-foreground"
												)}
											>
												{nomeCategoria(c)} <span className="numero">{ativas}/{perms.length}</span>
											</button>
										);
									})}
								</div>
							</div>

							{secaoEditor === "comandos" && (
								<Aviso tom="amber" icon={Terminal}>
									A permissão de um comando só vale quando ele está no modo{" "}
									<b className="text-foreground">Restrito</b>. Ajuste o modo no painel “Comandos do bot” abaixo.
								</Aviso>
							)}

							{categoriasVisiveis.map((categoria) => {
								const perms = estado.permissoes.filter((p) => p.categoria === categoria);
								const Icone = ICONES_CATEGORIA[categoria] ?? Key;
								const ativas = perms.filter((p) => rascunho.includes(p.key)).length;
								const podeAlgum = alvoEditavel && perms.some((p) => concediveis.has(p.key));
								return (
									<section key={categoria} id={`cat-${slug(categoria)}`} className="scroll-mt-6 space-y-3">
										<div className="flex items-center gap-3">
											<span className="flex h-8 w-8 items-center justify-center border border-border text-foreground">
												<Icone className="h-4 w-4" />
											</span>
											<div className="min-w-0 flex-1">
												<div className="flex items-center gap-2">
													<h4 className="text-sm font-bold">{nomeCategoria(categoria)}</h4>
													<span className="text-xs tabular-nums text-muted-foreground">
														{ativas}/{perms.length}
													</span>
												</div>
												<div className="mt-1 h-1 max-w-48 overflow-hidden bg-secondary">
													<div
														className="h-full bg-primary transition-all duration-500"
														style={{ width: `${(ativas / perms.length) * 100}%` }}
													/>
												</div>
											</div>
											{podeAlgum && (
												<div className="flex gap-1">
													<button
														type="button"
														className="px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
														onClick={() => definirCategoria(categoria, true)}
													>
														Todas
													</button>
													<button
														type="button"
														className="px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
														onClick={() => definirCategoria(categoria, false)}
													>
														Nenhuma
													</button>
												</div>
											)}
										</div>

										<div className="grid gap-2 md:grid-cols-2 2xl:grid-cols-3">
											{perms.map((p) => {
												const ativa = rascunho.includes(p.key);
												const herdada = !ativa && efetivasExtras.includes(p.key);
												const bloqueada = !alvoEditavel || !concediveis.has(p.key);
												const Ic = iconePermissao(p);
												return (
													<button
														key={p.key}
														type="button"
														role="switch"
														aria-checked={ativa}
														disabled={bloqueada}
														onClick={() => toggle(p.key)}
														className={cn(
															"group flex items-start gap-3 border p-3.5 text-left transition-all",
															ativa
																? "border-primary bg-secondary"
																: "border-border bg-background hover:border-forte",
															bloqueada && "cursor-not-allowed opacity-60 hover:border-border"
														)}
													>
														<span
															className={cn(
																"flex h-9 w-9 shrink-0 items-center justify-center transition-colors",
																ativa
																	? "bg-primary text-primary-foreground"
																	: herdada
																		? "border border-forte text-foreground"
																		: "border border-border text-muted-foreground group-hover:text-foreground"
															)}
														>
															<Ic className="h-4 w-4" />
														</span>
														<span className="min-w-0 flex-1 space-y-1">
															<span className="flex flex-wrap items-center gap-1.5">
																<span
																	className={cn(
																		"text-sm font-medium",
																		p.comando && "font-mono",
																		ativa && "font-bold"
																	)}
																>
																	{p.label}
																</span>
																{p.perigosa && (
																	<span className="border border-destructive px-1.5 py-px rotulo text-destructive">
																		Sensível
																	</span>
																)}
																{p.comando && (
																	<span
																		className={cn(
																			"border px-1.5 py-px rotulo",
																			ESTILO_MODO[p.comando.modo].badge
																		)}
																	>
																		{MODOS.find((m) => m.valor === p.comando!.modo)?.label}
																	</span>
																)}
																{herdada && (
																	<span className="border border-forte px-1.5 py-px rotulo text-foreground">
																		via cargo
																	</span>
																)}
																{bloqueada && alvoEditavel && <Lock className="h-3 w-3 text-muted-foreground" />}
															</span>
															<span className="line-clamp-2 block text-xs leading-relaxed text-muted-foreground">
																{p.desc}
															</span>
														</span>
														<Toggle ativo={ativa} />
													</button>
												);
											})}
										</div>
									</section>
								);
							})}
						</div>
					</section>
				)}

				<GlassPanel
					icon={Terminal}
					title="Comandos do bot"
					description="Escolha quem pode usar cada comando. Em Restrito, libere o comando para cargos/usuários no editor acima."
				>
					<div className="space-y-4">
						<div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
							<Segmentado
								valor={filtroTipo}
								onChange={setFiltroTipo}
								className="w-full overflow-x-auto md:w-auto"
								opcoes={[
									{ valor: "todos" as const, label: "Todos", icon: Terminal },
									...TIPOS_COMANDO.map((t) => ({ valor: t.valor, label: t.label, icon: ICONE_TIPO_COMANDO[t.valor] })),
								].map((o) => ({
									...o,
									extra: (
										<span className="numero border border-current px-1.5 text-[11px]">
											{contagemTipo(o.valor)}
										</span>
									),
								}))}
							/>
							<div className="relative w-full md:max-w-xs">
								<Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
								<Input
									placeholder="Buscar comando..."
									value={buscaComando}
									onChange={(e) => setBuscaComando(e.target.value)}
									className="h-9 pl-9"
								/>
							</div>
						</div>

						<div className="flex flex-col gap-3 border border-border bg-background p-3 lg:flex-row lg:items-center lg:justify-between">
						<div className="flex flex-wrap items-center gap-1.5">
							<span className="mr-1 rotulo text-muted-foreground">
								Modo
							</span>
							{(
								[
									{ valor: "todos", label: "Todos", n: comandosDoTipo.length },
									...MODOS.map((m) => ({
										valor: m.valor,
										label: m.label,
										n: comandosDoTipo.filter((p) => p.comando!.modo === m.valor).length,
									})),
								] as { valor: "todos" | ModoComando; label: string; n: number }[]
							).map((f) => (
								<button
									key={f.valor}
									type="button"
									onClick={() => setFiltroModo(f.valor)}
									className={cn(
										"border px-3 py-1 text-xs font-medium transition-colors",
										filtroModo === f.valor
											? f.valor === "todos"
												? "border-primary bg-primary text-primary-foreground"
												: cn("border-transparent", ESTILO_MODO[f.valor].ativo)
											: "border-border text-muted-foreground hover:border-forte hover:text-foreground"
									)}
								>
									{f.label} <span className="numero">{f.n}</span>
								</button>
							))}
						</div>
						<div className="flex flex-wrap items-center gap-2">
							<span className="text-xs text-muted-foreground">
								Aplicar aos <b className="tabular-nums text-foreground">{loteConfiguravel.length}</b> filtrados:
							</span>
							{salvandoLote && <Loader2 className="h-4 w-4 animate-spin" />}
							{MODOS.map((m) => (
								<button
									key={m.valor}
									type="button"
									title={m.desc}
									disabled={salvandoLote || loteConfiguravel.length === 0}
									onClick={() => definirModoLote(loteConfiguravel, m.valor)}
									className={cn(
										"border px-2.5 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
										m.valor === "padrao"
											? "border-border text-muted-foreground hover:bg-secondary hover:text-foreground"
											: m.valor === "restrito"
												? "border-forte text-foreground hover:bg-muted"
												: "border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground"
									)}
								>
									{m.valor === "padrao" ? "Restaurar padrão" : m.valor === "restrito" ? "Restringir" : "Desativar"}
								</button>
							))}
						</div>
						</div>

						{comandosLista.length === 0 ? (
							<p className="py-8 text-center text-sm text-muted-foreground">Nenhum comando encontrado.</p>
						) : (
							<div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
								{comandosLista.map((p) => {
									const c = p.comando!;
									const podeConfigurar = concediveis.has(p.key);
									const acessos = acessosPorChave.get(p.key) ?? 0;
									const Ic = ICONE_TIPO_COMANDO[c.tipo] ?? Terminal;
									return (
										<div
											key={p.key}
											className={cn(
												"flex flex-col gap-3 border p-4 transition-colors",
												c.modo === "padrao"
													? "border-border bg-background"
													: c.modo === "restrito"
														? "border-primary bg-background"
														: "border-destructive bg-background"
											)}
										>
											<div className="flex items-start gap-3">
												<span className="flex h-9 w-9 shrink-0 items-center justify-center border border-border text-foreground">
													<Ic className="h-4 w-4" />
												</span>
												<div className="min-w-0 flex-1">
													<div className="flex flex-wrap items-center gap-2">
														<code className="font-mono text-sm font-semibold">{p.label}</code>
														<span className="border border-border px-1.5 py-px rotulo text-muted-foreground">
															{TIPOS_COMANDO.find((t) => t.valor === c.tipo)?.label} · {c.grupo}
														</span>
													</div>
													<p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{p.desc}</p>
												</div>
												{salvandoModo === p.key && <Loader2 className="h-4 w-4 shrink-0 animate-spin" />}
											</div>

											<div className="flex flex-wrap gap-1.5 text-[11px]">
												{c.aliases.length > 0 && (
													<span className="border border-border px-1.5 py-0.5 text-muted-foreground">
														aliases: {c.aliases.join(", ")}
													</span>
												)}
												<span className="border border-border px-1.5 py-0.5 text-muted-foreground">
													nativo: {c.nativas.length ? c.nativas.join(", ") : "livre"}
												</span>
												{c.modo === "restrito" && (
													<span className="border border-forte px-1.5 py-0.5 font-medium text-foreground">
														{acessos} cargo(s)/usuário(s) liberado(s)
													</span>
												)}
											</div>

											<div
												className={cn(
													"mt-auto grid grid-cols-3 border border-border bg-background",
													!podeConfigurar && "opacity-50"
												)}
												title={podeConfigurar ? undefined : "Você não possui a permissão deste comando"}
											>
												{MODOS.map((m) => (
													<button
														key={m.valor}
														type="button"
														title={m.desc}
														disabled={!podeConfigurar || salvandoModo === p.key}
														onClick={() => definirModo(p, m.valor)}
														className={cn(
															"py-2 text-xs font-medium transition-colors disabled:cursor-not-allowed",
															c.modo === m.valor ? ESTILO_MODO[m.valor].ativo : "text-muted-foreground hover:text-foreground"
														)}
													>
														{m.label}
													</button>
												))}
											</div>
										</div>
									);
								})}
							</div>
						)}
					</div>
				</GlassPanel>
			</div>

			<UnsavedChangesAlert show={hasChanges} onSave={handleSave} onDiscard={handleDiscard} loading={isSaving} />
		</>
	);
}
