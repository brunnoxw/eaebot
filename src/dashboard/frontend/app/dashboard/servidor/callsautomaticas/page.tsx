"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
	AudioLines,
	Check,
	Eye,
	FileUp,
	FolderOpen,
	Loader2,
	Pencil,
	Plus,
	RefreshCw,
	RotateCcw,
	Search,
	Tags,
	Trash2,
	Users,
	Volume2,
	X,
} from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Campo, EmptyState, FotoUsuario, GlassPanel, Section, SettingRow, StatTile, StatusPill, Carregando } from "@/components/dash-ui";
import { ChannelChip, ChannelPicker, type CanalOpcao } from "@/components/seletores";
import { UnsavedChangesAlert } from "@/components/UnsavedChangesAlert";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { CampoNumero } from "@/components/CampoNumero";

interface CategoriaCfg {
	categoriaID: string;
	ativo: boolean;
	minimo: number;
	vazias: number;
	maximo: number;
	limite: number;
}

interface Config {
	ativo: boolean;
	prefixo: string;
	sincronizar_permissoes: boolean;
	categorias: CategoriaCfg[];
	nomes: string[];
}

interface Categoria extends CanalOpcao {
	canais_voz: number;
}

interface Ocupante {
	id: string;
	nome: string;
	avatar: string | null;
}

interface CallInfo {
	id: string;
	nome: string;
	membros: number;
	limite: number;
	sincronizada: boolean;
	ocupantes: Ocupante[];
}

interface CallsCategoria {
	categoriaID: string;
	nome: string | null;
	existe: boolean;
	calls: CallInfo[];
	vazias: number;
	ocupadas: number;
	pessoas: number;
}

interface Estatisticas {
	categorias: number;
	calls: number;
	vazias: number;
	pessoas: number;
}

const NOVA_CATEGORIA: Omit<CategoriaCfg, "categoriaID"> = {
	ativo: true,
	minimo: 5,
	vazias: 3,
	maximo: 25,
	limite: 10,
};

const limparNome = (nome: string) =>
	nome
		.replace(/\s+/g, " ")
		.trim()
		.replace(/^[•·\-–—*|]+\s*/, "")
		.slice(0, 90);

const normalizar = (nome: string) =>
	nome
		.toLowerCase()
		.replace(/^[^0-9A-Za-zÀ-ÿ]+/, "")
		.replace(/\s+/g, " ")
		.trim();

const PREVIA_NOMES = 18;

function Numero({
	label,
	ajuda,
	valor,
	min,
	max,
	onChange,
	desabilitado,
}: {
	label: string;
	ajuda: string;
	valor: number;
	min: number;
	max: number;
	onChange: (v: number) => void;
	desabilitado?: boolean;
}) {
	return (
		<label className="min-w-0 space-y-1.5">
			<span className="block text-xs font-medium">{label}</span>
			<CampoNumero
				valor={valor}
				min={min}
				max={max}
				disabled={desabilitado}
				onChange={onChange}
				className="h-9"
			/>
			<span className="block text-xs leading-snug text-muted-foreground">{ajuda}</span>
		</label>
	);
}

function Ocupacao({ membros, limite }: { membros: number; limite: number }) {
	const pct = limite ? Math.min(100, (membros / limite) * 100) : membros ? 100 : 0;
	return (
		<div className="flex items-center gap-2">
			<div className="h-2 w-20 border border-forte">
				<div
					className={"h-full bg-primary"}
					style={{ width: `${pct}%` }}
				/>
			</div>
			<span className="w-12 numero text-xs text-muted-foreground">
				{membros}/{limite || "∞"}
			</span>
		</div>
	);
}

