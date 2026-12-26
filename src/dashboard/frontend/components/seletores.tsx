"use client";

import { useState } from "react";
import { Check, ChevronsUpDown, Folder, Hash, Plus, Search, Users, Volume2, X } from "lucide-react";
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
import { cn } from "@/lib/utils";

export interface CargoOpcao {
	id: string;
	nome: string;
	cor: string;
	membros?: number;
	sistema?: "boost" | "assinatura" | "conexao" | null;
	acimaDoBot?: boolean;
}

export interface CanalOpcao {
	id: string;
	nome: string;
	tipo?: number;
}

export const NOME_SISTEMA: Record<string, string> = {
	boost: "booster",
	assinatura: "assinatura",
	conexao: "conexão",
};

export const corDoCargo = (cor?: string) =>
	cor && cor !== "#000000" ? cor : "oklch(var(--muted-foreground))";

export function RoleChip({
	cargo,
	onRemove,
	className,
}: {
	cargo?: CargoOpcao;
	onRemove?: () => void;
	className?: string;
}) {
	if (!cargo) return null;
	return (
		<span
			className={cn(
				"group inline-flex max-w-full items-center gap-1.5 border border-border bg-background py-1 pl-2 text-sm",
				onRemove ? "pr-1" : "pr-2.5",
				className,
			)}
		>
			<span
				className="h-2.5 w-2.5 shrink-0"
				style={{ backgroundColor: corDoCargo(cargo.cor) }}
			/>
			<span className="truncate">{cargo.nome}</span>
			{onRemove && (
				<button
					type="button"
					onClick={onRemove}
					className="p-0.5 text-muted-foreground transition-colors hover:text-destructive"
					aria-label={`Remover ${cargo.nome}`}
				>
					<X className="h-3.5 w-3.5" />
				</button>
			)}
		</span>
	);
}

