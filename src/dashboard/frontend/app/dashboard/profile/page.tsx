"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CalendarDays, Clock, Crown, Diamond, KeyRound, MessageSquare, ShieldAlert, Ticket } from "lucide-react";
import { Carregando, EmptyState, FotoUsuario, GlassPanel, Section, StatTile } from "@/components/dash-ui";
import { Rotulo } from "@/components/marca/Rotulo";
import { Badge } from "@/components/ui/badge";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

type Perfil = {
	sucesso: boolean;
	usuario: { id: string; nome: string; username: string; avatar: string; banner: string | null; cor_banner: string | null; criado: string | null };
	membro: { apelido: string | null; entrou: string | null; impulsionando: string | null; cargos: { id: string; nome: string; cor: string }[] } | null;
	servidor: { nome: string; icone: string | null } | null;
	acesso: { dono: boolean; total: number; perigosas: number; permissoes: { key: string; label: string; categoria: string; perigosa: boolean }[] };
	atividade: {
		mensagens_total: number;
		mensagens_mes: number;
		tempo_call_ms: number;
		tickets_abertos: number;
		tickets_total: number;
		tickets_atendidos: number;
		vip: { tipo: string; ate: string } | null;
	};
};

const data = (d: string | null) => (d ? new Date(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }) : "-");
function horas(ms: number) {
	const h = Math.floor(ms / 3_600_000);
	const m = Math.floor((ms % 3_600_000) / 60_000);
	return h ? `${h}h ${m}min` : `${m}min`;
}

