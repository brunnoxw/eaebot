"use client";

import { Sparkles, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useAtualizacao } from "@/hooks/use-atualizacao";
import { DialogAtualizacao } from "./DialogAtualizacao";

const CHAVE = "atualizacao:fechada";
const marcaDeHoje = (versao: string) => `${versao}|${new Date().toLocaleDateString("sv-SE")}`;

export function FaixaAtualizacao() {
	const dados = useAtualizacao();
	const versao = dados?.nova?.versao;
	const [visivel, setVisivel] = useState(false);
	const [aberto, setAberto] = useState(false);

	useEffect(() => {
		if (!versao) return setVisivel(false);
		const conferir = () => {
			try {
				setVisivel(localStorage.getItem(CHAVE) !== marcaDeHoje(versao));
			} catch {
				setVisivel(true);
			}
		};
		conferir();
		window.addEventListener("focus", conferir);
		return () => window.removeEventListener("focus", conferir);
	}, [versao]);

	const fechar = () => {
		setVisivel(false);
		try {
			if (versao) localStorage.setItem(CHAVE, marcaDeHoje(versao));
		} catch {}
	};

	if (!dados?.nova) return null;
	return (
		<>
			{visivel && (
				<div role="status" className="flex items-center gap-3 border-b border-primary bg-primary px-4 py-2.5 text-primary-foreground md:px-6">
					<Sparkles className="hidden h-4 w-4 shrink-0 sm:block" />
					<p className="min-w-0 flex-1 text-sm">
						<b>Versão {dados.nova.versao} disponível.</b>{" "}
						<span className="hidden sm:inline">Você está usando a {dados.atual}.</span>
					</p>
					<Button size="sm" variant="outline" className="shrink-0 border-primary-foreground bg-primary text-primary-foreground hover:bg-primary-foreground hover:text-primary" onClick={() => setAberto(true)}>
						Ver novidades
					</Button>
					<button type="button" onClick={fechar} aria-label="Fechar até amanhã" title="Fechar até amanhã" className="flex h-8 w-8 shrink-0 items-center justify-center transition-colors hover:bg-primary-foreground hover:text-primary">
						<X className="h-4 w-4" />
					</button>
				</div>
			)}
			<DialogAtualizacao nova={dados.nova} atual={dados.atual} aberto={aberto} onOpenChange={setAberto} />
		</>
	);
}