export function RolePicker({
	cargos,
	selecionados,
	onChange,
	multiplo = true,
	placeholder,
	excluir = [],
	paraDar = true,
	className,
	disabled = false,
}: {
	cargos: CargoOpcao[];
	selecionados: string[];
	onChange: (ids: string[]) => void;
	multiplo?: boolean;
	placeholder: string;
	excluir?: string[];
	paraDar?: boolean;
	className?: string;
	disabled?: boolean;
}) {
	const [aberto, setAberto] = useState(false);
	const lista = cargos.filter(
		(c) => !excluir.includes(c.id) && !(paraDar && c.sistema),
	);
	const atual = !multiplo ? cargos.find((cargo) => selecionados.includes(cargo.id)) : undefined;
	const alternar = (id: string) => {
		if (!multiplo) {
			onChange([id]);
			setAberto(false);
			return;
		}
		onChange(
			selecionados.includes(id)
				? selecionados.filter((s) => s !== id)
				: [...selecionados, id],
		);
	};
	const marcados = lista.filter((c) => selecionados.includes(c.id));
	const resto = lista.filter((c) => !selecionados.includes(c.id));

	const item = (cargo: CargoOpcao) => {
		const marcado = selecionados.includes(cargo.id);
		const aviso = paraDar && cargo.acimaDoBot;
		return (
			<CommandItem
				key={cargo.id}
				value={`${cargo.nome} ${cargo.id}`}
				onSelect={() => alternar(cargo.id)}
				className={cn(
					"group mx-1 gap-3 px-2.5 py-2 transition-colors",
				)}
			>
				<span
					className="flex h-7 w-7 shrink-0 items-center justify-center border border-border"
				>
					<span
						className="h-2.5 w-2.5"
						style={{ backgroundColor: corDoCargo(cargo.cor) }}
					/>
				</span>
				<span className="min-w-0 flex-1">
					<span className="block truncate text-sm font-medium">{cargo.nome}</span>
					{cargo.membros !== undefined && (
						<span className="flex items-center gap-1 text-[11px] text-muted-foreground">
							<Users className="h-3 w-3" />
							{cargo.membros} {cargo.membros === 1 ? "membro" : "membros"}
						</span>
					)}
				</span>
				{aviso && (
					<span className="shrink-0 border border-forte px-1.5 py-0.5 text-[11px] font-medium text-foreground">
						acima do bot
					</span>
				)}
				{!aviso && cargo.sistema && (
					<span className="shrink-0 border border-border px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
						{NOME_SISTEMA[cargo.sistema]}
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
	};

	return (
		<Popover
			open={disabled ? false : aberto}
			onOpenChange={(open) => {
				if (!disabled) setAberto(open);
			}}
		>
			<PopoverTrigger asChild>
				<button
					type="button"
					role="combobox"
					disabled={disabled}
					aria-expanded={!disabled && aberto}
					className={cn(
						"group flex h-11 w-full items-center gap-3 border border-dashed border-forte bg-background px-3 text-left text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45",
						aberto && "border-solid border-primary text-foreground",
						className,
					)}
				>
					<span className="flex h-6 w-6 shrink-0 items-center justify-center border border-border text-foreground transition-transform">
						{atual ? (
							<span
								className="h-2.5 w-2.5"
								style={{ backgroundColor: corDoCargo(atual.cor) }}
							/>
						) : (
							<Plus className="h-3.5 w-3.5" />
						)}
					</span>
					<span className="flex-1 truncate">{atual?.nome ?? placeholder}</span>
					{multiplo && selecionados.length > 0 && (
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
				<Command>
					<CommandInput placeholder="Buscar cargo pelo nome ou ID..." />
					<CommandList className="max-h-80 py-1">
						<CommandEmpty>
							<div className="flex flex-col items-center gap-1 py-2">
								<Search className="h-5 w-5 text-muted-foreground" />
								<span className="text-sm text-muted-foreground">Nenhum cargo encontrado</span>
							</div>
						</CommandEmpty>
						{multiplo && marcados.length > 0 && (
							<CommandGroup heading={`Selecionados · ${marcados.length}`}>
								{marcados.map(item)}
							</CommandGroup>
						)}
						<CommandGroup heading={multiplo && marcados.length > 0 ? "Outros cargos" : "Cargos"}>
							{resto.map(item)}
						</CommandGroup>
					</CommandList>
				</Command>
				{multiplo && (
					<div className="flex items-center justify-between gap-2 border-t border-border px-3 py-2">
						<span className="text-xs text-muted-foreground">
							{selecionados.length === 0
								? "Nenhum selecionado"
								: `${selecionados.length} selecionado${selecionados.length === 1 ? "" : "s"}`}
						</span>
						<div className="flex items-center gap-1">
							{selecionados.length > 0 && (
								<Button
									variant="ghost"
									size="sm"
									className="h-8 px-2 text-xs text-muted-foreground hover:text-destructive"
									onClick={() => onChange([])}
								>
									Limpar
								</Button>
							)}
							<Button size="sm" className="h-8 px-3 text-xs" onClick={() => setAberto(false)}>
								Concluir
							</Button>
						</div>
					</div>
				)}
			</PopoverContent>
		</Popover>
	);
}

const IconeCanal = ({ canal, className }: { canal?: CanalOpcao; className?: string }) =>
	canal?.tipo === 2 ? (
		<Volume2 className={className} />
	) : canal?.tipo === 4 ? (
		<Folder className={className} />
	) : (
		<Hash className={className} />
	);

export function ChannelChip({
	canal,
	onRemove,
}: {
	canal?: CanalOpcao;
	onRemove?: () => void;
}) {
	if (!canal) return null;
	return (
		<span
			className={cn(
				"inline-flex max-w-full items-center gap-1 border border-border bg-background py-1 pl-2 text-sm",
				onRemove ? "pr-1" : "pr-2.5",
			)}
		>
			<IconeCanal canal={canal} className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
			<span className="truncate">{canal.nome}</span>
			{onRemove && (
				<button
					type="button"
					onClick={onRemove}
					className="p-0.5 text-muted-foreground transition-colors hover:text-destructive"
					aria-label={`Remover ${canal.nome}`}
				>
					<X className="h-3.5 w-3.5" />
				</button>
			)}
		</span>
	);
}

export function ChannelPicker({
	canais,
	selecionados,
	onChange,
	multiplo = true,
	placeholder,
	className,
	disabled = false,
}: {
	canais: CanalOpcao[];
	selecionados: string[];
	onChange: (ids: string[]) => void;
	multiplo?: boolean;
	placeholder: string;
	className?: string;
	disabled?: boolean;
}) {
	const [aberto, setAberto] = useState(false);
	const alternar = (id: string) => {
		if (!multiplo) {
			onChange(selecionados[0] === id ? [] : [id]);
			setAberto(false);
			return;
		}
		onChange(selecionados.includes(id) ? selecionados.filter((s) => s !== id) : [...selecionados, id]);
	};
	const atual = !multiplo ? canais.find((c) => c.id === selecionados[0]) : undefined;

	return (
		<Popover
			open={disabled ? false : aberto}
			onOpenChange={(open) => {
				if (!disabled) setAberto(open);
			}}
		>
			<PopoverTrigger asChild>
				<button
					type="button"
					role="combobox"
					disabled={disabled}
					aria-expanded={!disabled && aberto}
					className={cn(
						"group flex h-11 w-full items-center gap-3 border border-dashed border-forte bg-background px-3 text-left text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45",
						aberto && "border-solid border-primary text-foreground",
						atual && "border-solid text-foreground",
						className,
					)}
				>
					<span className="flex h-6 w-6 shrink-0 items-center justify-center border border-border text-foreground">
						{atual ? <IconeCanal canal={atual} className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
					</span>
					<span className="flex-1 truncate">{atual ? atual.nome : placeholder}</span>
					{multiplo && selecionados.length > 0 && (
						<span className="numero bg-primary px-1.5 py-0.5 text-[11px] text-primary-foreground">
							{selecionados.length}
						</span>
					)}
					<ChevronsUpDown className="h-4 w-4 shrink-0 text-muted-foreground" />
				</button>
			</PopoverTrigger>
			<PopoverContent className="w-[--radix-popover-trigger-width] min-w-[300px] max-w-[420px] overflow-hidden p-0" align="start">
				<Command>
					<CommandInput placeholder="Buscar canal..." />
					<CommandList className="max-h-80 py-1">
						<CommandEmpty>
							<div className="flex flex-col items-center gap-1 py-2">
								<Search className="h-5 w-5 text-muted-foreground" />
								<span className="text-sm text-muted-foreground">Nenhum canal encontrado</span>
							</div>
						</CommandEmpty>
						<CommandGroup heading="Canais">
							{canais.map((canal) => {
								const marcado = selecionados.includes(canal.id);
								return (
									<CommandItem
										key={canal.id}
										value={`${canal.nome} ${canal.id}`}
										onSelect={() => alternar(canal.id)}
										className={cn("group mx-1 gap-3 px-2.5 py-2")}
									>
										<span className="flex h-7 w-7 shrink-0 items-center justify-center border border-border text-muted-foreground">
											<IconeCanal canal={canal} className="h-3.5 w-3.5" />
										</span>
										<span className="min-w-0 flex-1 truncate text-sm font-medium">{canal.nome}</span>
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
					</CommandList>
				</Command>
				{multiplo && (
					<div className="flex items-center justify-between gap-2 border-t border-border px-3 py-2">
						<span className="text-xs text-muted-foreground">
							{selecionados.length === 0
								? "Nenhum selecionado"
								: `${selecionados.length} selecionado${selecionados.length === 1 ? "" : "s"}`}
						</span>
						<div className="flex items-center gap-1">
							{selecionados.length > 0 && (
								<Button variant="ghost" size="sm" className="h-8 px-2 text-xs text-muted-foreground hover:text-destructive" onClick={() => onChange([])}>
									Limpar
								</Button>
							)}
							<Button size="sm" className="h-8 px-3 text-xs" onClick={() => setAberto(false)}>
								Concluir
							</Button>
						</div>
					</div>
				)}
			</PopoverContent>
		</Popover>
	);
}
