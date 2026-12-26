"use client";

import { AlertTriangle, ExternalLink, Sparkles, TrendingUp, Wrench, type LucideIcon } from "lucide-react";
import { ComandoTerminal } from "@/components/marca/Terminal";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SectionLabel } from "@/components/dash-ui";
import type { VersaoNova } from "@/hooks/use-atualizacao";
import { cn } from "@/lib/utils";

const PASSOS = [
	{ texto: "Pare o bot e baixe o código novo", comando: "git pull" },
	{ texto: "Instale o que mudou", comando: "npm run install:all" },
	{ texto: "Só em produção: gere o painel de novo", comando: "npm run build:frontend" },
];

const TIPOS: { busca: RegExp; icone: LucideIcon; alerta?: boolean }[] = [
	{ busca: /novidade|novo/i, icone: Sparkles },
	{ busca: /melhoria/i, icone: TrendingUp },
	{ busca: /corre/i, icone: Wrench },
	{ busca: /aten|importante/i, icone: AlertTriangle, alerta: true },
];

interface Bloco {
	titulo: string;
	linhas: { texto: string; item: boolean }[];
}

function separar(notas: string) {
	const blocos: Bloco[] = [{ titulo: "", linhas: [] }];
	for (const linha of notas.split("\n")) {
		if (!linha.trim()) continue;
		const titulo = linha.match(/^#{1,6}\s+(.+)/)?.[1];
		if (titulo) {
			blocos.push({ titulo: titulo.replace(/^[^\p{L}\p{N}]+/u, "").replace(/[*_`]/g, ""), linhas: [] });
			continue;
		}
		const item = linha.match(/^\s*[-*+]\s+(.+)/)?.[1];
		blocos[blocos.length - 1].linhas.push({ texto: item ?? linha.trim(), item: !!item });
	}
	return blocos.filter((b) => b.linhas.length > 0);
}

function Texto({ texto }: { texto: string }) {
	return (
		<>
			{texto
				.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
				.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
				.map((parte, i) => {
					if (/^\*\*.+\*\*$/.test(parte)) return <b key={i} className="font-semibold text-foreground">{parte.slice(2, -2)}</b>;
					if (/^`.+`$/.test(parte)) return <code key={i} className="border border-border bg-card px-1 font-mono text-xs text-foreground">{parte.slice(1, -1)}</code>;
					return parte;
				})}
		</>
	);
}

function Notas({ texto }: { texto: string }) {
	const blocos = separar(texto);
	if (!blocos.length) return <p className="text-sm text-muted-foreground">Esta versão não tem descrição.</p>;
	return (
		<div className="space-y-5">
			{blocos.map((bloco, i) => {
				const tipo = TIPOS.find((t) => t.busca.test(bloco.titulo));
				const Icone = tipo?.icone;
				return (
					<div key={i} className={cn("space-y-2.5", tipo?.alerta && "border border-primary p-4")}>
						{bloco.titulo && (
							<p className="flex items-center gap-2 text-sm font-bold">
								{Icone && <Icone className="h-4 w-4 shrink-0" />}
								{bloco.titulo}
							</p>
						)}
						<div className="space-y-1.5 text-sm leading-relaxed text-muted-foreground">
							{bloco.linhas.map((linha, k) => (
								<p key={k} className={cn(linha.item && "flex gap-2")}>
									{linha.item && <span aria-hidden>–</span>}
									<span className="min-w-0 break-words">
										<Texto texto={linha.texto} />
									</span>
								</p>
							))}
						</div>
					</div>
				);
			})}
		</div>
	);
}

export function DialogAtualizacao({
	nova,
	atual,
	aberto,
	onOpenChange,
}: {
	nova: VersaoNova;
	atual: string;
	aberto: boolean;
	onOpenChange: (aberto: boolean) => void;
}) {
	return (
		<Dialog open={aberto} onOpenChange={onOpenChange}>
			<DialogContent className="flex max-h-[85vh] flex-col gap-0 p-0 sm:max-w-xl">
				<DialogHeader className="border-b border-border p-6 text-left">
					<DialogTitle className="break-words">{nova.titulo}</DialogTitle>
					<DialogDescription>
						Você usa a <span className="numero text-foreground">{atual}</span> e já saiu a{" "}
						<span className="numero text-foreground">{nova.versao}</span>
						{nova.publicadaEm && `, em ${new Date(nova.publicadaEm).toLocaleDateString("pt-BR")}`}.
					</DialogDescription>
				</DialogHeader>
				<div className="min-h-0 flex-1 space-y-8 overflow-y-auto p-6 scrollbar-thin">
					<section className="space-y-3">
						<SectionLabel>O que mudou</SectionLabel>
						<Notas texto={nova.notas} />
					</section>
					<section className="space-y-3">
						<SectionLabel>Como atualizar</SectionLabel>
						<ol className="space-y-4">
							{PASSOS.map((passo, i) => (
								<li key={passo.comando} className="space-y-2">
									<p className="text-sm">
										<span className="numero mr-2 text-muted-foreground">{i + 1}</span>
										{passo.texto}
									</p>
									<ComandoTerminal comando={passo.comando} />
								</li>
							))}
							<li className="text-sm">
								<span className="numero mr-2 text-muted-foreground">{PASSOS.length + 1}</span>
								Ligue o bot de novo
							</li>
						</ol>
						<p className="text-xs leading-relaxed text-muted-foreground">
							Faça uma cópia da pasta antes, se você mudou algo no código. Suas configurações ficam no banco e no .env, e não são apagadas.
						</p>
					</section>
				</div>
				<div className="flex justify-end border-t border-border p-4">
					<Button asChild variant="outline">
						<a href={nova.url} target="_blank" rel="noopener noreferrer">
							<ExternalLink className="mr-2 h-4 w-4" />
							Ver no GitHub
						</a>
					</Button>
				</div>
			</DialogContent>
		</Dialog>
	);
}
