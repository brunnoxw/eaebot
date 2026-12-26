"use client";

import { useEffect, useSyncExternalStore } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/hooks/use-auth";

export interface VersaoNova {
	versao: string;
	titulo: string;
	notas: string;
	url: string;
	publicadaEm: string;
}

export interface Atualizacao {
	atual: string;
	nova: VersaoNova | null;
	verificadoEm: number | null;
	erro: string | null;
	dm: boolean;
}

const RECARREGAR_MS = 60 * 60 * 1000;
let dados: Atualizacao | null = null;
let buscadoEm = 0;
const ouvintes = new Set<() => void>();

export function definirAtualizacao(nova: Atualizacao) {
	dados = nova;
	for (const avisar of ouvintes) avisar();
}

function assinar(avisar: () => void) {
	ouvintes.add(avisar);
	return () => {
		ouvintes.delete(avisar);
	};
}

function buscar() {
	if (Date.now() - buscadoEm < RECARREGAR_MS) return;
	buscadoEm = Date.now();
	api
		.get("/api/bot/atualizacao")
		.then(definirAtualizacao)
		.catch(() => {
			buscadoEm = 0;
		});
}

export function useAtualizacao() {
	const { isDono } = useAuth();
	const atual = useSyncExternalStore(assinar, () => dados, () => null);
	useEffect(() => {
		if (!isDono) return;
		buscar();
		const timer = setInterval(buscar, RECARREGAR_MS);
		return () => clearInterval(timer);
	}, [isDono]);
	return isDono ? atual : null;
}
