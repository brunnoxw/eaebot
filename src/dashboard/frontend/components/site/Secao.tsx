import type { ReactNode } from "react";
import { Rotulo } from "@/components/marca/Rotulo";
import { cn } from "@/lib/utils";

export const LARGURA = "mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-10";

export function Secao({ id, rotulo, titulo, texto, children, className }: { id?: string; rotulo?: string; titulo: string; texto?: string; children: ReactNode; className?: string }) {
	return (
		<section id={id} className={cn("scroll-mt-16 border-b border-border py-16 lg:py-28", className)}>
			<div className={LARGURA}>
				<div className="mb-10 grid gap-5 lg:mb-16 lg:grid-cols-12 lg:items-end">
					<div className="lg:col-span-8">
						{rotulo && <Rotulo className="mb-5">{rotulo}</Rotulo>}
						<h2 className="titulo-lg text-balance">{titulo}</h2>
					</div>
					{texto && <p className="max-w-md leading-relaxed text-muted-foreground lg:col-span-4">{texto}</p>}
				</div>
				{children}
			</div>
		</section>
	);
}
