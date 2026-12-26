"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
	AlertTriangle,
	FolderPlus,
	FolderOpen,
	Hash,
	Layers,
	LayoutGrid,
	Loader2,
	Rows3,
	Wand2,
	type LucideIcon,
} from "lucide-react";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Etiqueta } from "@/components/marca/Rotulo";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import {
	CATEGORIAS_LABEL,
	type CategoriaLog,
	nomeDoEvento,
} from "./eventos";

export type CanalServidor = {
	id: string;
	nome: string;
	tipo: string;
	position?: number;
	categoria: { id: string; nome: string } | null;
};

type Modo = "unico" | "agrupado" | "detalhado";

type Layout = {
	nome: string;
	descricao: string;
	recomendado?: boolean;
	canais: Array<{ nome: string; topico: string; eventos: string[] }>;
};

const ICONE_MODO: Record<Modo, LucideIcon> = {
	unico: Rows3,
	agrupado: Layers,
	detalhado: LayoutGrid,
};

const ORDEM_MODOS: Modo[] = ["unico", "agrupado", "detalhado"];
const TODAS_CATEGORIAS = Object.keys(CATEGORIAS_LABEL) as CategoriaLog[];

export function AutoSetupDialog({
	open,
	onOpenChange,
	canais,
	hasUnsavedChanges,
	onDone,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	canais: CanalServidor[];
	hasUnsavedChanges: boolean;
	onDone: () => Promise<void> | void;
}) {
	const [layouts, setLayouts] = useState<Record<Modo, Layout> | null>(null);
	const [carregandoLayouts, setCarregandoLayouts] = useState(false);
	const [modo, setModo] = useState<Modo>("agrupado");
	const [categorias, setCategorias] = useState<CategoriaLog[]>(TODAS_CATEGORIAS);
	const [destino, setDestino] = useState<"nova" | "existente">("nova");
	const [nomeNovaCategoria, setNomeNovaCategoria] = useState("📋 Logs");
	const [categoriaId, setCategoriaId] = useState("");
	const [apagarCanais, setApagarCanais] = useState(false);
	const [confirmando, setConfirmando] = useState(false);
	const [executando, setExecutando] = useState(false);

	useEffect(() => {
		if (!open || layouts) return;
		setCarregandoLayouts(true);
		api
			.get("/api/logs/auto-setup/layouts")
			.then((data) => setLayouts(data.layouts))
			.catch(() => toast.error("Erro ao carregar os modelos de organização"))
			.finally(() => setCarregandoLayouts(false));
	}, [open, layouts]);

	useEffect(() => {
		setConfirmando(false);
	}, [modo, categorias, destino, categoriaId, apagarCanais]);

	const categoriasServidor = useMemo(
		() =>
			canais
				.filter((c) => c.tipo === "categoria")
				.sort((a, b) => (a.position ?? 0) - (b.position ?? 0)),
		[canais]
	);

	useEffect(() => {
		if (!open || categoriaId) return;
		const sugestao = categoriasServidor.find((c) => /log|registro/i.test(c.nome));
		if (sugestao) {
			setCategoriaId(sugestao.id);
			setDestino("existente");
		}
	}, [open, categoriasServidor, categoriaId]);

	const canaisParaApagar = useMemo(() => {
		if (destino !== "existente" || !apagarCanais || !categoriaId) return [];
		return canais.filter((c) => c.categoria?.id === categoriaId);
	}, [canais, destino, apagarCanais, categoriaId]);

	const canaisPlanejados = useMemo(() => {
		if (!layouts) return [];
		const permitidas = new Set<string>(categorias);
		return layouts[modo].canais
			.map((canal) => ({
				...canal,
				eventos: canal.eventos.filter((ev) => permitidas.has(ev.split(".")[0])),
			}))
			.filter((canal) => canal.eventos.length > 0);
	}, [layouts, modo, categorias]);

	const toggleCategoria = (cat: CategoriaLog) => {
		setCategorias((prev) =>
			prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
		);
	};

	const podeExecutar =
		categorias.length > 0 &&
		canaisPlanejados.length > 0 &&
		(destino === "nova" ? nomeNovaCategoria.trim().length > 0 : !!categoriaId);

	const executar = async () => {
		if (canaisParaApagar.length > 0 && !confirmando) {
			setConfirmando(true);
			return;
		}
		setExecutando(true);
		try {
			const res = await api.post("/api/logs/auto-setup", {
				modo,
				categorias,
				categoriaId: destino === "existente" ? categoriaId : null,
				nomeNovaCategoria: nomeNovaCategoria.trim(),
				apagarCanais: destino === "existente" && apagarCanais,
			});
			const partes = [`${res.criados.length} canais criados`];
			if (res.apagados) partes.push(`${res.apagados} apagados`);
			toast.success(`Logs configuradas em ${res.categoria.nome}`, {
				description: partes.join(" · "),
			});
			if (res.falhas?.length) {
				toast.warning("Alguns itens não deram certo", {
					description: res.falhas.join("\n"),
				});
			}
			await onDone();
			onOpenChange(false);
		} catch (error: any) {
			toast.error(error?.message || "Erro ao configurar logs automaticamente");
		} finally {
			setExecutando(false);
			setConfirmando(false);
		}
	};

	return (
		<Dialog open={open} onOpenChange={(v) => !executando && onOpenChange(v)}>
			<DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
				<DialogHeader>
					<DialogTitle className="flex items-center gap-2">
						<Wand2 className="h-5 w-5" />
						Setup automático de logs
					</DialogTitle>
					<DialogDescription>
						Cria os canais de log já organizados e ativa todos os eventos
						escolhidos. Você pode ajustar tudo depois.
					</DialogDescription>
				</DialogHeader>

				<div className="space-y-6">
					<section className="space-y-2">
						<h2 className="rotulo text-muted-foreground">
							Como organizar
						</h2>
						<div className="grid gap-2 sm:grid-cols-3">
							{ORDEM_MODOS.map((m) => {
								const Icon = ICONE_MODO[m];
								const layout = layouts?.[m];
								const ativo = modo === m;
								return (
									<button
										key={m}
										type="button"
										aria-pressed={ativo}
										onClick={() => setModo(m)}
										className={cn(
											"min-w-0 border p-4 text-left transition-colors",
											ativo
												? "border-primary bg-secondary"
												: "border-border bg-background hover:border-forte"
										)}
									>
										<div className="flex flex-wrap items-center gap-2">
											<Icon className={cn("h-4 w-4 shrink-0", !ativo && "text-muted-foreground")} />
											<span className="text-sm font-semibold">
												{layout?.nome ?? m}
											</span>
											{layout?.recomendado && (
												<Etiqueta className="ml-auto">Recomendado</Etiqueta>
											)}
										</div>
										<p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
											{layout?.descricao ?? "…"}
										</p>
									</button>
								);
							})}
						</div>
					</section>

					<section className="space-y-2">
						<h2 className="rotulo text-muted-foreground">
							O que registrar
						</h2>
						<div className="flex flex-wrap gap-2">
							{TODAS_CATEGORIAS.map((cat) => {
								const ativo = categorias.includes(cat);
								return (
									<button
										key={cat}
										type="button"
										aria-pressed={ativo} onClick={() => toggleCategoria(cat)}
										className={cn(
											"border px-3 py-1.5 text-xs font-medium transition-colors",
											ativo
												? "border-primary bg-primary text-primary-foreground"
												: "border-border text-muted-foreground hover:border-forte hover:text-foreground"
										)}
									>
										{CATEGORIAS_LABEL[cat]}
									</button>
								);
							})}
						</div>
					</section>

					<section className="space-y-2">
						<h2 className="rotulo text-muted-foreground">
							Onde criar
						</h2>
						<div className="grid gap-2 sm:grid-cols-2">
							<button
								type="button"
								aria-pressed={destino === "nova"} onClick={() => setDestino("nova")}
								className={cn(
									"flex items-center gap-3 border p-3 text-left transition-colors",
									destino === "nova"
										? "border-primary bg-secondary"
										: "border-border hover:border-forte"
								)}
							>
								<FolderPlus className="h-4 w-4 shrink-0" />
								<div>
									<p className="text-sm font-medium">Nova categoria</p>
									<p className="text-xs text-muted-foreground">
										Privada, só a staff com acesso vê
									</p>
								</div>
							</button>
							<button
								type="button"
								aria-pressed={destino === "existente"} onClick={() => setDestino("existente")}
								className={cn(
									"flex items-center gap-3 border p-3 text-left transition-colors",
									destino === "existente"
										? "border-primary bg-secondary"
										: "border-border hover:border-forte"
								)}
							>
								<FolderOpen className="h-4 w-4 shrink-0" />
								<div>
									<p className="text-sm font-medium">Categoria existente</p>
									<p className="text-xs text-muted-foreground">
										Mantém as permissões dela
									</p>
								</div>
							</button>
						</div>

						{destino === "nova" ? (
							<Input
								value={nomeNovaCategoria}
								onChange={(e) => setNomeNovaCategoria(e.target.value)}
								placeholder="Nome da categoria"
								maxLength={100}
							/>
						) : (
							<div className="space-y-3">
								<Select value={categoriaId} onValueChange={setCategoriaId}>
									<SelectTrigger>
										<SelectValue placeholder="Escolha a categoria" />
									</SelectTrigger>
									<SelectContent>
										{categoriasServidor.map((c) => (
											<SelectItem key={c.id} value={c.id}>
												{c.nome}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
								<div className="flex items-center justify-between gap-4 border border-border bg-background p-3">
									<div>
										<p className="text-sm font-medium">
											Apagar os canais dessa categoria antes
										</p>
										<p className="text-xs text-muted-foreground">
											Deixa a categoria limpa, só com os canais novos
										</p>
									</div>
									<Switch checked={apagarCanais} onCheckedChange={setApagarCanais} />
								</div>
								{canaisParaApagar.length > 0 && (
									<div className="border border-destructive bg-background p-3">
										<p className="flex items-center gap-2 text-sm font-medium text-destructive">
											<AlertTriangle className="h-4 w-4" />
											{canaisParaApagar.length} canais serão apagados para sempre
										</p>
										<div className="mt-2 flex flex-wrap gap-1.5">
											{canaisParaApagar.map((c) => (
												<span
													key={c.id}
													className="inline-flex items-center gap-1 border border-destructive px-2 py-0.5 font-mono text-xs text-destructive"
												>
													<Hash className="h-3 w-3" />
													{c.nome}
												</span>
											))}
										</div>
									</div>
								)}
							</div>
						)}
					</section>

					<section className="space-y-2">
						<h2 className="rotulo text-muted-foreground">
							Canais que serão criados ({canaisPlanejados.length})
						</h2>
						{carregandoLayouts ? (
							<div className="flex justify-center py-6">
								<Loader2 className="h-5 w-5 animate-spin" />
							</div>
						) : canaisPlanejados.length === 0 ? (
							<p className="border border-border p-4 text-sm text-muted-foreground">
								Escolha pelo menos um tipo de log.
							</p>
						) : (
							<div className="divide-y divide-border border border-border bg-background">
								{canaisPlanejados.map((canal) => (
									<div key={canal.nome} className="space-y-1.5 p-3">
										<div className="flex items-center gap-2">
											<Hash className="h-4 w-4 shrink-0 text-muted-foreground" />
											<span className="min-w-0 truncate font-mono text-sm">{canal.nome}</span>
										</div>
										<div className="flex flex-wrap gap-1 pl-6">
											{canal.eventos.map((ev) => (
												<span
													key={ev}
													className="border border-border px-1.5 py-0.5 text-[11px] text-muted-foreground"
												>
													{nomeDoEvento(ev)}
												</span>
											))}
										</div>
									</div>
								))}
							</div>
						)}
					</section>

					{hasUnsavedChanges && (
						<p className="flex items-center gap-2 border border-forte bg-background p-3 text-xs">
							<AlertTriangle className="h-4 w-4 shrink-0" />
							Você tem alterações não salvas na página; o setup vai substituí-las.
						</p>
					)}
				</div>

				<DialogFooter className="gap-2">
					<Button
						variant="outline"
						onClick={() => onOpenChange(false)}
						disabled={executando}
					>
						Cancelar
					</Button>
					<Button
						onClick={executar}
						disabled={!podeExecutar || executando}
						variant={confirmando ? "destructive" : "default"}
					>
						{executando ? (
							<Loader2 className="mr-2 h-4 w-4 animate-spin" />
						) : (
							<Wand2 className="mr-2 h-4 w-4" />
						)}
						{executando
							? "Configurando…"
							: confirmando
								? `Confirmar e apagar ${canaisParaApagar.length} canais`
								: "Configurar logs"}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
