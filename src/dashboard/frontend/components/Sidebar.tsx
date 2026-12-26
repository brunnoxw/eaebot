"use client";

import { BotaoAtualizacao } from "@/components/atualizacao/BotaoAtualizacao";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Rotulo } from "@/components/marca/Rotulo";
import { Marca } from "@/components/marca/Logo";
import { cn } from "@/lib/utils";
import {
	Activity,
	ArrowUpDown,
	AudioLines,
	BadgeCheck,
	Ban,
	ChevronDown,
	Clock,
	Crown,
	Eye,
	Gavel,
	Gem,
	Headphones,
	HeartHandshake,
	Home,
	Instagram,
	KeyRound,
	MessageCircle,
	MessageSquare,
	Mic,
	MousePointerClick,
	PhoneOff,
	PlusCircle,
	RefreshCw,
	Repeat,
	ScrollText,
	Server,
	Settings,
	ShieldCheck,
	Smile,
	Star,
	Ticket,
	Trophy,
	UserCheck,
	UserCog,
	UserPlus,
	Users,
	VenetianMask,
	Wrench,
} from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSidebar } from "@/contexts/SidebarContext";
import { useAuth } from "@/hooks/use-auth";

interface SidebarItem {
	title: string;
	icon: React.ComponentType<{ className?: string }>;
	href: string;
}

interface SidebarSection {
	title: string;
	items: SidebarItem[];
}

const INICIO: SidebarItem = { title: "Início", icon: Home, href: "/dashboard" };

const SECOES: SidebarSection[] = [
	{
		title: "Bot",
		items: [
			{ title: "Configurações", icon: Settings, href: "/dashboard/gerais/configuracoes" },
			{ title: "Mensagens do Bot", icon: MessageSquare, href: "/dashboard/gerais/mensagens-bot" },
			{ title: "Emojis", icon: Smile, href: "/dashboard/gerais/emojis" },
			{ title: "Permissões", icon: KeyRound, href: "/dashboard/gerais/permissoes" },
		],
	},
	{
		title: "Proteção",
		items: [
			{ title: "Proteção do Servidor", icon: Server, href: "/dashboard/protecao/protecaoservidor" },
			{ title: "Proteção de Cargos", icon: ShieldCheck, href: "/dashboard/protecao/protecaocargos" },
			{ title: "Proteção de Voz", icon: PhoneOff, href: "/dashboard/protecao/disconnect" },
			{ title: "Sistema de Recriação", icon: RefreshCw, href: "/dashboard/protecao/recriacao" },
			{ title: "Whitelist Global", icon: BadgeCheck, href: "/dashboard/protecao/whitelistglobal" },
		],
	},
	{
		title: "Moderação",
		items: [
			{ title: "Moderação", icon: Gavel, href: "/dashboard/servidor/moderacao" },
			{ title: "Bans & Blacklists", icon: Ban, href: "/dashboard/protecao/bans-blacklists" },
			{ title: "Auditoria", icon: ScrollText, href: "/dashboard/servidor/auditoria" },
			{ title: "Logs", icon: Eye, href: "/dashboard/servidor/logs" },
			{ title: "Ferramentas", icon: Wrench, href: "/dashboard/utilitarios/ferramentas" },
		],
	},
	{
		title: "Membros",
		items: [
			{ title: "Boas-vindas & Adeus", icon: MessageCircle, href: "/dashboard/servidor/boasvindas" },
			{ title: "Verificação", icon: Users, href: "/dashboard/servidor/whitelist" },
			{ title: "Autorole", icon: UserCheck, href: "/dashboard/servidor/autorole" },
			{ title: "Cargos por Botão", icon: MousePointerClick, href: "/dashboard/servidor/cargosbotao" },
			{ title: "Gerenciar Cargos", icon: UserCog, href: "/dashboard/servidor/gerenciarcargos" },
			{ title: "Panela", icon: Gem, href: "/dashboard/servidor/panela" },
		],
	},
	{
		title: "Canais e calls",
		items: [
			{ title: "Mensagens Automáticas", icon: Repeat, href: "/dashboard/servidor/mensagens" },
			{ title: "Contadores", icon: Activity, href: "/dashboard/servidor/contadores" },
			{ title: "Call Control", icon: Headphones, href: "/dashboard/servidor/callcontrol" },
			{ title: "Calls Automáticas", icon: AudioLines, href: "/dashboard/servidor/callsautomaticas" },
			{ title: "Unmute", icon: Mic, href: "/dashboard/servidor/unmute" },
		],
	},
	{
		title: "Equipe",
		items: [
			{ title: "Tickets", icon: Ticket, href: "/dashboard/outros/tickets" },
			{ title: "Mig & Rec", icon: UserPlus, href: "/dashboard/staff/migracao" },
			{ title: "Tempo em Call", icon: Clock, href: "/dashboard/staff/tempocall" },
			{ title: "Movimentação de Chat", icon: ArrowUpDown, href: "/dashboard/staff/movchat" },
		],
	},
	{
		title: "Comunidade",
		items: [
			{ title: "Instagram", icon: Instagram, href: "/dashboard/social/instagram" },
			{ title: "Influencers", icon: Star, href: "/dashboard/social/influencers" },
			{ title: "Tellonym", icon: VenetianMask, href: "/dashboard/social/tellonym" },
			{ title: "Família", icon: HeartHandshake, href: "/dashboard/social/familia" },
			{ title: "Primeira Dama", icon: Crown, href: "/dashboard/social/primeiradama" },
			{ title: "VIPs", icon: Trophy, href: "/dashboard/outros/vips" },
		],
	},
];

