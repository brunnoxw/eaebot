"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ComandoTerminal({ comando }: { comando: string }) {
	const [copiado, setCopiado] = useState(false);
	const copiar = async () => {
		try {
			await navigator.clipboard.writeText(comando);
			setCopiado(true);
			setTimeout(() => setCopiado(false), 1500);
		} catch {}
	};
	return (
		<div className="flex items-center border border-border bg-card">
			<code className="no-scrollbar min-w-0 flex-1 overflow-x-auto whitespace-nowrap px-3 font-mono text-xs">{comando}</code>
			<Button type="button" variant="ghost" size="icon" className="h-9 w-9 shrink-0" onClick={copiar} aria-label={copiado ? "Copiado" : `Copiar ${comando}`}>
				{copiado ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
			</Button>
		</div>
	);
}
