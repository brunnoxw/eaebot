"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

export interface InputProps
	extends React.InputHTMLAttributes<HTMLInputElement> {}

const classeBase =
	"flex h-10 w-full border border-forte bg-background px-3 py-2 text-sm file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-45";

const NumberInput = React.forwardRef<HTMLInputElement, InputProps>(
	({ className, value, defaultValue, onChange, onFocus, onBlur, min, step, ...props }, ref) => {
		const [rascunho, setRascunho] = React.useState<string | null>(null);
		const controlado = value !== undefined;
		const permiteNegativo = min === undefined || Number(min) < 0;
		const permiteDecimal = step === undefined || step === "any" || !Number.isInteger(Number(step));
		const valido = new RegExp(
			`^${permiteNegativo ? "-?" : ""}\\d*${permiteDecimal ? "([.,]\\d*)?" : ""}$`,
		);

		return (
			<input
				{...props}
				ref={ref}
				type="text"
				inputMode={permiteDecimal ? "decimal" : "numeric"}
				autoComplete="off"
				className={cn(classeBase, "tabular-nums", className)}
				{...(controlado
					? { value: rascunho ?? (value === null || Number.isNaN(value as number) ? "" : String(value)) }
					: { defaultValue })}
				onFocus={(e) => {
					if (controlado) setRascunho(e.target.value);
					onFocus?.(e);
				}}
				onChange={(e) => {
					const texto = e.target.value.trim();
					if (!valido.test(texto)) return;
					if (controlado) setRascunho(texto);
					if (texto.includes(",")) e.target.value = texto.replace(",", ".");
					onChange?.(e);
				}}
				onBlur={(e) => {
					setRascunho(null);
					onBlur?.(e);
				}}
			/>
		);
	},
);
NumberInput.displayName = "NumberInput";

const Input = React.forwardRef<HTMLInputElement, InputProps>(
	({ className, type, ...props }, ref) => {
		if (type === "number") {
			return <NumberInput ref={ref} className={className} {...props} />;
		}
		return (
			<input
				type={type}
				className={cn(classeBase, className)}
				ref={ref}
				{...props}
			/>
		);
	}
);
Input.displayName = "Input";

export { Input, NumberInput };
