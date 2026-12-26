"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowDown, Trophy } from "lucide-react";
import { Carregando, EmptyState, FotoUsuario, GlassPanel, Segmentos } from "@/components/dash-ui";
import { SelectSimples } from "@/components/SelectSimples";
import type { UsuarioOpcao } from "@/components/UserPicker";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { duracao, type Config, type Periodo } from "./tipos";

type Pessoa = { usuario: UsuarioOpcao; assumidos: number; abertos: number; fechados: number; mensagens: number; nota: number | null; avaliacoes: number; resposta_ms: number | null };
type Coluna = "assumidos" | "abertos" | "fechados" | "mensagens" | "nota" | "resposta_ms";
const COLUNAS: { id: Coluna; label: string; ajuda: string }[] = [
	{ id: "assumidos", label: "Atendidos", ajuda: "Tickets assumidos no período" },
	{ id: "fechados", label: "Fechados", ajuda: "Tickets fechados por essa pessoa" },
	{ id: "abertos", label: "Em aberto", ajuda: "Atendidos que ainda estão abertos" },
	{ id: "resposta_ms", label: "1ª resposta", ajuda: "Tempo médio até a primeira resposta" },
	{ id: "nota", label: "Avaliação", ajuda: "Média das notas recebidas" },
	{ id: "mensagens", label: "Mensagens", ajuda: "Mensagens enviadas em tickets" },
];

export function Equipe({ config }: { config: Config }) {
	const [periodo, setPeriodo] = useState<Periodo>("mes");
	const [departamento, setDepartamento] = useState("");
	const [equipe, setEquipe] = useState<Pessoa[] | null>(null);
	const [erro, setErro] = useState("");
	const [ordem, setOrdem] = useState<Coluna>("assumidos");
	useEffect(() => {
		let vivo = true;
		api
			.get(`/api/tickets/equipe?${new URLSearchParams({ periodo, departamento })}`)
			.then((r) => vivo && (setEquipe(r.equipe), setErro("")))
			.catch((e: any) => vivo && (setEquipe([]), setErro(e?.message || "Erro ao carregar")));
		return () => {
			vivo = false;
		};
	}, [periodo, departamento]);

	const lista = useMemo(
		() =>
			[...(equipe || [])].sort((a, b) => {
				const [x, y] = [a[ordem], b[ordem]];
				if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
				return ordem === "resposta_ms" ? x - y : y - x;
			}),
		[equipe, ordem]
	);

	return (
		<GlassPanel
			title="Desempenho da equipe"
			description="Clique numa coluna para ordenar."
			icon={Trophy}
			bodyClassName="p-0"
		>
			<div className="flex flex-wrap items-center gap-2 border-b border-border p-4">
				{config.usar_departamentos && config.departamentos.length > 0 && (
					<SelectSimples rotulo="Departamento" className="w-full sm:w-48" valor={departamento} onChange={setDepartamento} opcoes={[{ valor: "", label: "Todo departamento" }, ...config.departamentos.filter((d) => d.id).map((d) => ({ valor: d.id, label: d.nome }))]} />
				)}
				<Segmentos
					valor={periodo}
					onChange={setPeriodo}
					opcoes={[
						{ id: "semana", label: "Semana" },
						{ id: "mes", label: "Mês" },
						{ id: "total", label: "Sempre" },
					]}
				/>
			</div>
			{!equipe ? (
				<Carregando className="min-h-[200px]" />
			) : lista.length === 0 ? (
				<div className="p-5">
					<EmptyState icon={Trophy} title={erro ? "Não consegui carregar" : "Sem atendimentos no período"} description={erro || "A equipe aparece aqui quando alguém assume ou responde um ticket."} />
				</div>
			) : (
				<div className="overflow-x-auto">
					<table className="w-full min-w-[820px] text-sm">
						<thead>
							<tr className="border-b border-border rotulo text-muted-foreground">
								<th className="w-12 py-3 pl-5 text-left">#</th>
								<th className="py-3 text-left">Pessoa</th>
								{COLUNAS.map((c) => (
									<th key={c.id} className="px-3 py-3 text-right" aria-sort={ordem === c.id ? (c.id === "resposta_ms" ? "ascending" : "descending") : undefined}>
										<button type="button" title={c.ajuda} onClick={() => setOrdem(c.id)} className={cn("inline-flex items-center gap-1 whitespace-nowrap uppercase tracking-[inherit] hover:text-foreground", ordem === c.id && "text-foreground")}>
											{c.label}
											<ArrowDown className={cn("h-3 w-3", ordem !== c.id && "opacity-0", c.id === "resposta_ms" && "rotate-180")} />
										</button>
									</th>
								))}
							</tr>
						</thead>
						<tbody className="divide-y divide-border">
							{lista.map((p, i) => (
								<tr key={p.usuario.id} className="transition-colors hover:bg-accent">
									<td className={cn("py-3 pl-5 font-mono text-xs", i < 3 ? "font-bold text-foreground" : "text-muted-foreground")}>{i + 1}</td>
									<td className="py-3">
										<span className="flex items-center gap-2">
											<FotoUsuario src={p.usuario.avatar} className="h-7 w-7" />
											<span className="max-w-[200px] truncate font-medium">{p.usuario.nome}</span>
										</span>
									</td>
									{COLUNAS.map((c) => (
										<td key={c.id} className={cn("px-3 py-3 text-right font-mono tabular-nums", ordem === c.id ? "font-semibold" : "text-muted-foreground")}>
											{c.id === "resposta_ms" ? duracao(p.resposta_ms) : c.id === "nota" ? (p.nota === null ? "-" : `${p.nota}/5 (${p.avaliacoes})`) : p[c.id]}
										</td>
									))}
								</tr>
							))}
						</tbody>
					</table>
				</div>
			)}
		</GlassPanel>
	);
}
