import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Rotulo({ children, className }: { children: ReactNode; className?: string }) {
	return (
		<p className={cn("rotulo text-muted-foreground", className)}>
			<span aria-hidden>{"// "}</span>
			{children}
		</p>
	);
}

export function Etiqueta({ children, ponto, cheia, className }: { children: ReactNode; ponto?: boolean; cheia?: boolean; className?: string }) {
	return (
		<span className={cn("rotulo inline-flex items-center gap-2 border px-2.5 py-1", cheia ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground", className)}>
			{ponto && <span aria-hidden className={cn("h-1.5 w-1.5", cheia ? "bg-primary-foreground" : "bg-primary")} />}
			{children}
		</span>
	);
}

export function Comando({ children, className }: { children: ReactNode; className?: string }) {
	return <code className={cn("inline-flex items-center border border-border bg-secondary px-1.5 py-0.5 font-mono text-[0.85em] font-semibold text-foreground", className)}>{children}</code>;
}
