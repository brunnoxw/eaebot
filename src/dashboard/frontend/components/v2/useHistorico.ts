"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const LIMITE = 100;
const AGRUPAR_MS = 600;

export function useHistorico<T>(valor: T, onChange: (v: T) => void, chave?: string) {
	const passado = useRef<T[]>([]);
	const futuro = useRef<T[]>([]);
	const ultimo = useRef(0);
	const [, setVersao] = useState(0);
	const atualizar = () => setVersao((n) => n + 1);

	useEffect(() => {
		passado.current = [];
		futuro.current = [];
		ultimo.current = 0;
		atualizar();
	}, [chave]);

	const mudar = useCallback(
		(novo: T) => {
			const agora = Date.now();
			if (agora - ultimo.current > AGRUPAR_MS || !passado.current.length) {
				passado.current.push(valor);
				if (passado.current.length > LIMITE) passado.current.shift();
			}
			ultimo.current = agora;
			futuro.current = [];
			onChange(novo);
			atualizar();
		},
		[valor, onChange]
	);

	const desfazer = useCallback(() => {
		const anterior = passado.current.pop();
		if (anterior === undefined) return;
		futuro.current.push(valor);
		ultimo.current = 0;
		onChange(anterior);
		atualizar();
	}, [valor, onChange]);

	const refazer = useCallback(() => {
		const proximo = futuro.current.pop();
		if (proximo === undefined) return;
		passado.current.push(valor);
		ultimo.current = 0;
		onChange(proximo);
		atualizar();
	}, [valor, onChange]);

	const onKeyDown = useCallback(
		(e: React.KeyboardEvent) => {
			if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
			const k = e.key.toLowerCase();
			if (k === "z" && !e.shiftKey) {
				e.preventDefault();
				desfazer();
			} else if ((k === "z" && e.shiftKey) || k === "y") {
				e.preventDefault();
				refazer();
			}
		},
		[desfazer, refazer]
	);

	return { mudar, desfazer, refazer, onKeyDown, podeDesfazer: passado.current.length > 0, podeRefazer: futuro.current.length > 0 };
}
