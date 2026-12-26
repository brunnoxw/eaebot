"use client";

import { Crown, X } from "lucide-react";
import { CampoNumero } from "@/components/CampoNumero";
import { EmptyState } from "@/components/dash-ui";
import { RoleChip, RolePicker, type CargoOpcao } from "@/components/seletores";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Opcoes } from "./componentes";
import type { CargoComLimite } from "./tipos";

const DIAS = [
	{ label: "1 dia", valor: 1 },
	{ label: "7 dias", valor: 7 },
	{ label: "15 dias", valor: 15 },
	{ label: "30 dias", valor: 30 },
	{ label: "Nunca", valor: 0 },
];

export function CargosComLimite({
	cargos,
	valor,
	onChange,
	unidade,
	vazio,
	semLimite,
}: {
	cargos: CargoOpcao[];
	valor: CargoComLimite[];
	onChange: (v: CargoComLimite[]) => void;
	unidade: string;
	vazio: string;
	semLimite?: boolean;
}) {
	const porId = new Map(cargos.map((c) => [c.id, c]));
	return (
		<>
			<RolePicker
				cargos={cargos}
				selecionados={valor.map((c) => c.cargoID)}
				paraDar={false}
				placeholder="Adicionar cargo"
				onChange={(ids) => {
					const atuais = new Map(valor.map((c) => [c.cargoID, c]));
					onChange(ids.map((id) => atuais.get(id) || { cargoID: id, maximo: 3 }));
				}}
			/>
			{valor.length === 0 ? (
				<EmptyState icon={Crown} title="Nenhum cargo" description={vazio} />
			) : (
				<div className="divide-y divide-border border border-border bg-background">
					{[...valor]
						.sort((a, b) => b.maximo - a.maximo)
						.map((c) => (
							<div key={c.cargoID} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 py-2">
								<RoleChip cargo={porId.get(c.cargoID) || { id: c.cargoID, nome: "Cargo apagado", cor: "#000000" }} />
								<div className="ml-auto flex items-center gap-2">
									{semLimite ? (
										<span className="text-xs text-muted-foreground">sem limite</span>
									) : (
										<>
											<CampoNumero
												valor={c.maximo}
												min={0}
												max={9999}
												className="h-8 w-20 text-center"
												onChange={(v) => onChange(valor.map((x) => (x.cargoID === c.cargoID ? { ...x, maximo: v } : x)))}
											/>
											<span className="text-xs text-muted-foreground">{unidade}</span>
										</>
									)}
									<Button
										size="icon"
										variant="ghost"
										className="h-8 w-8 text-muted-foreground hover:text-destructive"
										onClick={() => onChange(valor.filter((x) => x.cargoID !== c.cargoID))}
										aria-label="Remover"
									>
										<X className="h-4 w-4" />
									</Button>
								</div>
							</div>
						))}
				</div>
			)}
		</>
	);
}

export function RenovaACada({ dias, onChange }: { dias: number; onChange: (v: number) => void }) {
	const pronto = DIAS.some((d) => d.valor === dias);
	return (
		<div className="flex flex-wrap items-center gap-2">
			<Opcoes opcoes={DIAS} valor={pronto ? dias : -1} onChange={onChange} tamanho="xs" />
			<div className="flex items-center gap-1.5">
				<CampoNumero valor={dias} min={0} max={365} className={cn("h-8 w-16 text-center", !pronto && "border-primary")} onChange={onChange} />
				<span className="text-xs text-muted-foreground">dias</span>
			</div>
		</div>
	);
}
