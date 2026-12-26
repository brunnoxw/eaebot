"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { GRUPOS } from "@/components/site/dados";
import { Secao } from "@/components/site/Secao";
import { Comando } from "@/components/marca/Rotulo";
import { cn } from "@/lib/utils";

export function Sistemas() {
	const [aberto, setAberto] = useState<number | null>(0);
	return (
		<Secao id="recursos" titulo="Todo servidor tem uma dessas." texto="Escolhe a sua treta e vê como o bot resolve. Cada sistema tem o próprio botão de ligar no painel.">
			<ul className="border-t border-border">
				{GRUPOS.map((g, i) => {
					const ativo = aberto === i;
					return (
						<li key={g.nome} className="border-b border-border">
							<h3>
								<button
									type="button"
									id={`treta-${i}`}
									aria-expanded={ativo}
									aria-controls={`resposta-${i}`}
									onClick={() => setAberto(ativo ? null : i)}
									className={cn("group flex w-full items-center gap-4 py-5 text-left transition-[padding,background-color,color] duration-200 sm:gap-6 lg:py-7", ativo ? "bg-primary px-4 text-primary-foreground sm:px-7" : "hover:px-4 sm:hover:px-7")}
								>
									<span className="min-w-0 flex-1 text-balance text-[clamp(22px,3.6vw,40px)] font-extrabold leading-[1.08] tracking-[-0.035em]">{g.treta}</span>
									<span className={cn("hidden shrink-0 text-sm font-semibold sm:block", ativo ? "opacity-75" : "text-muted-foreground")}>{g.nome}</span>
									<Plus aria-hidden className={cn("h-6 w-6 shrink-0 transition-transform duration-200", ativo && "rotate-45")} />
								</button>
							</h3>
							<div id={`resposta-${i}`} role="region" aria-labelledby={`treta-${i}`} hidden={!ativo} className="surgir px-4 pb-10 pt-8 sm:px-7">
								<p className="max-w-2xl text-lg leading-relaxed">{g.resposta}</p>
								<dl className="mt-8 grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
									{g.sistemas.map(([nome, descricao]) => (
										<div key={nome}>
											<dt className="font-bold tracking-tight">{nome}</dt>
											<dd className="mt-1 text-sm leading-relaxed text-muted-foreground">{descricao}</dd>
										</div>
									))}
								</dl>
								<div className="mt-8 flex flex-wrap gap-1.5">
									{g.comandos.map((c) => (
										<Comando key={c}>{c}</Comando>
									))}
								</div>
							</div>
						</li>
					);
				})}
			</ul>
		</Secao>
	);
}
