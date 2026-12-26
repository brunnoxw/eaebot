"use client";

import { Sparkles } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAtualizacao } from "@/hooks/use-atualizacao";
import { DialogAtualizacao } from "./DialogAtualizacao";

export function BotaoAtualizacao() {
	const dados = useAtualizacao();
	const [aberto, setAberto] = useState(false);
	if (!dados?.nova) return null;
	return (
		<>
			<Button className="h-9 w-full justify-start" onClick={() => setAberto(true)}>
				<Sparkles className="mr-3 h-4 w-4 shrink-0" />
				<span className="truncate">Versão {dados.nova.versao}</span>
			</Button>
			<DialogAtualizacao nova={dados.nova} atual={dados.atual} aberto={aberto} onOpenChange={setAberto} />
		</>
	);
}
