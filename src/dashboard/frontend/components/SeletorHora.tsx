"use client";

import { Clock } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const dois = (n: number) => String(n).padStart(2, "0");
const HORAS = Array.from({ length: 24 }, (_, i) => dois(i));
const MINUTOS = Array.from({ length: 12 }, (_, i) => dois(i * 5));

export function SeletorHora({ valor, onChange, disabled, className, rotulo = "Horário" }: { valor: string; onChange: (v: string) => void; disabled?: boolean; className?: string; rotulo?: string }) {
	const [h, m] = /^\d{2}:\d{2}$/.test(valor) ? valor.split(":") : ["", ""];
	const [texto, setTexto] = useState(valor);
	useEffect(() => setTexto(valor), [valor]);

	const digitar = (t: string) => {
		const n = t.replace(/\D/g, "").slice(0, 4);
		const novo = n.length > 2 ? `${n.slice(0, 2)}:${n.slice(2)}` : n;
		setTexto(novo);
		if (/^([01]\d|2[0-3]):[0-5]\d$/.test(novo)) onChange(novo);
	};

	return (
		<Popover>
			<PopoverTrigger asChild>
				<button
					type="button"
					disabled={disabled}
					aria-label={`${rotulo}: ${valor || "escolher"}`}
					className={cn(
						"flex h-10 w-full items-center gap-2 numero border border-forte bg-background px-3 text-sm transition-colors hover:border-primary disabled:opacity-45 data-[state=open]:border-primary",
						!valor && "text-muted-foreground",
						className
					)}
				>
					<Clock className="h-4 w-4 shrink-0 text-muted-foreground" />
					{valor || "--:--"}
				</button>
			</PopoverTrigger>
			<PopoverContent align="start" className="w-44 space-y-2 p-2">
				<input
					value={texto}
					inputMode="numeric"
					placeholder="00:00"
					aria-label={`${rotulo} (digitar)`}
					onChange={(e) => digitar(e.target.value)}
					onBlur={() => setTexto(valor)}
					className="numero h-9 w-full border border-forte bg-background text-center text-base outline-none focus:border-primary focus:ring-1 focus:ring-ring"
				/>
				<div className="grid grid-cols-2 gap-1.5">
					<Coluna nome="Hora" itens={HORAS} atual={h} onEscolher={(x) => onChange(`${x}:${m || "00"}`)} />
					<Coluna nome="Min" itens={MINUTOS} atual={m} onEscolher={(x) => onChange(`${h || "00"}:${x}`)} />
				</div>
			</PopoverContent>
		</Popover>
	);
}

function Coluna({ nome, itens, atual, onEscolher }: { nome: string; itens: string[]; atual: string; onEscolher: (v: string) => void }) {
	const lista = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const el = lista.current?.querySelector<HTMLElement>("[aria-checked=true]");
		if (el && lista.current) lista.current.scrollTop = el.offsetTop - lista.current.clientHeight / 2 + el.clientHeight / 2;
	}, []);
	return (
		<div>
			<p className="pb-1 text-center rotulo text-muted-foreground">{nome}</p>
			<div ref={lista} role="radiogroup" aria-label={nome} className="relative h-44 scrollbar-thin overflow-y-auto border border-border bg-background">
				{itens.map((x) => (
					<button
						key={x}
						type="button"
						role="radio"
						aria-checked={x === atual}
						onClick={() => onEscolher(x)}
						className={cn("block w-full numero py-1.5 text-sm transition-colors", x === atual ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground")}
					>
						{x}
					</button>
				))}
			</div>
		</div>
	);
}
