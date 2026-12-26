import type { CSSProperties } from "react";
import type { ComandoBot } from "@/components/site/dados";

export function FaixaComandos({ comandos }: { comandos: ComandoBot[] }) {
	return (
		<section aria-label="Comandos do bot" className="overflow-hidden border-b border-border bg-primary text-primary-foreground">
			<div className="faixa flex w-max motion-reduce:w-auto" style={{ "--faixa-duracao": `${comandos.length * 3}s` } as CSSProperties}>
				{[false, true].map((copia) => (
					<ul key={String(copia)} aria-hidden={copia || undefined} className={copia ? "flex shrink-0 motion-reduce:hidden" : "flex shrink-0 motion-reduce:shrink motion-reduce:flex-wrap"}>
						{comandos.map((c) => (
							<li key={c.nome} className="border-r border-primary-foreground/25 px-6 py-4 font-mono text-sm font-semibold sm:px-8 sm:text-base">
								{c.nome}
							</li>
						))}
					</ul>
				))}
			</div>
		</section>
	);
}
