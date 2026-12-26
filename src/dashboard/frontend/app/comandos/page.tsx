"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, WifiOff } from "lucide-react";
import { Carregando, EmptyState } from "@/components/dash-ui";
import { Comando, Rotulo } from "@/components/marca/Rotulo";
import type { ComandoBot, SituacaoBot } from "@/components/site/dados";
import { Rodape } from "@/components/site/Rodape";
import { LARGURA } from "@/components/site/Secao";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";

export default function ComandosPage() {
	const [comandos, setComandos] = useState<ComandoBot[] | null>(null);
	const [erro, setErro] = useState(false);
	const [busca, setBusca] = useState("");

	useEffect(() => {
		api
			.get("/api/bot/comandos")
			.then((r) => setComandos(r.comandos))
			.catch(() => setErro(true));
	}, []);

	const grupos = useMemo(() => {
		const termo = busca.trim().toLowerCase();
		const mapa = new Map<string, ComandoBot[]>();
		for (const c of comandos || []) {
			if (termo && !`${c.nome} ${c.descricao}`.toLowerCase().includes(termo)) continue;
			mapa.set(c.grupo, [...(mapa.get(c.grupo) || []), c]);
		}
		return [...mapa];
	}, [comandos, busca]);

	const situacao: SituacaoBot = erro ? "fora" : comandos ? "online" : "carregando";

	return (
		<>
			<main className="min-h-[calc(100dvh-4rem)] border-b border-border">
				<div className="pontos border-b border-border">
					<div className={`${LARGURA} py-12 lg:py-20`}>
						<Rotulo className="mb-5">comandos</Rotulo>
						<h1 className="titulo-xl">Comandos</h1>
						<p className="mt-5 text-lg text-muted-foreground">Todos os comandos disponíveis no bot.</p>
					</div>
				</div>

				<div className={`${LARGURA} py-8 lg:py-12`}>
					{erro ? (
						<EmptyState icon={WifiOff} title="Não deu para carregar os comandos" description="O bot pode estar desligado. Tente de novo em instantes." />
					) : !comandos ? (
						<Carregando />
					) : (
						<div className="space-y-10">
							<div className="relative">
								<Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
								<Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar comando" aria-label="Buscar comando" className="h-14 pl-11 text-base" />
							</div>
							{grupos.length === 0 && <EmptyState icon={Search} title="Nenhum comando encontrado" />}
							{grupos.map(([grupo, lista]) => (
								<section key={grupo}>
									<div className="flex items-center justify-between gap-4 border border-b-0 border-border bg-card px-4 py-3 sm:px-5">
										<h2 className="rotulo">
											<span aria-hidden className="text-muted-foreground">{"// "}</span>
											{grupo}
										</h2>
										<span className="numero text-xs text-muted-foreground">{lista.length}</span>
									</div>
									<ul className="divide-y divide-border border border-border">
										{lista.map((c) => (
											<li key={`${c.tipo}:${c.nome}`} className="grid gap-2 px-4 py-4 transition-colors hover:bg-accent sm:px-5 md:grid-cols-[minmax(0,220px)_minmax(0,1fr)_minmax(0,1fr)] md:gap-6">
												<div>
													<Comando className="text-sm">{c.nome}</Comando>
												</div>
												<p className="text-sm leading-relaxed">{c.descricao}</p>
												{c.uso !== c.nome && <code className="min-w-0 break-words font-mono text-xs leading-relaxed text-muted-foreground">{c.uso}</code>}
											</li>
										))}
									</ul>
								</section>
							))}
						</div>
					)}
				</div>
			</main>
			<Rodape situacao={situacao} />
		</>
	);
}
