"use client";

import { Gavel, RefreshCw, X } from "lucide-react";
import { Carregando, EmptyState, GlassPanel, FotoUsuario } from "@/components/dash-ui";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Selo, useListaPaginada } from "./componentes";
import { dataHora, quando, type Pessoa } from "./tipos";
import { ControlesPagina } from "@/components/Paginacao";

interface RegistroBan {
	_id: string;
	executorID: string;
	membroID: string;
	motivo: string;
	data: string;
	data_unban: string | null;
	origem: "comando" | "discord";
	desfeito: boolean;
	executorInfo: Pessoa | null;
	membroInfo: Pessoa | null;
	desbanidoPorInfo: Pessoa | null;
}

export function AbaHistorico({
	filtro,
	limparFiltro,
}: {
	filtro: { id: string; nome: string } | null;
	limparFiltro: () => void;
}) {
	const url = `/api/bans/lista${filtro ? `?executor=${filtro.id}` : ""}`;
	const { itens, paginacao, carregando, pagina, setPagina, recarregar } = useListaPaginada<RegistroBan>(url, "bans", 15);

	return (
		<GlassPanel
			title="Histórico de banimentos"
			description="Todos os bans registrados, do mais novo para o mais antigo."
			icon={Gavel}
			bodyClassName="p-0"
			action={
				<div className="flex flex-wrap items-center justify-end gap-2">
					{filtro && (
						<button
							type="button"
							onClick={limparFiltro}
							className="inline-flex items-center gap-1.5 h-9 border border-primary bg-primary px-3 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-85"
						>
							Só de {filtro.nome}
							<X className="h-3 w-3" />
						</button>
					)}
					<Button size="sm" variant="outline" onClick={recarregar} disabled={carregando}>
						<RefreshCw className={cn("mr-2 h-4 w-4", carregando && "animate-spin")} />
						Atualizar
					</Button>
				</div>
			}
		>
			{carregando && itens.length === 0 ? (
				<Carregando className="min-h-0 py-12" />
			) : itens.length === 0 ? (
				<div className="p-5">
					<EmptyState icon={Gavel} title="Nenhum ban registrado" description="Os bans aparecem aqui assim que acontecerem." />
				</div>
			) : (
				<>
					<div className="divide-y divide-border">
						{itens.map((b) => (
							<div key={b._id} className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3", b.desfeito && "bg-secondary")}>
								<div className="flex min-w-0 flex-1 items-center gap-3">
									<FotoUsuario src={b.membroInfo?.avatar} className="h-9 w-9" />
									<div className="min-w-0">
										<p className="flex flex-wrap items-center gap-1.5 text-sm font-medium">
											<span className={cn("truncate", b.desfeito && "text-muted-foreground line-through")}>{b.membroInfo?.username || b.membroID}</span>
											{b.desfeito ? (
												<Selo tom="red">desfeito pelo limite</Selo>
											) : b.data_unban ? (
												<Selo tom="primary">desbanido</Selo>
											) : null}
											<Selo>{b.origem === "discord" ? "pelo Discord" : "comando"}</Selo>
										</p>
										<p className="truncate text-xs text-muted-foreground" title={b.motivo}>
											{b.motivo}
										</p>
									</div>
								</div>
								<div className="flex items-center gap-2 text-xs sm:text-right text-muted-foreground">
									<FotoUsuario src={b.executorInfo?.avatar} className="h-5 w-5" />
									<div>
										<p>por {b.executorInfo?.username || b.executorID}</p>
										<p className="font-mono" title={dataHora(b.data)}>
											{quando(b.data)}
											{b.data_unban && !b.desfeito && ` · desbanido ${quando(b.data_unban)}${b.desbanidoPorInfo ? ` por ${b.desbanidoPorInfo.username}` : ""}`}
										</p>
									</div>
								</div>
							</div>
						))}
					</div>
					<ControlesPagina paginacao={paginacao} pagina={pagina} setPagina={setPagina} />
				</>
			)}
		</GlassPanel>
	);
}
