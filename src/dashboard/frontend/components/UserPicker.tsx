"use client";

import { useEffect, useState } from "react";
import { Bot, Check, ChevronsUpDown, Loader2, Plus, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	Command,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { FotoUsuario } from "@/components/dash-ui";

export interface UsuarioOpcao {
	id: string;
	nome: string;
	username?: string;
	avatar: string | null;
	bot: boolean;
	noServidor: boolean;
}

export function UserChip({ usuario, onRemove }: { usuario: UsuarioOpcao; onRemove?: () => void }) {
	return (
		<span
			className={cn(
				"inline-flex max-w-full items-center gap-1.5 border border-border bg-background py-1 pl-1.5 text-sm",
				onRemove ? "pr-1" : "pr-2.5",
			)}
		>
			<FotoUsuario src={usuario.avatar} className="h-5 w-5" />
			<span className="truncate">{usuario.nome}</span>
			{usuario.bot && (
				<span className="rotulo border border-forte px-1 leading-4 tracking-normal">BOT</span>
			)}
			{onRemove && (
				<button
					type="button"
					onClick={onRemove}
					className="p-0.5 text-muted-foreground transition-colors hover:text-destructive"
					aria-label={`Remover ${usuario.nome}`}
				>
					<X className="h-3.5 w-3.5" />
				</button>
			)}
		</span>
	);
}

export function UserPicker({
	selecionados,
	conhecidos,
	onChange,
	buscarUrl,
	placeholder,
}: {
	selecionados: string[];
	conhecidos: UsuarioOpcao[];
	onChange: (ids: string[], marcados: UsuarioOpcao[]) => void;
	buscarUrl: string;
	placeholder: string;
}) {
	const [aberto, setAberto] = useState(false);
	const [busca, setBusca] = useState("");
	const [resultados, setResultados] = useState<UsuarioOpcao[]>([]);
	const [carregando, setCarregando] = useState(false);

	useEffect(() => {
		if (!aberto) return;
		let cancelado = false;
		const timer = setTimeout(async () => {
			setCarregando(true);
			try {
				const res = await api.get(`${buscarUrl}?q=${encodeURIComponent(busca.trim())}`);
				if (!cancelado) setResultados(res.usuarios || []);
			} catch {
				if (!cancelado) setResultados([]);
			} finally {
				if (!cancelado) setCarregando(false);
			}
		}, 250);
		return () => {
			cancelado = true;
			clearTimeout(timer);
		};
	}, [aberto, busca, buscarUrl]);

	const alternar = (usuario: UsuarioOpcao) => {
		const ids = selecionados.includes(usuario.id)
			? selecionados.filter((id) => id !== usuario.id)
			: [...selecionados, usuario.id];
		const mapa = new Map([...conhecidos, ...resultados].map((u) => [u.id, u]));
		mapa.set(usuario.id, usuario);
		onChange(ids, ids.map((id) => mapa.get(id)).filter((u): u is UsuarioOpcao => !!u));
	};

	return (
		<Popover open={aberto} onOpenChange={setAberto}>
			<PopoverTrigger asChild>
				<button
					type="button"
					role="combobox"
					aria-expanded={aberto}
					className={cn(
						"group flex h-11 w-full items-center gap-3 border border-dashed border-forte bg-background px-3 text-left text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
						aberto && "border-solid border-primary text-foreground",
					)}
				>
					<span className="flex h-6 w-6 shrink-0 items-center justify-center border border-border text-foreground">
						<Plus className="h-3.5 w-3.5" />
					</span>
					<span className="flex-1 truncate">{placeholder}</span>
					{selecionados.length > 0 && (
						<span className="numero bg-primary px-1.5 py-0.5 text-[11px] text-primary-foreground">
							{selecionados.length}
						</span>
					)}
					<ChevronsUpDown className="h-4 w-4 shrink-0 text-muted-foreground" />
				</button>
			</PopoverTrigger>
			<PopoverContent
				className="w-[--radix-popover-trigger-width] min-w-[320px] max-w-[420px] overflow-hidden p-0"
				align="start"
			>
				<Command shouldFilter={false}>
					<CommandInput
						value={busca}
						onValueChange={setBusca}
						placeholder="Buscar por nome ou colar o ID..."
					/>
					<CommandList className="max-h-80 py-1">
						{carregando && resultados.length === 0 ? (
							<div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
								<Loader2 className="h-4 w-4 animate-spin" /> Buscando...
							</div>
						) : (
							<CommandEmpty>
								<div className="flex flex-col items-center gap-1 py-2">
									<Search className="h-5 w-5 text-muted-foreground" />
									<span className="text-sm text-muted-foreground">Ninguém encontrado</span>
									<span className="text-xs text-muted-foreground">
										Fora do servidor? Cole o ID da conta.
									</span>
								</div>
							</CommandEmpty>
						)}
						{resultados.length > 0 && (
							<CommandGroup heading={busca.trim() ? "Resultados" : "Bots do servidor"}>
								{resultados.map((usuario) => {
									const marcado = selecionados.includes(usuario.id);
									return (
										<CommandItem
											key={usuario.id}
											value={usuario.id}
											onSelect={() => alternar(usuario)}
											className={cn(
												"group mx-1 gap-3 px-2.5 py-2 transition-colors",
											)}
										>
											<FotoUsuario src={usuario.avatar} className="h-7 w-7" />
											<span className="min-w-0 flex-1">
												<span className="block truncate text-sm font-medium">{usuario.nome}</span>
												<span className="block truncate text-[11px] text-muted-foreground">
													{usuario.username ? `@${usuario.username}` : usuario.id}
												</span>
											</span>
											{usuario.bot && (
												<span className="flex shrink-0 items-center gap-1 border border-border px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
													<Bot className="h-3 w-3" /> bot
												</span>
											)}
											{!usuario.noServidor && (
												<span className="shrink-0 border border-forte px-1.5 py-0.5 text-[11px] font-medium text-foreground">
													fora do servidor
												</span>
											)}
											<span
												className={cn(
													"flex h-5 w-5 shrink-0 items-center justify-center border transition-colors",
													marcado
														? "border-primary bg-primary text-primary-foreground"
														: "border-forte text-transparent group-hover:border-primary",
												)}
											>
												<Check className="h-3 w-3" strokeWidth={3} />
											</span>
										</CommandItem>
									);
								})}
							</CommandGroup>
						)}
					</CommandList>
				</Command>
				<div className="flex items-center justify-between gap-2 border-t border-border px-3 py-2">
					<span className="text-xs text-muted-foreground">
						{selecionados.length === 0
							? "Nenhum selecionado"
							: `${selecionados.length} selecionado${selecionados.length === 1 ? "" : "s"}`}
					</span>
					<Button size="sm" className="h-8 px-3 text-xs" onClick={() => setAberto(false)}>
						Concluir
					</Button>
				</div>
			</PopoverContent>
		</Popover>
	);
}
