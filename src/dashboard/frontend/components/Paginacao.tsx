"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface Paginacao {
	total_items: number;
	total_paginas: number;
}

export function ControlesPagina({
	paginacao,
	pagina,
	setPagina,
}: {
	paginacao: Paginacao | null;
	pagina: number;
	setPagina: (p: number) => void;
}) {
	if (!paginacao || paginacao.total_paginas <= 1) return null;
	return (
		<div className="flex items-center justify-between gap-3 border-t border-border px-5 py-3 text-xs text-muted-foreground">
			<span className="numero font-medium">
				{paginacao.total_items} no total · página {pagina} de {paginacao.total_paginas}
			</span>
			<div className="flex gap-1">
				<Button size="icon" variant="outline" className="h-9 w-9 border-border" aria-label="Página anterior" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>
					<ChevronLeft className="h-4 w-4" />
				</Button>
				<Button
					size="icon"
					variant="outline"
					className="h-9 w-9 border-border"
					aria-label="Próxima página"
					disabled={pagina >= paginacao.total_paginas}
					onClick={() => setPagina(pagina + 1)}
				>
					<ChevronRight className="h-4 w-4" />
				</Button>
			</div>
		</div>
	);
}
