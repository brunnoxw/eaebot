"use client";

import { Minus, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export function CampoNumero({
	valor,
	min,
	max,
	onChange,
	className,
	disabled,
	id,
	sufixo,
	passo = 1,
	decimal = false,
	rotulo,
}: {
	valor: number;
	min: number;
	max: number;
	onChange: (valor: number) => void;
	className?: string;
	disabled?: boolean;
	id?: string;
	sufixo?: string;
	passo?: number;
	decimal?: boolean;
	rotulo?: string;
}) {
	const [texto, setTexto] = useState(String(valor ?? ""));
	const [focado, setFocado] = useState(false);

	useEffect(() => {
		if (!focado) setTexto(String(valor ?? ""));
	}, [valor, focado]);

	const arredondar = (n: number) => (decimal ? Math.round(n * 100) / 100 : Math.round(n));
	const limitar = (n: number) => Math.min(max, Math.max(min, arredondar(n)));
	const ler = (t: string) => (t.trim() === "" ? Number.NaN : Number(t.replace(",", ".")));
	const andar = (d: 1 | -1) => {
		const atual = ler(texto);
		const novo = limitar((Number.isFinite(atual) ? atual : valor || 0) + d * passo);
		setTexto(String(novo));
		if (novo !== valor) onChange(novo);
	};
	const botao = (d: 1 | -1) => (
		<button
			type="button"
			tabIndex={-1}
			aria-label={d > 0 ? "Aumentar" : "Diminuir"}
			disabled={disabled || (d > 0 ? valor >= max : valor <= min)}
			onClick={() => andar(d)}
			className="flex w-8 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
		>
			{d > 0 ? <Plus className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}
		</button>
	);

	return (
		<div
			className={cn(
				"flex h-10 w-full min-w-[7rem] items-stretch overflow-hidden border border-forte bg-background transition-colors focus-within:border-primary focus-within:ring-1 focus-within:ring-ring",
				disabled && "opacity-45",
				className
			)}
		>
			{botao(-1)}
			<label className="flex min-w-0 flex-1 cursor-text items-center justify-center gap-1 border-x border-border px-1.5">
				<input
					id={id}
					type="text"
					inputMode={decimal ? "decimal" : "numeric"}
					role="spinbutton"
					aria-label={rotulo}
					aria-valuemin={min}
					aria-valuemax={max}
					aria-valuenow={valor}
					disabled={disabled}
					value={texto}
					style={sufixo ? { width: `${Math.max(2, texto.length + 1)}ch` } : undefined}
					className={cn("min-w-0 bg-transparent numero text-sm outline-none", sufixo ? "text-right" : "w-full text-center")}
					onFocus={() => setFocado(true)}
					onKeyDown={(e) => {
						if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
						e.preventDefault();
						andar(e.key === "ArrowUp" ? 1 : -1);
					}}
					onChange={(e) => {
						const t = e.target.value.replace(decimal ? /[^\d.,-]/g : /[^\d-]/g, "");
						setTexto(t);
						const n = ler(t);
						if (Number.isFinite(n) && n >= min && n <= max) onChange(arredondar(n));
					}}
					onBlur={() => {
						setFocado(false);
						const n = ler(texto);
						const final = Number.isFinite(n) ? limitar(n) : valor;
						setTexto(String(final));
						if (final !== valor) onChange(final);
					}}
				/>
				{sufixo && <span className="shrink-0 text-xs text-muted-foreground">{sufixo}</span>}
			</label>
			{botao(1)}
		</div>
	);
}