export default function CallsAutomaticasPage() {
	const { toast } = useToast();
	const { can } = useAuth();
	const podeConfigurar = can("calls_auto_configurar");
	const podeGerenciar = can("calls_auto_gerenciar");

	const [carregando, setCarregando] = useState(true);
	const [salvando, setSalvando] = useState(false);
	const [atualizando, setAtualizando] = useState(false);
	const [config, setConfig] = useState<Config | null>(null);
	const [original, setOriginal] = useState<Config | null>(null);
	const [categorias, setCategorias] = useState<Categoria[]>([]);
	const [calls, setCalls] = useState<CallsCategoria[]>([]);
	const [stats, setStats] = useState<Estatisticas | null>(null);
	const [nomesPadrao, setNomesPadrao] = useState<string[]>([]);

	const [novoNome, setNovoNome] = useState("");
	const [busca, setBusca] = useState("");
	const [mostrarTodos, setMostrarTodos] = useState(false);
	const [editando, setEditando] = useState<{ id: string; nome: string } | null>(null);
	const [acaoCall, setAcaoCall] = useState<string | null>(null);
	const [excluir, setExcluir] = useState<CallInfo | null>(null);
	const arquivoRef = useRef<HTMLInputElement>(null);

	const aplicar = (res: any, sobrescrever = true) => {
		if (sobrescrever) {
			setConfig(res.config);
			setOriginal(res.config);
		}
		setCategorias(res.categorias || []);
		setCalls(res.calls || []);
		setStats(res.estatisticas || null);
		setNomesPadrao(res.nomes_padrao || []);
	};

	const carregar = async (sobrescrever = true) => {
		const res = await api.get("/api/callsautomaticas/config");
		if (!res?.sucesso) throw new Error(res?.erro || "Falha ao carregar");
		aplicar(res, sobrescrever);
	};

	useEffect(() => {
		carregar()
			.catch((e: any) => toast({ title: "Erro ao carregar", description: e?.message, variant: "destructive" }))
			.finally(() => setCarregando(false));
	}, []);

	const categoriaPorId = useMemo(() => new Map(categorias.map((c) => [c.id, c])), [categorias]);
	const nomesEmUso = useMemo(
		() => new Set(calls.flatMap((c) => c.calls.map((call) => normalizar(call.nome)))),
		[calls]
	);

	if (carregando || !config || !original) {
		return (
			<Carregando />
		);
	}

	const alterado = JSON.stringify(config) !== JSON.stringify(original);
	const set = (parcial: Partial<Config>) => setConfig((c) => (c ? { ...c, ...parcial } : c));
	const setCategoria = (id: string, parcial: Partial<CategoriaCfg>) =>
		set({ categorias: config.categorias.map((c) => (c.categoriaID === id ? { ...c, ...parcial } : c)) });

	const salvar = async () => {
		try {
			setSalvando(true);
			const res = await api.put("/api/callsautomaticas/config", config);
			if (!res?.sucesso) throw new Error(res?.erro || "Falha ao salvar");
			aplicar(res);
			toast({ title: "Salvo!", description: "As categorias já estão se ajustando." });
			setTimeout(() => carregar(false).catch(() => {}), 4000);
		} catch (e: any) {
			toast({ title: "Erro ao salvar", description: e?.message, variant: "destructive" });
		} finally {
			setSalvando(false);
		}
	};

	const atualizarCalls = async () => {
		try {
			setAtualizando(true);
			await carregar(false);
		} catch (e: any) {
			toast({ title: "Erro ao atualizar", description: e?.message, variant: "destructive" });
		} finally {
			setAtualizando(false);
		}
	};

	const adicionarNomes = (lista: string[]) => {
		const existentes = new Set(config.nomes.map((n) => n.toLowerCase()));
		const novos: string[] = [];
		let ignorados = 0;
		for (const bruto of lista) {
			const nome = limparNome(bruto);
			if (!nome || existentes.has(nome.toLowerCase())) {
				if (bruto.trim()) ignorados++;
				continue;
			}
			existentes.add(nome.toLowerCase());
			novos.push(nome);
		}
		if (novos.length) set({ nomes: [...config.nomes, ...novos] });
		return { adicionados: novos.length, ignorados };
	};

	const adicionarNome = () => {
		const { adicionados } = adicionarNomes([novoNome]);
		if (!adicionados && novoNome.trim()) toast({ title: "Esse nome já está na lista" });
		setNovoNome("");
	};

	const importarTxt = async (arquivo: File | undefined) => {
		if (!arquivo) return;
		try {
			const texto = await arquivo.text();
			const { adicionados, ignorados } = adicionarNomes(texto.split(/\r?\n/));
			toast({
				title: `${adicionados} ${adicionados === 1 ? "nome importado" : "nomes importados"}`,
				description: ignorados ? `${ignorados} repetido(s) ignorado(s). Lembre de salvar.` : "Lembre de salvar.",
			});
		} catch (e: any) {
			toast({ title: "Não deu para ler o arquivo", description: e?.message, variant: "destructive" });
		} finally {
			if (arquivoRef.current) arquivoRef.current.value = "";
		}
	};

	const nomesFiltrados = busca.trim()
		? config.nomes.filter((n) => n.toLowerCase().includes(busca.trim().toLowerCase()))
		: config.nomes;
	const nomesVisiveis = busca.trim() || mostrarTodos ? nomesFiltrados : nomesFiltrados.slice(0, PREVIA_NOMES);
	const nomesUsados = config.nomes.filter((n) => nomesEmUso.has(normalizar(n))).length;

	const renomear = async () => {
		if (!editando) return;
		try {
			setAcaoCall(editando.id);
			const res = await api.put(`/api/callsautomaticas/calls/${editando.id}`, { nome: editando.nome });
			if (!res?.sucesso) throw new Error(res?.erro || "Falha ao renomear");
			toast({
				title: res.pendente ? "Renomeação na fila" : "Call renomeada",
				description: res.pendente
					? "O Discord só deixa renomear um canal 2 vezes a cada 10 minutos. O nome muda assim que liberar."
					: undefined,
			});
			setEditando(null);
			await carregar(false);
		} catch (e: any) {
			toast({ title: "Erro ao renomear", description: e?.message, variant: "destructive" });
		} finally {
			setAcaoCall(null);
		}
	};

	const confirmarExclusao = async () => {
		if (!excluir) return;
		const alvo = excluir;
		setExcluir(null);
		try {
			setAcaoCall(alvo.id);
			const res = await api.delete(`/api/callsautomaticas/calls/${alvo.id}`);
			if (!res?.sucesso) throw new Error(res?.erro || "Falha ao excluir");
			toast({ title: "Call excluída", description: "Se faltar call vazia, o bot cria outra em instantes." });
			await carregar(false);
			setTimeout(() => carregar(false).catch(() => {}), 4000);
		} catch (e: any) {
			toast({ title: "Erro ao excluir", description: e?.message, variant: "destructive" });
		} finally {
			setAcaoCall(null);
		}
	};

	const exemplo = `${config.prefixo}${config.nomes[0] || "meia noite"}`;

	return (
		<div className={cn("relative space-y-6 p-4 md:p-6", alterado && "pb-24")}>
			<PageHeader
				eyebrow="Canais e calls"
				title="Calls Automáticas"
				description="Cada categoria mantém um mínimo de calls e sempre deixa algumas vazias: o bot cria e apaga conforme o pessoal entra e sai."
				icon={AudioLines}
				actions={<StatusPill active={original.ativo} activeLabel="Sistema ativo" inactiveLabel="Sistema desligado" />}
			/>

			{podeConfigurar && (
				<UnsavedChangesAlert show={alterado} onSave={salvar} onDiscard={() => setConfig(original)} loading={salvando} />
			)}

			{!podeConfigurar && (
				<div className="flex items-center gap-2 border border-forte bg-card px-4 py-3 text-sm text-muted-foreground">
					<Eye className="h-4 w-4 shrink-0" />
					Você pode ver esta página{podeGerenciar ? " e renomear/excluir calls" : ""}, mas não mudar a configuração.
				</div>
			)}

			{stats && (
				<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
					<StatTile icon={FolderOpen} label="Categorias ativas" value={stats.categorias} />
					<StatTile icon={Volume2} label="Calls" value={stats.calls} />
					<StatTile icon={AudioLines} label="Vazias agora" value={stats.vazias} tone="amber" />
					<StatTile icon={Users} label="Pessoas em call" value={stats.pessoas} tone="muted" />
				</div>
			)}

			<div className="grid gap-6 lg:grid-cols-2">
				<Section label="Funcionamento">
					<GlassPanel title="Sistema" description="Como as calls novas são criadas." icon={AudioLines} bodyClassName="space-y-4">
						<SettingRow
							label="Ativar Calls Automáticas"
							description="Quando ativo, o bot cria e apaga calls nas categorias abaixo."
						>
							<Switch disabled={!podeConfigurar} checked={config.ativo} onCheckedChange={(v) => set({ ativo: v })} />
						</SettingRow>
						<SettingRow
							label="Sincronizar permissões"
							description="As calls seguem as permissões da categoria (inclusive quando você muda a categoria depois)."
						>
							<Switch
								disabled={!podeConfigurar}
								checked={config.sincronizar_permissoes}
								onCheckedChange={(v) => set({ sincronizar_permissoes: v })}
							/>
						</SettingRow>
						<Campo caixa label="Prefixo" ajuda="Vai antes de cada nome. Deixe vazio para não usar.">
							<Input
								className="w-24 text-center"
								maxLength={10}
								disabled={!podeConfigurar}
								value={config.prefixo}
								onChange={(e) => set({ prefixo: e.target.value })}
							/>
							<p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
								Prévia:
								<span className="inline-flex items-center min-w-0 gap-1.5 border border-border px-2 py-1 text-foreground">
									<Volume2 className="h-3.5 w-3.5 text-muted-foreground" />
									<span className="truncate">{exemplo}</span>
								</span>
							</p>
						</Campo>
					</GlassPanel>
				</Section>

				<Section label="Categorias">
					<GlassPanel
						title="Onde funciona"
						description="Todas as calls de voz da categoria entram na conta."
						icon={FolderOpen}
						bodyClassName="space-y-3"
					>
						{podeConfigurar && (
							<ChannelPicker
								canais={categorias}
								selecionados={config.categorias.map((c) => c.categoriaID)}
								placeholder="Adicionar categoria"
								onChange={(ids) => {
									const atuais = new Map(config.categorias.map((c) => [c.categoriaID, c]));
									set({
										categorias: ids.map((id) => atuais.get(id) || { categoriaID: id, ...NOVA_CATEGORIA }),
									});
								}}
							/>
						)}
						{config.categorias.length === 0 ? (
							<EmptyState
								icon={FolderOpen}
								title="Nenhuma categoria"
								description="Escolha uma categoria de calls para o bot começar a cuidar dela."
							/>
						) : (
							<div className="divide-y divide-border border border-border bg-background">
								{config.categorias.map((cat) => {
									const info = categoriaPorId.get(cat.categoriaID);
									const invalido = cat.maximo < Math.max(cat.minimo, cat.vazias);
									return (
										<div key={cat.categoriaID} className="space-y-4 p-4">
											<div className="flex items-center justify-between gap-3">
												<div className="flex min-w-0 items-center gap-2">
													<ChannelChip canal={info || { id: cat.categoriaID, nome: "Categoria apagada", tipo: 4 }} />
													{info && (
														<span className="shrink-0 font-mono text-[11px] text-muted-foreground">
															{info.canais_voz} {info.canais_voz === 1 ? "call" : "calls"}
														</span>
													)}
												</div>
												<div className="flex items-center gap-2">
													<Switch
														disabled={!podeConfigurar}
														checked={cat.ativo}
														onCheckedChange={(v) => setCategoria(cat.categoriaID, { ativo: v })}
													/>
													{podeConfigurar && (
														<Button
															size="icon"
															variant="ghost"
															className="h-8 w-8 text-muted-foreground hover:text-destructive"
															onClick={() =>
																set({ categorias: config.categorias.filter((c) => c.categoriaID !== cat.categoriaID) })
															}
															aria-label="Remover categoria"
														>
															<X className="h-4 w-4" />
														</Button>
													)}
												</div>
											</div>
											<div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2 2xl:grid-cols-4">
												<Numero
													label="Mínimo"
													ajuda="Nunca fica com menos calls."
													valor={cat.minimo}
													min={0}
													max={50}
													desabilitado={!podeConfigurar}
													onChange={(v) => setCategoria(cat.categoriaID, { minimo: v })}
												/>
												<Numero
													label="Sempre vazias"
													ajuda="Calls livres esperando gente."
													valor={cat.vazias}
													min={1}
													max={25}
													desabilitado={!podeConfigurar}
													onChange={(v) => setCategoria(cat.categoriaID, { vazias: v })}
												/>
												<Numero
													label="Máximo"
													ajuda="Teto de calls na categoria."
													valor={cat.maximo}
													min={1}
													max={50}
													desabilitado={!podeConfigurar}
													onChange={(v) => setCategoria(cat.categoriaID, { maximo: v })}
												/>
												<Numero
													label="Limite de usuários"
													ajuda="Das calls novas. 0 = sem limite."
													valor={cat.limite}
													min={0}
													max={99}
													desabilitado={!podeConfigurar}
													onChange={(v) => setCategoria(cat.categoriaID, { limite: v })}
												/>
											</div>
											<p className="text-xs text-muted-foreground">
												{invalido
													? `O máximo vai subir para ${Math.max(cat.minimo, cat.vazias)} ao salvar (não pode ser menor que o mínimo nem que as vazias).`
													: `Começa com ${Math.max(cat.minimo, cat.vazias)} calls; conforme enchem, abre novas até ${cat.maximo}, sempre com ${cat.vazias} ${cat.vazias === 1 ? "vazia" : "vazias"}.`}
											</p>
										</div>
									);
								})}
							</div>
						)}
					</GlassPanel>
				</Section>
			</div>

			<Section label="Nomes">
				<GlassPanel
					title="Lista de nomes"
					description={`${config.nomes.length} ${config.nomes.length === 1 ? "nome" : "nomes"} · ${nomesUsados} em uso agora. Cada call nova recebe um nome livre.`}
					icon={Tags}
					bodyClassName="space-y-3"
				>
					{podeConfigurar && (
						<div className="flex flex-wrap items-center gap-2">
							<input
								ref={arquivoRef}
								type="file"
								accept=".txt,text/plain"
								className="hidden"
								onChange={(e) => importarTxt(e.target.files?.[0])}
							/>
							<Button
								variant="outline"
								size="sm"
								title="Um nome por linha. Linhas vazias e repetidos são ignorados; o prefixo é colocado sozinho."
								onClick={() => arquivoRef.current?.click()}
							>
								<FileUp className="mr-2 h-4 w-4" />
								Importar .txt
							</Button>
							<Button
								variant="ghost"
								size="sm"
								onClick={() => {
									set({ nomes: [...nomesPadrao] });
									toast({ title: "Lista padrão restaurada", description: "Lembre de salvar." });
								}}
							>
								<RotateCcw className="mr-2 h-4 w-4" />
								Lista padrão
							</Button>
						</div>
					)}
					<div className="flex flex-col gap-2 sm:flex-row">
						{podeConfigurar && (
							<form
								className="flex min-w-0 flex-1 gap-2"
								onSubmit={(e) => {
									e.preventDefault();
									adicionarNome();
								}}
							>
								<div className="relative min-w-0 flex-1">
									{config.prefixo.trim() && (
										<span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
											{config.prefixo.trim()}
										</span>
									)}
									<Input
										className={cn(config.prefixo.trim() && "pl-8")}
										placeholder="novo nome, ex.: midnight"
										value={novoNome}
										maxLength={90}
										onChange={(e) => setNovoNome(e.target.value)}
									/>
								</div>
								<Button type="submit" variant="outline" disabled={!novoNome.trim()}>
									<Plus className="mr-1.5 h-4 w-4" />
									Adicionar
								</Button>
							</form>
						)}
						<div className="relative sm:w-56">
							<Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
							<Input className="pl-9" placeholder="Buscar" value={busca} onChange={(e) => setBusca(e.target.value)} />
						</div>
					</div>

					{config.nomes.length === 0 ? (
						<EmptyState
							icon={Tags}
							title="Lista vazia"
							description="Adicione nomes, importe um .txt (um nome por linha) ou restaure a lista padrão."
						/>
					) : nomesFiltrados.length === 0 ? (
						<p className="py-6 text-center text-sm text-muted-foreground">Nenhum nome com “{busca}”.</p>
					) : (
						<div className="border border-border bg-background">
							<div
								className={cn(
									"grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6",
									mostrarTodos && "max-h-72 overflow-y-auto"
								)}
							>
								{nomesVisiveis.map((nome) => {
									const emUso = nomesEmUso.has(normalizar(nome));
									return (
										<div
											key={nome}
											className="group flex min-w-0 items-center justify-between gap-1 px-3 py-1.5 text-[13px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
											title={emUso ? "Em uso numa call agora" : nome}
										>
											<span className="flex min-w-0 items-center gap-1.5">
												<span
													className={cn("h-1.5 w-1.5 shrink-0", emUso ? "bg-primary" : "border border-forte")}
												/>
												<span className={cn("truncate", emUso && "font-semibold text-foreground")}>{nome}</span>
											</span>
											{podeConfigurar && (
												<button
													type="button"
													onClick={() => set({ nomes: config.nomes.filter((n) => n !== nome) })}
													className="shrink-0 p-0.5 transition-opacity hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:hover)]:opacity-0"
													aria-label={`Remover ${nome}`}
												>
													<X className="h-3 w-3" />
												</button>
											)}
										</div>
									);
								})}
							</div>
							{!busca.trim() && nomesFiltrados.length > PREVIA_NOMES && (
								<button
									type="button"
									onClick={() => setMostrarTodos((v) => !v)}
									className="w-full border-t border-border py-2.5 text-xs font-semibold transition-colors hover:bg-accent"
								>
									{mostrarTodos ? "Mostrar menos" : `Ver todos os ${nomesFiltrados.length} nomes`}
								</button>
							)}
						</div>
					)}
				</GlassPanel>
			</Section>

			<Section label="Agora">
				<div className="flex items-center justify-end">
					<Button variant="outline" size="sm" onClick={atualizarCalls} disabled={atualizando}>
						<RefreshCw className={cn("mr-2 h-4 w-4", atualizando && "animate-spin")} />
						Atualizar
					</Button>
				</div>
				{calls.length === 0 ? (
					<GlassPanel>
						<EmptyState
							icon={Volume2}
							title="Nenhuma categoria configurada"
							description="Depois de salvar uma categoria, as calls dela aparecem aqui."
						/>
					</GlassPanel>
				) : (
					<div className="grid gap-6 xl:grid-cols-2">
						{calls.map((grupo) => (
							<GlassPanel
								key={grupo.categoriaID}
								title={grupo.nome || "Categoria apagada"}
								description={`${grupo.calls.length} calls · ${grupo.ocupadas} em uso · ${grupo.vazias} vazias · ${grupo.pessoas} ${grupo.pessoas === 1 ? "pessoa" : "pessoas"}`}
								icon={FolderOpen}
								bodyClassName={grupo.calls.length ? "p-0" : undefined}
							>
								{grupo.calls.length === 0 ? (
									<EmptyState
										icon={Volume2}
										title="Sem calls"
										description={config.ativo ? "O bot cria as calls em instantes." : "Ative o sistema para o bot criar as calls."}
									/>
								) : (
									<div className="divide-y divide-border">
										{grupo.calls.map((call) => {
											const emEdicao = editando?.id === call.id;
											const ocupado = acaoCall === call.id;
											return (
												<div key={call.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
													<div className="flex min-w-0 flex-1 items-center gap-3">
														<span
														className={cn(
															"flex h-8 w-8 shrink-0 items-center justify-center border",
															call.membros ? "border-forte text-foreground" : "border-border text-muted-foreground"
														)}
														>
															<Volume2 className="h-4 w-4" />
														</span>
														{emEdicao ? (
															<form
																className="flex min-w-0 flex-1 items-center gap-1.5"
																onSubmit={(e) => {
																	e.preventDefault();
																	renomear();
																}}
															>
																<Input
																	autoFocus
																	className="h-8"
																	maxLength={100}
																	value={editando.nome}
																	onChange={(e) => setEditando({ id: call.id, nome: e.target.value })}
																	onKeyDown={(e) => e.key === "Escape" && setEditando(null)}
																/>
																<Button type="submit" size="icon" className="h-8 w-8 shrink-0" disabled={ocupado}>
																	{ocupado ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
																</Button>
																<Button
																	type="button"
																	size="icon"
																	variant="ghost"
																	className="h-8 w-8 shrink-0"
																	onClick={() => setEditando(null)}
																>
																	<X className="h-4 w-4" />
																</Button>
															</form>
														) : (
															<div className="min-w-0">
																<p className="truncate text-sm font-medium">{call.nome}</p>
																{call.ocupantes.length > 0 ? (
																	<div className="mt-1 flex items-center gap-1.5">
																		<div className="flex gap-0.5">
																			{call.ocupantes.slice(0, 6).map((o) => (
																				<span key={o.id} title={o.nome}>
																					<FotoUsuario src={o.avatar} className="h-5 w-5" />
																				</span>
																			))}
																		</div>
																		{call.ocupantes.length > 6 && (
																			<span className="font-mono text-[11px] text-muted-foreground">+{call.ocupantes.length - 6}</span>
																		)}
																	</div>
																) : (
																	<p className="text-xs text-muted-foreground">vazia</p>
																)}
															</div>
														)}
													</div>
													{!emEdicao && (
														<div className="flex flex-wrap items-center gap-2">
															{!call.sincronizada && config.sincronizar_permissoes && (
																<span className="border border-forte px-2 py-0.5 font-mono text-[11px]">
																	sincronizando
																</span>
															)}
															<Ocupacao membros={call.membros} limite={call.limite} />
															{podeGerenciar && (
																<>
																	<Button
																		size="icon"
																		variant="ghost"
																		className="h-8 w-8"
																		disabled={ocupado}
																		onClick={() => setEditando({ id: call.id, nome: call.nome })}
																		aria-label="Renomear"
																	>
																		<Pencil className="h-4 w-4" />
																	</Button>
																	<Button
																		size="icon"
																		variant="ghost"
																		className="h-8 w-8 text-muted-foreground hover:text-destructive"
																		disabled={ocupado}
																		onClick={() => setExcluir(call)}
																		aria-label="Excluir"
																	>
																		{ocupado ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
																	</Button>
																</>
															)}
														</div>
													)}
												</div>
											);
										})}
									</div>
								)}
							</GlassPanel>
						))}
					</div>
				)}
			</Section>

			<AlertDialog open={!!excluir} onOpenChange={(aberto) => !aberto && setExcluir(null)}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Excluir “{excluir?.nome}”?</AlertDialogTitle>
						<AlertDialogDescription>
							{excluir?.membros
								? `${excluir.membros} ${excluir.membros === 1 ? "pessoa está" : "pessoas estão"} nessa call e ${excluir.membros === 1 ? "vai ser desconectada" : "vão ser desconectadas"}. `
								: ""}
							Se a categoria ficar abaixo do mínimo ou sem calls vazias suficientes, o bot cria outra com um nome novo.
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>Cancelar</AlertDialogCancel>
						<AlertDialogAction
							onClick={confirmarExclusao}
							className="border-destructive bg-destructive text-destructive-foreground hover:bg-destructive/90"
						>
							Excluir call
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}
