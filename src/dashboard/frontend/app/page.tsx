"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Chamada } from "@/components/site/Chamada";
import { CodigoAberto } from "@/components/site/CodigoAberto";
import { COMANDOS_PADRAO, type ComandoBot } from "@/components/site/dados";
import { Equipe, type Desenvolvedor } from "@/components/site/Equipe";
import { FaixaComandos } from "@/components/site/FaixaComandos";
import { PreviaCard } from "@/components/site/PreviaCard";
import { Rodape } from "@/components/site/Rodape";
import { Sistemas } from "@/components/site/Sistemas";
import { Teste } from "@/components/site/Teste";
import { Topo } from "@/components/site/Topo";
import { api } from "@/lib/api";

export default function Home() {
	const [equipe, setEquipe] = useState<Desenvolvedor[]>([]);
	const [carregando, setCarregando] = useState(true);
	const [erro, setErro] = useState(false);
	const [comandos, setComandos] = useState<ComandoBot[] | null>(null);

	const carregarEquipe = useCallback(async () => {
		setCarregando(true);
		setErro(false);
		try {
			const resposta = await api.get("/api/bot/devs");
			if (!resposta.success) throw new Error(resposta.message);
			setEquipe(resposta.data || []);
		} catch (e) {
			console.error("Erro ao carregar desenvolvedores:", e);
			setErro(true);
		} finally {
			setCarregando(false);
		}
	}, []);

	useEffect(() => {
		carregarEquipe();
		api
			.get("/api/bot/comandos")
			.then((r) => setComandos(r.comandos))
			.catch(() => {});
	}, [carregarEquipe]);

	const deBarra = useMemo(() => (comandos || []).filter((c) => c.tipo === "slash"), [comandos]);
	const lista = deBarra.length ? deBarra : COMANDOS_PADRAO;

	return (
		<>
			<main>
				<Topo />
				<FaixaComandos comandos={lista} />
				<Sistemas />
				<Teste comandos={lista} />
				<PreviaCard />
				<CodigoAberto />
				<Equipe equipe={equipe} carregando={carregando} erro={erro} onRepetir={carregarEquipe} />
				<Chamada />
			</main>
			<Rodape situacao={carregando ? "carregando" : erro ? "fora" : "online"} />
		</>
	);
}