export default function PerfilPage() {
	const [perfil, setPerfil] = useState<Perfil | null>(null);
	const [erro, setErro] = useState<string | null>(null);

	useEffect(() => {
		api
			.get("/api/user/perfil")
			.then((r: Perfil) => setPerfil(r))
			.catch((e: any) => setErro(e?.message || "Erro ao carregar"));
	}, []);

	const porCategoria = useMemo(() => {
		const m = new Map<string, Perfil["acesso"]["permissoes"]>();
		for (const p of perfil?.acesso.permissoes || []) {
			if (!m.has(p.categoria)) m.set(p.categoria, []);
			m.get(p.categoria)?.push(p);
		}
		return [...m.entries()];
	}, [perfil]);

	if (erro)
		return (
			<div className="p-4 md:p-6">
				<EmptyState icon={AlertTriangle} title="Não consegui carregar o perfil" description={erro} />
			</div>
		);
	if (!perfil) return <Carregando />;

	const { usuario: u, membro, acesso, atividade: a } = perfil;
	const fatos = [
		{ icone: CalendarDays, nome: "Conta criada", valor: data(u.criado) },
		{ icone: CalendarDays, nome: "Entrou no servidor", valor: data(membro?.entrou ?? null) },
		{ icone: Ticket, nome: "Tickets abertos", valor: `${a.tickets_abertos} / ${a.tickets_total} no total` },
		{ icone: Diamond, nome: "VIP", valor: a.vip ? `até ${data(a.vip.ate)}` : "Nenhum" },
	];

	return (
		<div className="space-y-6 p-4 md:p-6">
			<div className="border border-border bg-card">
				<div
					className={cn("h-32 border-b border-border bg-secondary bg-cover bg-center md:h-44", !u.banner && !u.cor_banner && "pontos")}
					style={u.banner ? { backgroundImage: `url(${u.banner})` } : u.cor_banner ? { backgroundColor: u.cor_banner } : undefined}
				/>
				<div className="flex flex-col gap-4 px-4 pb-5 sm:flex-row sm:items-end md:px-6 md:pb-6">
					<FotoUsuario src={u.avatar} className="-mt-12 h-24 w-24 border border-forte bg-card md:h-28 md:w-28" />
					<div className="min-w-0 flex-1 space-y-1.5">
						<Rotulo>{acesso.dono ? "Dono do painel" : "Membro da equipe"}</Rotulo>
						<h1 className="titulo break-words">{membro?.apelido || u.nome}</h1>
						<p className="flex flex-wrap gap-x-3 font-mono text-xs text-muted-foreground">
							<span>@{u.username}</span>
							<span>{u.id}</span>
						</p>
					</div>
					<div className="flex flex-wrap gap-2">
						{acesso.dono && (
							<Badge className="gap-1.5 text-[11px]">
								<Crown className="h-3 w-3" /> Dono
							</Badge>
						)}
						{a.vip && (
							<Badge variant="secondary" className="gap-1.5 text-[11px]">
								<Diamond className="h-3 w-3" /> {a.vip.tipo}
							</Badge>
						)}
						{membro?.impulsionando && (
							<Badge variant="outline" className="text-[11px]">
								Impulsionando desde {data(membro.impulsionando)}
							</Badge>
						)}
					</div>
				</div>
			</div>

			<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
				<StatTile icon={MessageSquare} label="Mensagens este mês" value={a.mensagens_mes.toLocaleString("pt-BR")} />
				<StatTile icon={MessageSquare} label="Mensagens no total" value={a.mensagens_total.toLocaleString("pt-BR")} />
				<StatTile icon={Clock} label="Tempo em call" value={horas(a.tempo_call_ms)} />
				<StatTile icon={Ticket} label="Tickets atendidos" value={a.tickets_atendidos} />
			</div>

			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
				<Section label="Acesso ao painel">
					<GlassPanel
						icon={KeyRound}
						title={acesso.dono ? "Acesso total (DEVS)" : `${acesso.total} permissão(ões)`}
						description={acesso.perigosas ? `${acesso.perigosas} delas são sensíveis.` : undefined}
						bodyClassName="p-0"
					>
						{porCategoria.length === 0 && <p className="p-5 text-sm text-muted-foreground">Sem permissões do painel.</p>}
						<div className="divide-y divide-border">
							{porCategoria.map(([cat, perms]) => (
								<div key={cat} className="grid gap-3 px-5 py-4 md:grid-cols-[150px_minmax(0,1fr)]">
									<p className="rotulo break-words pt-1 text-muted-foreground">{cat}</p>
									<div className="flex flex-wrap gap-1.5">
										{perms.map((p) => (
											<span key={p.key} className={cn("flex items-center gap-1.5 border px-2.5 py-1 text-xs", p.perigosa ? "border-forte font-semibold" : "border-border text-muted-foreground")}>
												{p.perigosa && <ShieldAlert aria-label="Sensível" className="h-3 w-3 shrink-0" />}
												{p.label}
											</span>
										))}
									</div>
								</div>
							))}
						</div>
					</GlassPanel>
				</Section>

				<Section label="No servidor">
					<div className="divide-y divide-border border border-border bg-card">
						{perfil.servidor && (
							<div className="flex items-center gap-3 px-5 py-4">
								<FotoUsuario src={perfil.servidor.icone} className="h-10 w-10" />
								<p className="min-w-0 truncate font-bold">{perfil.servidor.nome}</p>
							</div>
						)}
						<dl className="divide-y divide-border text-sm">
							{fatos.map((f) => (
								<div key={f.nome} className="flex items-center justify-between gap-4 px-5 py-3">
									<dt className="flex items-center gap-2 text-muted-foreground">
										<f.icone className="h-3.5 w-3.5 shrink-0" /> {f.nome}
									</dt>
									<dd className="numero text-right text-[13px]">{f.valor}</dd>
								</div>
							))}
						</dl>
						<div className="space-y-3 px-5 py-4">
							<p className="rotulo text-muted-foreground">Cargos · {membro?.cargos.length ?? 0}</p>
							<div className="flex flex-wrap gap-1.5">
								{(membro?.cargos || []).map((c) => (
									<span key={c.id} className="flex items-center gap-1.5 border border-border bg-background px-2 py-1 text-xs">
										<span className="h-2 w-2 shrink-0" style={{ backgroundColor: c.cor === "#000000" ? "#99aab5" : c.cor }} />
										{c.nome}
									</span>
								))}
								{!membro && <p className="text-sm text-muted-foreground">Você não está no servidor.</p>}
							</div>
						</div>
					</div>
				</Section>
			</div>
		</div>
	);
}
