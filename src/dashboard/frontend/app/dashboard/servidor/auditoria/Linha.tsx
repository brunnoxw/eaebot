"use client";

import { Copy, Hash, ListFilter } from "lucide-react";
import type { ReactNode } from "react";
import { FotoUsuario } from "@/components/dash-ui";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { EmojiView, type PreviewCtx } from "@/components/v2/discord-preview";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import type { Pessoa, Referencias, Registro } from "./tipos";

const EM_MASSA = "73";
const EM = { Canal: "no canal", Cargo: "no cargo" } as Record<string, string>;
const MARCA = /(<(?:@&|@|#)\d+>)/g;

type Ver = (p: Pessoa) => void;

const hora = (data: string) => new Date(data).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

function Item({ id, nome, children, className, cor, onVer }: { id: string; nome: string; children: ReactNode; className?: string; cor?: string; onVer?: () => void }) {
	const { toast } = useToast();
	const copiar = async () => {
		try {
			await navigator.clipboard.writeText(id);
			toast({ title: "ID copiado", description: id });
		} catch {
			toast({ title: "Não deu para copiar", description: `O ID é ${id}`, variant: "destructive" });
		}
	};
	return (
		<DropdownMenu modal={false}>
			<DropdownMenuTrigger asChild>
				<button
					type="button"
					style={cor ? { color: `color-mix(in srgb, ${cor} 50%, currentColor)`, backgroundColor: `color-mix(in srgb, ${cor} 22%, transparent)` } : undefined}
					className={cn("inline-flex min-w-0 max-w-full items-center gap-1.5 px-1.5 py-0.5 align-middle text-sm font-medium transition-opacity hover:opacity-75 data-[state=open]:opacity-75", !cor && "bg-secondary", className)}
				>
					{children}
				</button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="start" className="w-64 p-1.5">
				<DropdownMenuLabel className="space-y-1 px-3 py-2.5 font-sans text-sm font-semibold normal-case tracking-normal text-foreground">
					<span className="block truncate">{nome}</span>
					<span className="numero block text-xs font-normal text-muted-foreground">{id}</span>
				</DropdownMenuLabel>
				<DropdownMenuSeparator />
				<DropdownMenuItem onSelect={copiar} className="gap-3 px-3 py-2.5">
					<Copy className="h-4 w-4 shrink-0 text-muted-foreground" />
					Copiar ID
				</DropdownMenuItem>
				{onVer && (
					<DropdownMenuItem onSelect={onVer} className="gap-3 px-3 py-2.5">
						<ListFilter className="h-4 w-4 shrink-0 text-muted-foreground" />
						Ver só essa pessoa
					</DropdownMenuItem>
				)}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

function ItemPessoa({ pessoa, onVer }: { pessoa: Pessoa; onVer: Ver }) {
	if (!pessoa.id) return <span className="text-muted-foreground">{pessoa.nome}</span>;
	return (
		<Item id={pessoa.id} nome={pessoa.nome} onVer={() => onVer(pessoa)}>
			<FotoUsuario src={pessoa.avatar} className="h-4 w-4" />
			<span className="truncate">{pessoa.nome}</span>
		</Item>
	);
}

function Mencao({ marca, refs, onVer, semApagado }: { marca: string; refs: Referencias; onVer: Ver; semApagado?: boolean }) {
	const chave = marca.slice(1, -1);
	const ref = refs[chave];
	const id = chave.replace(/\D/g, "");
	if (!chave.startsWith("#") && !chave.startsWith("@&")) return <ItemPessoa pessoa={{ id, nome: ref?.nome || id, avatar: ref?.avatar || null }} onVer={onVer} />;
	const canal = chave.startsWith("#");
	const nome = ref?.nome || (canal ? "Canal apagado" : "Cargo apagado");
	return (
		<Item id={id} nome={nome} cor={ref?.cor}>
			{canal ? <Hash className="h-3.5 w-3.5 shrink-0 opacity-70" /> : <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", !ref?.cor && "bg-muted-foreground")} style={ref?.cor ? { backgroundColor: ref.cor } : undefined} />}
			<span className="truncate">{nome}</span>
			{ref?.nome && !ref.vivo && !semApagado && <span className="shrink-0 text-xs font-normal opacity-70">apagado</span>}
		</Item>
	);
}

export function Texto({ children, ...resto }: { children: string; refs: Referencias; onVer: Ver; semApagado?: boolean }) {
	return <>{children.split(MARCA).map((p, i) => (i % 2 ? <Mencao key={i} marca={p} {...resto} /> : p))}</>;
}

export function Linha({ r, refs, ctx, onVer }: { r: Registro; refs: Referencias; ctx: PreviewCtx; onVer: Ver }) {
	const t = { refs, onVer };
	const solto = r.alvoID && !r.alvo.includes("<") && /^\d{17,20}$/.test(r.alvoID);
	return (
		<li className="flex gap-4 px-5 py-4">
			<span className="flex h-9 w-9 shrink-0 items-center justify-center text-xl [&_img]:size-6 [&_span]:text-xl">
				<EmojiView value={r.emoji} ctx={ctx} />
			</span>
			<div className="min-w-0 flex-1 space-y-2">
				<div className="flex items-baseline justify-between gap-3">
					<p className="min-w-0 break-words font-semibold leading-tight">{r.acao}</p>
					<time dateTime={r.em} title={new Date(r.em).toLocaleString("pt-BR")} className="numero shrink-0 text-xs text-muted-foreground">
						{hora(r.em)}
					</time>
				</div>
				<div className="flex flex-wrap items-center gap-x-1.5 gap-y-1.5 text-sm text-muted-foreground [&_button]:text-foreground">
					<span>Feito por</span>
					<ItemPessoa pessoa={r.autor} onVer={onVer} />
					{r.alvo && r.pessoa?.id !== r.autor.id && (
						<>
							<span>{EM[r.alvoTipo] || "em"}</span>
							{r.pessoa ? (
								<ItemPessoa pessoa={r.pessoa} onVer={onVer} />
							) : solto ? (
								<Item id={r.alvoID as string} nome={r.alvo}>
									<span className="truncate">{r.alvo}</span>
								</Item>
							) : (
								<span className="min-w-0 break-words font-medium text-foreground">
									<Texto {...t} semApagado={r.apagou}>
										{r.alvo}
									</Texto>
								</span>
							)}
						</>
					)}
					{r.como && <span>· {r.como}</span>}
				</div>
				{(r.origem || r.canal || r.quantidade || r.permissaoDe || r.regra) && (
					<div className="flex flex-wrap items-center gap-x-1.5 gap-y-1.5 text-sm text-muted-foreground [&_button]:text-foreground">
						{r.origem && <Texto {...t}>{r.origem}</Texto>}
						{r.origem && r.canal && <span aria-label="para">→</span>}
						{r.canal && <Texto {...t}>{r.canal}</Texto>}
						{r.quantidade && <span>{r.quantidade}</span>}
						{r.permissaoDe && (
							<>
								<span>permissão de</span>
								<Texto {...t}>{r.permissaoDe}</Texto>
							</>
						)}
						{r.regra && <span>regra {r.regra}</span>}
					</div>
				)}
				{([["+", r.adicionado, "Adicionado"], ["−", r.removido, "Removido"]] as const).map(
					([sinal, texto, rotulo]) =>
						texto && (
							<div key={sinal} className="flex items-start gap-2 text-sm">
								<span className="numero w-3 shrink-0 pt-0.5 text-center font-bold" aria-label={rotulo}>
									{sinal}
								</span>
								<span className="flex min-w-0 flex-wrap items-center gap-1.5 break-words">
									<Texto {...t}>{texto}</Texto>
								</span>
							</div>
						)
				)}
				{r.mudancas.length > 0 && (
					<dl className="space-y-1 text-sm">
						{r.mudancas.map((m) => (
							<div key={m.campo} className="flex flex-wrap items-baseline gap-x-2">
								<dt className="text-xs text-muted-foreground">{m.campo}</dt>
								<dd className="flex min-w-0 flex-wrap items-baseline gap-x-2 break-words">
									{m.antes !== null && (
										<>
											<span className="text-muted-foreground line-through">
												<Texto {...t}>{m.antes}</Texto>
											</span>
											<span className="text-muted-foreground">→</span>
										</>
									)}
									<span className="font-medium">
										<Texto {...t}>{m.depois}</Texto>
									</span>
								</dd>
							</div>
						))}
					</dl>
				)}
				{r.mensagens.length > 0 && (
					<div className="space-y-1.5 border border-border bg-background p-3 text-sm">
						{r.mensagens.map((m, i) => (
							<div key={i} className="break-words">
								{r.chave === EM_MASSA && (
									<span className="mr-2">
										<Texto {...t}>{m.autor}</Texto>
									</span>
								)}
								{m.texto}
								{m.anexos > 0 && (
									<span className="text-xs text-muted-foreground">
										{m.texto && " "}
										{m.anexos === 1 ? "1 arquivo" : `${m.anexos} arquivos`}
									</span>
								)}
							</div>
						))}
					</div>
				)}
				{r.motivo && (
					<p className="break-words text-sm">
						<span className="text-xs text-muted-foreground">Motivo </span>
						{r.motivo}
					</p>
				)}
			</div>
		</li>
	);
}
