"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
	AlertTriangle,
	ChevronRight,
	Gavel,
	PhoneOff,
	Recycle,
	ShieldAlert,
	ShieldCheck,
	Users,
	Zap,
	type LucideIcon
} from "lucide-react";
import { Carregando, EmptyState, GlassPanel, Section, StatusPill } from "@/components/dash-ui";
import { useAuth } from "@/hooks/use-auth";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

export type AbaCentral = "visao" | "antinuke" | "acoes_massa" | "membros";

interface Sistema {
	chave: string;
	ativo: boolean;
	detalhe: string;
}

const INFO: Record<
	string,
	{ nome: string; desc: string; icone: LucideIcon; aba?: AbaCentral; href?: string; grupo: "aqui" | "outras" }
> = {
	antinuke: {
		nome: "Anti-Nuke",
		desc: "Ninguém fora da whitelist cria, edita ou apaga cargos, canais e figurinhas.",
		icone: ShieldAlert,
		aba: "antinuke",
		grupo: "aqui",
	},
	acoes_massa: {
		nome: "Ações em massa",
		desc: "Ban, kick e castigo em sequência: pune e desfaz.",
		icone: Zap,
		aba: "acoes_massa",
		grupo: "aqui",
	},
	membros_chat: {
		nome: "Membros & Chat",
		desc: "Anti-bots, contas fakes, anti-spam e anti menção.",
		icone: Users,
		aba: "membros",
		grupo: "aqui",
	},
	recriacao: {
		nome: "Sistema de Recriação",
		desc: "Recria o que for apagado e guarda backups.",
		icone: Recycle,
		href: "/dashboard/protecao/recriacao",
		grupo: "outras",
	},
	cargos: {
		nome: "Proteção de Cargos",
		desc: "Quem pode dar cada cargo, com avisos.",
		icone: ShieldCheck,
		href: "/dashboard/protecao/protecaocargos",
		grupo: "outras",
	},
	disconnect: {
		nome: "Proteção de Voz",
		desc: "Avisos e punição para quem desconecta, move, silencia ou ensurdece.",
		icone: PhoneOff,
		href: "/dashboard/protecao/disconnect",
		grupo: "outras",
	},
	bans: {
		nome: "Bans & Blacklists",
		desc: "Limite de bans por cargo, ranking e blacklists.",
		icone: Gavel,
		href: "/dashboard/protecao/bans-blacklists",
		grupo: "outras",
	},
};

function Card({ s, irPara }: { s: Sistema; irPara: (aba: AbaCentral) => void }) {
	const info = INFO[s.chave];
	if (!info) return null;
	const conteudo = (
		<>
			<span
				className={cn(
					"flex h-10 w-10 shrink-0 items-center justify-center border",
					s.ativo ? "border-forte text-foreground" : "border-border text-muted-foreground"
				)}
			>
				<info.icone className="h-5 w-5" />
			</span>
			<div className="min-w-0 flex-1 text-left">
				<div className="flex flex-wrap items-center gap-2">
					<p className="text-sm font-bold">{info.nome}</p>
					<StatusPill active={s.ativo} activeLabel="Ativa" inactiveLabel="Desligada" />
				</div>
				<p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{info.desc}</p>
				<p className="mt-1.5 text-xs font-medium">{s.detalhe}</p>
			</div>
			<ChevronRight className="h-4 w-4 shrink-0 self-center text-muted-foreground transition-colors group-hover:text-foreground" />
		</>
	);
	const classe = "group flex w-full items-start gap-3 bg-card p-4 transition-colors hover:bg-accent";
	return info.aba ? (
		<button type="button" className={classe} onClick={() => irPara(info.aba as AbaCentral)}>
			{conteudo}
		</button>
	) : (
		<Link href={info.href || "#"} className={cn(classe, "md:last:odd:col-span-2")}>
			{conteudo}
		</Link>
	);
}

export function AbaVisaoGeral({ irPara }: { irPara: (aba: AbaCentral) => void }) {
	const { canAccessPath } = useAuth();
	const [dados, setDados] = useState<{ sistemas: Sistema[]; logs_protecao: number } | null>(null);
	const [erro, setErro] = useState<string | null>(null);

	useEffect(() => {
		api
			.get("/api/protecao/resumo")
			.then((res) => {
				if (!res?.sucesso) throw new Error(res?.erro || "Falha ao carregar");
				setDados(res);
			})
			.catch((e: any) => setErro(e?.message || "Falha ao carregar"));
	}, []);

	if (erro) return <EmptyState icon={AlertTriangle} title="Não consegui carregar" description={erro} />;
	if (!dados) {
		return (
			<Carregando />
		);
	}

	const visiveis = dados.sistemas.filter((s) => {
		const info = INFO[s.chave];
		return info && (!info.href || canAccessPath(info.href));
	});
	const aqui = visiveis.filter((s) => INFO[s.chave].grupo === "aqui");
	const outras = visiveis.filter((s) => INFO[s.chave].grupo === "outras");
	const ativas = dados.sistemas.filter((s) => s.ativo).length;

	return (
		<div className="space-y-6">
			<GlassPanel bodyClassName="flex flex-wrap items-center gap-x-6 gap-y-4">
				<div className="flex items-baseline gap-2">
					<span className="numero text-4xl leading-none">{ativas}</span>
					<span className="text-sm text-muted-foreground">de {dados.sistemas.length} proteções ativas</span>
				</div>
				<div aria-hidden className="flex min-w-[160px] flex-1 gap-1">
					{dados.sistemas.map((s) => (
						<span key={s.chave} className={cn("h-2 flex-1 border", s.ativo ? "border-primary bg-primary" : "border-forte")} />
					))}
				</div>
			</GlassPanel>

			{dados.logs_protecao === 0 && (
				<Link
					href="/dashboard/servidor/logs"
					className="flex items-center gap-3 border border-forte bg-card p-4 text-sm transition-colors hover:bg-accent"
				>
					<AlertTriangle className="h-5 w-5 shrink-0" />
					Nenhuma log de proteção está ligada: o que as proteções fizerem não aparece no Discord. Ative na aba Proteção das Logs.
				</Link>
			)}

			<Section label="Nesta página">
				<div className="grid gap-px border border-border bg-border lg:grid-cols-3">
					{aqui.map((s) => (
						<Card key={s.chave} s={s} irPara={irPara} />
					))}
				</div>
			</Section>
			{outras.length > 0 && (
				<Section label="Outras proteções">
					<div className="grid gap-px border border-border bg-border md:grid-cols-2">
						{outras.map((s) => (
							<Card key={s.chave} s={s} irPara={irPara} />
						))}
					</div>
				</Section>
			)}
		</div>
	);
}
