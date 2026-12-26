"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

type RespostaConfig<C> = { sucesso: boolean; erro?: string; config: C };

export function useConfig<C, R extends RespostaConfig<C>>(rota: string, aoSalvar = "Configuração salva.") {
	const { toast } = useToast();
	const [dados, setDados] = useState<R | null>(null);
	const [config, setConfig] = useState<C | null>(null);
	const [original, setOriginal] = useState<C | null>(null);
	const [carregando, setCarregando] = useState(true);
	const [salvando, setSalvando] = useState(false);
	const [erro, setErro] = useState<string | null>(null);
	const toastRef = useRef(toast);
	toastRef.current = toast;

	const aplicar = useCallback((r: R, soDados = false) => {
		if (!r?.sucesso) throw new Error(r?.erro || "Resposta inválida do servidor.");
		setDados(r);
		setErro(null);
		if (soDados) return;
		setConfig(r.config);
		setOriginal(r.config);
	}, []);

	const recarregar = useCallback(
		async (soDados = false) => {
			try {
				aplicar(await api.get(rota), soDados);
			} catch (e: any) {
				if (soDados) toastRef.current({ title: "Não consegui atualizar", description: e?.message, variant: "destructive" });
				else setErro(e?.message || "Erro ao carregar");
			} finally {
				setCarregando(false);
			}
		},
		[rota, aplicar]
	);
	useEffect(() => {
		recarregar();
	}, [recarregar]);

	const salvar = async () => {
		try {
			setSalvando(true);
			aplicar(await api.put(rota, config));
			toast({ title: "Salvo!", description: aoSalvar });
		} catch (e: any) {
			toast({ title: "Erro ao salvar", description: e?.message, variant: "destructive" });
		} finally {
			setSalvando(false);
		}
	};

	const [ocupado, setOcupado] = useState<string | null>(null);
	const acao = async (chave: string, fn: () => Promise<unknown>, ok: string) => {
		try {
			setOcupado(chave);
			await fn();
			toast({ title: ok });
			return true;
		} catch (e: any) {
			toast({ title: "Não deu certo", description: e?.message, variant: "destructive" });
			return false;
		} finally {
			setOcupado(null);
		}
	};

	return {
		dados,
		config,
		original,
		set: (p: Partial<C>) => setConfig((c) => (c ? { ...c, ...p } : c)),
		alterado: !!config && JSON.stringify(config) !== JSON.stringify(original),
		descartar: () => setConfig(original),
		salvar,
		salvando,
		carregando,
		erro,
		recarregar,
		aplicar,
		acao,
		ocupado,
	};
}
