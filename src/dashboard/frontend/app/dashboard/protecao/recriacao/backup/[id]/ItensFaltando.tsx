"use client";

import { Recycle, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/dash-ui";
import { corDoCargo } from "@/components/seletores";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { ICONE_CANAL, NOME_CANAL, hex, plural, type Faltando } from "../../tipos";

interface Item {
	id: string;
	nome: string;
	detalhe: string;
	marca: ReactNode;
}

export function ItensFaltando({
	faltando,
	selecionados,
	onSelecionar,
	podeRecriar,
	ocupado,
	onRecriar,
}: {
	faltando: Faltando | null;
	selecionados: Set<string>;
	onSelecionar: (ids: Set<string>) => void;
	podeRecriar: boolean;
	ocupado: boolean;
	onRecriar: (ids: string[]) => void;
}) {
	const cargos: Item[] = (faltando?.cargos || []).map((c) => ({
		id: c.id,
		nome: c.nome,
		detalhe: c.membros ? `${plural(c.membros, "membro tinha", "membros tinham")} este cargo` : "Ninguém tinha este cargo",
		marca: <span className="h-3 w-3" style={{ backgroundColor: corDoCargo(hex(c.cor)) }} />,
	}));
	const canais: Item[] = (faltando?.canais || []).map((c) => {
		const Icone = ICONE_CANAL[c.tipo] || ICONE_CANAL[0];
		return {
			id: c.id,
			nome: c.nome,
			detalhe: [NOME_CANAL[c.tipo], c.categoria && `em ${c.categoria}`].filter(Boolean).join(" "),
			marca: <Icone className="h-4 w-4 text-muted-foreground" />,
		};
	});

	if (!cargos.length && !canais.length) {
		return (
			<EmptyState
				icon={ShieldCheck}
				title="Nada faltando"
				description="Todos os cargos, categorias e canais deste backup ainda existem no servidor."
				className="min-h-[320px]"
			/>
		);
	}

	const mudar = (ids: string[], marcar: boolean) => {
		const n = new Set(selecionados);
		for (const id of ids) {
			if (marcar) n.add(id);
			else n.delete(id);
		}
		onSelecionar(n);
	};

	const lista = (titulo: string, vazio: string, itens: Item[]) => {
		const todos = itens.length > 0 && itens.every((i) => selecionados.has(i.id));
		return (
			<section className="min-w-0 self-start border border-border bg-card">
				<div className="flex min-h-14 items-center justify-between gap-3 border-b border-border px-4 py-3">
					<h3 className="font-bold">
						{titulo} <span className="numero ml-1 text-sm text-muted-foreground">{itens.length}</span>
					</h3>
					{podeRecriar && itens.length > 0 && (
						<Button variant="ghost" size="sm" onClick={() => mudar(itens.map((i) => i.id), !todos)}>
							{todos ? "Desmarcar todos" : "Marcar todos"}
						</Button>
					)}
				</div>
				{itens.length === 0 && <p className="p-5 text-sm text-muted-foreground">{vazio}</p>}
				<div className="divide-y divide-border">
					{itens.map((i) => {
						const marcado = selecionados.has(i.id);
						return (
							<label key={i.id} className={cn("flex items-center gap-3 px-4 py-3 transition-colors", podeRecriar && "cursor-pointer hover:bg-accent", marcado && "bg-accent")}>
								{podeRecriar && <Checkbox checked={marcado} onCheckedChange={(v) => mudar([i.id], v === true)} />}
								<span className="flex h-8 w-8 shrink-0 items-center justify-center border border-border bg-background">{i.marca}</span>
								<span className="min-w-0">
									<span className="block truncate text-sm font-semibold">{i.nome}</span>
									<span className="block truncate text-xs text-muted-foreground">{i.detalhe}</span>
								</span>
							</label>
						);
					})}
				</div>
			</section>
		);
	};

	return (
		<div className="space-y-4">
			<div className="grid gap-6 lg:grid-cols-2">
				{lista("Cargos", "Nenhum cargo faltando.", cargos)}
				{lista("Canais e categorias", "Nenhum canal faltando.", canais)}
			</div>
			<div className="flex flex-wrap items-center justify-between gap-4">
				<p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">
					O que tem o mesmo nome de algo que já existe não conta como faltando. Mensagens de canais apagados não voltam: o Discord não guarda esse
					histórico.
				</p>
				{podeRecriar && (
					<Button disabled={selecionados.size === 0 || ocupado} onClick={() => onRecriar(Array.from(selecionados))}>
						<Recycle className="mr-2 h-4 w-4" />
						Recriar selecionados ({selecionados.size})
					</Button>
				)}
			</div>
		</div>
	);
}
