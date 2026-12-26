"use client";

import { useState } from "react";
import { SmilePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { SEM_EMOJI, urlEmoji, type EmojiBotao, type Resposta } from "./tipos";

type Aba = "bot" | "servidor" | "padrao";

const ABAS: Array<{ id: Aba; nome: string }> = [
	{ id: "bot", nome: "Do bot" },
	{ id: "servidor", nome: "Do servidor" },
	{ id: "padrao", nome: "Padrão" },
];

const SUGESTOES = "🎮 🔫 ⚔️ 🏆 🎯 🎲 ⚽ 🏎️ 🎵 🎧 🎬 📺 📚 💻 🎨 📢 🔔 🎉 ⭐ 🔥 💚 💜 🌙 ☀️".split(" ");

export function EmojiVisual({ emoji, className }: { emoji: EmojiBotao; className?: string }) {
	if (emoji.id) {
		return <img src={urlEmoji(emoji)} alt={emoji.nome} className={cn("h-5 w-5 object-contain", className)} />;
	}
	return <span className={cn("text-lg leading-none", className)}>{emoji.nome}</span>;
}

export function EmojiPicker({
	valor,
	emojis,
	onChange,
}: {
	valor: EmojiBotao;
	emojis: Resposta["emojis"];
	onChange: (emoji: EmojiBotao) => void;
}) {
	const [aberto, setAberto] = useState(false);
	const [aba, setAba] = useState<Aba>("bot");
	const [busca, setBusca] = useState("");
	const [digitado, setDigitado] = useState("");

	const escolher = (emoji: EmojiBotao) => {
		onChange(emoji);
		setAberto(false);
		setBusca("");
		setDigitado("");
	};
	const lista = aba === "padrao" ? [] : emojis[aba].filter((e) => e.nome.toLowerCase().includes(busca.toLowerCase()));

	return (
		<Popover open={aberto} onOpenChange={setAberto}>
			<PopoverTrigger asChild>
				<button
					type="button"
					aria-label="Escolher emoji"
					title="Escolher emoji"
					className="flex h-11 w-11 shrink-0 items-center justify-center border border-border bg-background text-muted-foreground transition-colors hover:border-forte hover:text-foreground"
				>
					{valor.nome ? <EmojiVisual emoji={valor} /> : <SmilePlus className="h-4 w-4" />}
				</button>
			</PopoverTrigger>
			<PopoverContent align="start" className="w-[320px] max-w-[calc(100vw-2rem)] space-y-3 p-3">
				<div className="grid grid-cols-3 gap-1 border border-border p-0.5">
					{ABAS.map((a) => (
						<button
							key={a.id}
							type="button"
							aria-pressed={aba === a.id}
							onClick={() => setAba(a.id)}
							className={cn(
								"px-1 py-1.5 text-xs font-medium transition-colors",
								aba === a.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
							)}
						>
							{a.nome}
						</button>
					))}
				</div>

				{aba === "padrao" ? (
					<>
						<div className="flex gap-2">
							<Input
								value={digitado}
								onChange={(e) => setDigitado(e.target.value)}
								placeholder="Cole um emoji"
								maxLength={32}
							/>
							<Button disabled={!digitado.trim()} onClick={() => escolher({ ...SEM_EMOJI, nome: digitado.trim() })}>
								Usar
							</Button>
						</div>
						<div className="grid grid-cols-8 gap-1">
							{SUGESTOES.map((nome) => (
								<button
									key={nome}
									type="button"
									onClick={() => escolher({ ...SEM_EMOJI, nome })}
									className="flex h-8 items-center justify-center text-lg border border-transparent transition-colors hover:border-forte hover:bg-accent"
								>
									{nome}
								</button>
							))}
						</div>
					</>
				) : (
					<>
						<Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar pelo nome" />
						{lista.length === 0 ? (
							<p className="py-6 text-center text-xs text-muted-foreground">Nenhum emoji encontrado.</p>
						) : (
							<div className="grid max-h-56 grid-cols-8 gap-1 overflow-y-auto">
								{lista.map((e) => (
									<button
										key={e.id}
										type="button"
										title={e.nome}
										aria-label={e.nome}
										onClick={() => escolher(e)}
										className={cn(
											"flex h-8 items-center justify-center border transition-colors hover:bg-accent",
											valor.id === e.id ? "border-primary bg-secondary" : "border-transparent hover:border-forte"
										)}
									>
										<EmojiVisual emoji={e} />
									</button>
								))}
							</div>
						)}
					</>
				)}

				{valor.nome && (
					<Button variant="ghost" size="sm" className="w-full" onClick={() => escolher({ ...SEM_EMOJI })}>
						<X className="mr-2 h-3.5 w-3.5" />
						Tirar emoji
					</Button>
				)}
			</PopoverContent>
		</Popover>
	);
}
