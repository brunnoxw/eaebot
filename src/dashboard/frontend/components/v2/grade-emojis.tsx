"use client";

import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type EmojiGrade = { nome: string; id?: string; formato?: string | null; url?: string | null };

const simples = (s: string) =>
	s
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[\s_-]+/g, "");
const ehEmoji = (s: string) => /^(<a?:\w{2,32}:\d{17,20}>|\{emoji:[\w-]{1,40}\})$/.test(s) || (s.length <= 16 && /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u.test(s));

export function GradeEmojis({ emojis, onEscolher, onTexto, atual, className }: { emojis: EmojiGrade[]; onEscolher: (e: EmojiGrade) => void; onTexto: (texto: string) => void; atual?: string | null; className?: string }) {
	const [busca, setBusca] = useState("");
	const colado = ehEmoji(busca.trim()) ? busca.trim() : null;
	const lista = useMemo(() => {
		const q = simples(busca.trim());
		if (!q) return emojis;
		const achados = emojis.filter((e) => simples(e.nome).includes(q));
		return achados.sort((a, b) => Number(simples(b.nome).startsWith(q)) - Number(simples(a.nome).startsWith(q)));
	}, [emojis, busca]);
	const primeiro = busca.trim() ? lista[0] : undefined;

	return (
		<div className={className}>
			<div className="relative">
				<Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
				<Input
					autoFocus
					value={busca}
					onChange={(e) => setBusca(e.target.value)}
					onKeyDown={(e) => {
						if (e.key !== "Enter") return;
						e.preventDefault();
						if (colado) onTexto(colado);
						else if (primeiro) onEscolher(primeiro);
					}}
					placeholder="Buscar pelo nome ou colar um emoji"
					aria-label="Buscar emoji"
					className="h-9 pl-8 text-xs"
				/>
			</div>
			{colado && (
				<button type="button" onClick={() => onTexto(colado)} className="mt-2 w-full border border-primary px-2 py-1.5 text-left text-xs transition-colors hover:bg-accent">
					Usar {colado}
				</button>
			)}
			<div className="scrollbar-thin mt-2 grid max-h-52 grid-cols-[repeat(auto-fill,minmax(36px,1fr))] gap-0.5 overflow-y-auto">
				{lista.map((e) => (
					<button
						key={`${e.nome}-${e.id ?? ""}`}
						type="button"
						title={e.nome}
						aria-label={e.nome}
						onClick={() => onEscolher(e)}
						className={cn("flex h-9 items-center justify-center border transition-colors hover:border-primary", atual === e.nome ? "border-primary bg-accent" : "border-transparent")}
					>
						{e.url ? <img src={e.url} alt="" loading="lazy" className="h-5 w-5 object-contain" /> : <span className="text-base leading-none">{e.formato}</span>}
					</button>
				))}
			</div>
			{!lista.length && !colado && <p className="py-4 text-center text-xs text-muted-foreground">{emojis.length ? `Nenhum emoji com "${busca.trim()}".` : "Os emojis do bot não carregaram. Você ainda pode colar um."}</p>}
			{primeiro && !colado && <p className="mt-1.5 text-[11px] text-muted-foreground">Enter escolhe {primeiro.nome}</p>}
		</div>
	);
}
