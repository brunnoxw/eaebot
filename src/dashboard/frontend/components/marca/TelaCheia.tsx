import type { ReactNode } from "react";
import { FundoMovimento } from "@/components/marca/FundoMovimento";
import { Logo } from "@/components/marca/Logo";
import { Rotulo } from "@/components/marca/Rotulo";

export function TelaCheia({ rotulo, titulo, descricao, children, cena = "erro" }: { rotulo?: string; titulo: string; descricao?: ReactNode; children?: ReactNode; cena?: "entrada" | "erro" }) {
	return (
		<div className="pontos relative flex min-h-[calc(100dvh-4rem)] items-center justify-center overflow-hidden p-4">
			<FundoMovimento cena={cena} />
			<div className="surgir relative z-[1] w-full max-w-md border border-border bg-card p-6 sm:p-8">
				<Logo tamanho={56} brilho className="mb-8" />
				{rotulo && <Rotulo className="mb-3">{rotulo}</Rotulo>}
				<h1 className="titulo">{titulo}</h1>
				{descricao && <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{descricao}</p>}
				{children && <div className="mt-8 space-y-3">{children}</div>}
			</div>
		</div>
	);
}
