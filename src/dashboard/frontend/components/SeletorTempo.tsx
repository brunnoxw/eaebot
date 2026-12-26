"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CampoNumero } from "@/components/CampoNumero";
import { cn } from "@/lib/utils";

type Unidade = "minutos" | "horas" | "dias";
const FATOR: Record<Unidade, number> = { minutos: 1, horas: 60, dias: 1440 };
export const MAX_MINUTOS = 525600;
export const PADRAO_MINUTOS = 10080;

const ATALHOS_PADRAO = [
	{ label: "30 min", valor: 30 },
	{ label: "1 hora", valor: 60 },
	{ label: "6 horas", valor: 360 },
	{ label: "1 dia", valor: 1440 },
	{ label: "7 dias", valor: 10080 },
	{ label: "Nunca", valor: 0 },
];

const unidadeDe = (min: number): Unidade => (min && min % 1440 === 0 ? "dias" : min && min % 60 === 0 ? "horas" : "minutos");

export function duracao(min: number) {
	const dias = Math.floor(min / 1440);
	const horas = Math.floor((min % 1440) / 60);
	const minutos = min % 60;
	const partes: string[] = [];
	if (dias) partes.push(`${dias} ${dias === 1 ? "dia" : "dias"}`);
	if (horas) partes.push(`${horas} ${horas === 1 ? "hora" : "horas"}`);
	if (minutos) partes.push(`${minutos} ${minutos === 1 ? "minuto" : "minutos"}`);
	return partes.join(" e ") || "0 minutos";
}

export function minutosDosAvisos(avisos?: { expira_minutos?: number | null; expira_dias?: number | null } | null) {
	if (avisos?.expira_minutos !== undefined && avisos?.expira_minutos !== null) return avisos.expira_minutos;
	if (avisos?.expira_dias !== undefined && avisos?.expira_dias !== null) return avisos.expira_dias * 1440;
	return PADRAO_MINUTOS;
}

export function SeletorTempo({
	minutos,
	onChange,
	desabilitado,
	atalhos = ATALHOS_PADRAO,
}: {
	minutos: number;
	onChange: (minutos: number) => void;
	desabilitado?: boolean;
	atalhos?: { label: string; valor: number }[];
}) {
	const [unidade, setUnidade] = useState<Unidade>(() => unidadeDe(minutos));
	const quantidade = minutos ? Math.round((minutos / FATOR[unidade]) * 100) / 100 : 0;
	const aplicar = (q: number, u: Unidade) => onChange(Math.min(MAX_MINUTOS, Math.max(0, Math.round(q * FATOR[u]))));

	return (
		<div className="space-y-2">
			<div className="flex flex-wrap gap-1.5">
				{atalhos.map((a) => (
					<Button
						key={a.valor}
						type="button"
						size="sm"
						disabled={desabilitado}
						variant={minutos === a.valor ? "default" : "outline"}
						onClick={() => {
							onChange(a.valor);
							if (a.valor) setUnidade(unidadeDe(a.valor));
						}}
					>
						{a.label}
					</Button>
				))}
			</div>
			<div className="flex flex-wrap items-center gap-2">
				<span className="text-xs text-muted-foreground">ou</span>
				<CampoNumero
					decimal
					rotulo="Quantidade"
					min={0}
					max={Math.floor((MAX_MINUTOS / FATOR[unidade]) * 100) / 100}
					disabled={desabilitado}
					className="h-10 w-32"
					valor={quantidade}
					onChange={(q) => aplicar(q, unidade)}
				/>
				<div className="inline-flex border border-border bg-card">
					{(Object.keys(FATOR) as Unidade[]).map((u) => (
						<button
							key={u}
							type="button"
							disabled={desabilitado}
							onClick={() => {
								setUnidade(u);
								aplicar(quantidade, u);
							}}
							className={cn(
								"px-2.5 py-2 text-xs font-medium transition-colors disabled:opacity-60",
								unidade === u ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
							)}
						>
							{u}
						</button>
					))}
				</div>
			</div>
		</div>
	);
}