const CHAVE_FECHADAS = "sidebar:fechadas";

function lerFechadas(): string[] {
	try {
		const salvo = JSON.parse(localStorage.getItem(CHAVE_FECHADAS) || "[]");
		return Array.isArray(salvo) ? salvo : [];
	} catch {
		return [];
	}
}

function ItemMenu({ item, ativo, onClick }: { item: SidebarItem; ativo: boolean; onClick?: () => void }) {
	return (
		<Link
			href={item.href}
			onClick={onClick}
			aria-current={ativo ? "page" : undefined}
			className={cn(
				"group flex h-8 items-center gap-3 px-3 text-sm transition-colors",
				ativo ? "bg-primary font-semibold text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground"
			)}
		>
			<item.icon className={cn("h-4 w-4 shrink-0 transition-colors", ativo ? "text-primary-foreground" : "text-muted-foreground group-hover:text-foreground")} />
			<span className="truncate">{item.title}</span>
		</Link>
	);
}

function SidebarContent({ className, onLinkClick }: { className?: string; onLinkClick?: () => void }) {
	const pathname = usePathname();
	const { canAccessPath } = useAuth();
	const estaEm = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
	const idBase = useId();
	const [fechadas, setFechadas] = useState<string[]>([]);
	useEffect(() => setFechadas(lerFechadas()), []);

	const alternar = (titulo: string) => {
		const novas = fechadas.includes(titulo) ? fechadas.filter((x) => x !== titulo) : [...fechadas, titulo];
		setFechadas(novas);
		try {
			localStorage.setItem(CHAVE_FECHADAS, JSON.stringify(novas));
		} catch {}
	};
	const secoes = SECOES.map((s) => ({ ...s, items: s.items.filter((item) => canAccessPath(item.href)) })).filter((s) => s.items.length > 0);
	const navRef = useRef<HTMLElement>(null);
	const totalSecoes = secoes.length;
	useEffect(() => {
		navRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest" });
	}, [pathname, totalSecoes]);

	return (
		<div className={cn("flex h-full w-full flex-col border-r border-sidebar-border bg-sidebar md:w-64", className)}>
			<div className="flex h-16 flex-shrink-0 items-center border-b border-sidebar-border px-5">
				<Link href="/dashboard" className="flex items-center gap-2" onClick={onLinkClick}>
					<Marca tamanho={34} />
				</Link>
			</div>

			<nav ref={navRef} aria-label="Páginas do painel" className="flex-1 overflow-y-auto scrollbar-thin">
				{canAccessPath(INICIO.href) && (
					<div className="p-3">
						<ItemMenu item={INICIO} ativo={pathname === INICIO.href} onClick={onLinkClick} />
					</div>
				)}
				{secoes.map((secao, i) => {
					const aberta = !fechadas.includes(secao.title);
					const temAtiva = secao.items.some((item) => estaEm(item.href));
					const visiveis = aberta ? secao.items : secao.items.filter((item) => estaEm(item.href));
					const idLista = `${idBase}-${i}`;
					return (
						<div key={secao.title} className="border-t border-sidebar-border px-3 py-2">
							<button
								type="button"
								onClick={() => alternar(secao.title)}
								aria-expanded={aberta}
								aria-controls={idLista}
								className="group flex h-8 w-full items-center justify-between px-3 text-left"
							>
								<Rotulo className={cn("transition-colors group-hover:text-foreground", temAtiva && "text-foreground")}>{secao.title}</Rotulo>
								<ChevronDown className={cn("h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:text-foreground", !aberta && "-rotate-90")} />
							</button>
							<div id={idLista} className="space-y-0.5">
								{visiveis.map((item) => (
									<ItemMenu key={item.href} item={item} ativo={estaEm(item.href)} onClick={onLinkClick} />
								))}
							</div>
						</div>
					);
				})}
			</nav>

			<div className="flex-shrink-0 space-y-2 border-t border-sidebar-border p-3">
				<BotaoAtualizacao />
				<Button variant="outline" className="h-9 w-full justify-start border-border text-muted-foreground hover:text-foreground" asChild>
					<Link href="/componentes" onClick={onLinkClick}>
						<PlusCircle className="mr-3 h-4 w-4" />
						Componentes
					</Link>
				</Button>
			</div>
		</div>
	);
}

export function Sidebar() {
	return (
		<div className="fixed inset-y-0 left-0 z-40 hidden w-64 md:block">
			<SidebarContent />
		</div>
	);
}

export function MobileSidebar() {
	const { open, setOpen } = useSidebar();

	const handleLinkClick = () => {
		setOpen(false);
	};

	return (
		<Sheet open={open} onOpenChange={setOpen}>
			<SheetContent side="left" className="p-0 w-[260px] max-w-[75vw]">
				<SidebarContent onLinkClick={handleLinkClick} />
			</SheetContent>
		</Sheet>
	);
}
