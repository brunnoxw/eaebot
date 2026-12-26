"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { Paginacao } from "./tipos";

export function Opcoes<T extends string | number>({
	opcoes,
	valor,
	onChange,
	desabilitado,
	tamanho = "sm",
}: {
	opcoes: { label: string; valor: T }[];
	valor: T;
	onChange: (v: T) => void;
	desabilitado?: boolean;
	tamanho?: "sm" | "xs";
}) {
	return (
		<div role="radiogroup" className="inline-flex max-w-full flex-wrap gap-1 border border-border bg-background p-0.5">
			{opcoes.map((o) => (
				<button
					key={String(o.valor)}
					type="button"
					role="radio"
					aria-checked={valor === o.valor}
					disabled={desabilitado}
					onClick={() => onChange(o.valor)}
					className={cn(
						"font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60",
						tamanho === "xs" ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-sm",
						valor === o.valor ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
					)}
				>
					{o.label}
				</button>
			))}
		</div>
	);
}

export function Selo({ children, tom = "muted" }: { children: ReactNode; tom?: "muted" | "primary" | "amber" | "red" }) {
	const tons = {
		muted: "border-border text-muted-foreground",
		primary: "border-primary bg-primary text-primary-foreground",
		amber: "border-forte text-foreground",
		red: "border-destructive text-destructive",
	};
	return (
		<span className={cn("inline-flex items-center shrink-0 gap-1 border px-1.5 py-0.5 font-mono text-[11px] font-semibold", tons[tom])}>
			{children}
		</span>
	);
}

export function useListaPaginada<T>(url: string | null, chave: string, porPagina = 10) {
	const [pagina, setPagina] = useState(1);
	const [itens, setItens] = useState<T[]>([]);
	const [paginacao, setPaginacao] = useState<Paginacao | null>(null);
	const [carregando, setCarregando] = useState(false);

	const carregar = useCallback(
		async (p = pagina) => {
			if (!url) return;
			setCarregando(true);
			try {
				const sep = url.includes("?") ? "&" : "?";
				const res = await api.get(`${url}${sep}page=${p}&limit=${porPagina}`);
				setItens(res?.[chave] || []);
				setPaginacao(res?.paginacao || null);
			} finally {
				setCarregando(false);
			}
		},
		[url, chave, porPagina, pagina]
	);

	useEffect(() => {
		setPagina(1);
	}, [url]);

	useEffect(() => {
		carregar(pagina).catch(() => {});
	}, [url, pagina]);

	return { itens, paginacao, carregando, pagina, setPagina, recarregar: () => carregar(pagina) };
}
