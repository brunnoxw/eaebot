"use client";

import { Bold, Braces, Heading2, Italic, Smile } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { type EmojiGrade, GradeEmojis } from "./grade-emojis";

export type Variavel = { key: string; description: string };
export const nomeVariavel = (v: Variavel) => v.description.split(" · ex.: ")[0];
export const ehVariavelDeImagem = (v: Variavel) => /\bURL\b/i.test(v.description) && !/link/i.test(v.key);

export function CampoTexto({ valor, onChange, variaveis, emojis, focar }: { valor: string; onChange: (v: string) => void; variaveis: Variavel[]; emojis: EmojiGrade[]; focar?: boolean }) {
	const ref = useRef<HTMLTextAreaElement>(null);
	const [painel, setPainel] = useState<"variavel" | "emoji" | null>(null);
	const doTexto = variaveis.filter((v) => !/\bURL\b|\bhex\b/i.test(v.description));

	useLayoutEffect(() => {
		const el = ref.current;
		if (!el) return;
		el.style.height = "auto";
		el.style.height = `${el.scrollHeight}px`;
	}, [valor]);

	useEffect(() => {
		const el = ref.current;
		if (!focar || !el) return;
		el.focus({ preventScroll: true });
		el.setSelectionRange(el.value.length, el.value.length);
	}, [focar]);

	const trocar = (ini: number, fim: number, novo: string, selIni: number, selFim = selIni) => {
		onChange(valor.slice(0, ini) + novo + valor.slice(fim));
		requestAnimationFrame(() => {
			ref.current?.focus();
			ref.current?.setSelectionRange(selIni, selFim);
		});
	};
	const selecao = (): [number, number] => [ref.current?.selectionStart ?? valor.length, ref.current?.selectionEnd ?? valor.length];
	const inserir = (t: string) => {
		const [ini, fim] = selecao();
		trocar(ini, fim, t, ini + t.length);
	};
	const envolver = (m: string) => {
		const [ini, fim] = selecao();
		trocar(ini, fim, m + valor.slice(ini, fim) + m, ini + m.length, fim + m.length);
	};
	const titulo = () => {
		const [pos] = selecao();
		const ini = valor.lastIndexOf("\n", pos - 1) + 1;
		const atual = valor.slice(ini).match(/^#{1,3} /)?.[0] ?? "";
		const novo = atual ? "" : "## ";
		trocar(ini, ini + atual.length, novo, Math.max(ini, pos + novo.length - atual.length));
	};
	const botao = "inline-flex h-8 items-center gap-1.5 px-2 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground";

	return (
		<div className="border border-border bg-background focus-within:border-forte">
			<div className="flex flex-wrap items-center border-b border-border">
				{(
					[
						["Título", Heading2, titulo],
						["Negrito (Ctrl+B)", Bold, () => envolver("**")],
						["Itálico (Ctrl+I)", Italic, () => envolver("*")],
					] as const
				).map(([rotulo, Icone, acao]) => (
					<button key={rotulo} type="button" title={rotulo} aria-label={rotulo} onMouseDown={(e) => e.preventDefault()} onClick={acao} className={botao}>
						<Icone className="h-3.5 w-3.5" />
					</button>
				))}
				<span className="ml-auto flex">
					{(
						[
							["variavel", "Variável", Braces],
							["emoji", "Emoji", Smile],
						] as const
					).map(([id, rotulo, Icone]) =>
						id === "variavel" && !doTexto.length ? null : (
							<button
								key={id}
								type="button"
								aria-expanded={painel === id}
								onMouseDown={(e) => e.preventDefault()}
								onClick={() => setPainel(painel === id ? null : id)}
								className={cn(botao, painel === id && "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground")}
							>
								<Icone className="h-3.5 w-3.5" /> {rotulo}
							</button>
						)
					)}
				</span>
			</div>
			{painel === "variavel" && (
				<div className="scrollbar-thin flex max-h-44 flex-wrap gap-1.5 overflow-y-auto border-b border-border p-2">
					{doTexto.map((v) => (
						<button key={v.key} type="button" title={`{${v.key}}`} onMouseDown={(e) => e.preventDefault()} onClick={() => inserir(`{${v.key}}`)} className="border border-border px-2 py-1 text-left text-xs transition-colors hover:border-primary">
							{nomeVariavel(v)}
						</button>
					))}
				</div>
			)}
			{painel === "emoji" && <GradeEmojis className="border-b border-border p-2" emojis={emojis} onEscolher={(e) => inserir(`{emoji:${e.nome}}`)} onTexto={inserir} />}
			<textarea
				ref={ref}
				value={valor}
				onChange={(e) => onChange(e.target.value)}
				onKeyDown={(e) => {
					if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
					const marca = { b: "**", i: "*" }[e.key.toLowerCase()];
					if (!marca) return;
					e.preventDefault();
					envolver(marca);
				}}
				placeholder="Escreva aqui..."
				rows={2}
				className="block min-h-16 w-full resize-none bg-transparent px-3 py-2.5 text-sm leading-relaxed outline-none placeholder:text-muted-foreground"
			/>
		</div>
	);
}
