"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { MensagemDef, V2 } from "@/lib/types-v2";

export type ChaveMensagem = "painel" | "ficha" | "dm_aprovado" | "dm_negado";
export type Mensagens = Record<ChaveMensagem, V2[] | null>;
export type Previa = { cor: string; bot_nome: string; bot_avatar: string | null };
export type DadosMensagens = { defs: Record<ChaveMensagem, MensagemDef>; previa: Previa };

const VAZIAS: Mensagens = { painel: null, ficha: null, dm_aprovado: null, dm_negado: null };
const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function useMensagens() {
	const [dados, setDados] = useState<DadosMensagens | null>(null);
	const [salvas, setSalvas] = useState<Mensagens>(VAZIAS);
	const [valores, setValores] = useState<Mensagens>(VAZIAS);
	const [erro, setErro] = useState(false);

	const carregar = useCallback(async () => {
		setErro(false);
		try {
			const [painel, pedido] = await Promise.all([api.get("/api/whitelist/mensagem-v2"), api.get("/api/whitelist/mensagens")]);
			const atuais: Mensagens = { ...VAZIAS, ...pedido.mensagens, painel: painel.mensagem ?? null };
			setDados({ defs: { ...pedido.defs, painel: painel.def }, previa: pedido.previa });
			setSalvas(atuais);
			setValores(atuais);
		} catch {
			setErro(true);
		}
	}, []);

	useEffect(() => {
		carregar();
	}, [carregar]);

	const salvar = async () => {
		const { painel, ...pedido } = valores;
		const { painel: painelSalvo, ...pedidoSalvo } = salvas;
		if (!igual(painel, painelSalvo)) {
			const r = await api.put("/api/whitelist/mensagem-v2", { mensagem: painel });
			setSalvas((s) => ({ ...s, painel: r.mensagem }));
			setValores((v) => ({ ...v, painel: r.mensagem }));
		}
		if (!igual(pedido, pedidoSalvo)) {
			const r = await api.put("/api/whitelist/mensagens", { mensagens: pedido });
			setSalvas((s) => ({ ...s, ...r.mensagens }));
			setValores((v) => ({ ...v, ...r.mensagens }));
		}
	};

	return {
		dados,
		erro,
		carregar,
		valores,
		mudar: (chave: ChaveMensagem, valor: V2[] | null) => setValores((v) => ({ ...v, [chave]: valor })),
		alterado: !igual(valores, salvas),
		salvar,
		descartar: () => setValores(salvas),
	};
}
