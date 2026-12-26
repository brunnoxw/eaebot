"use client";
import { useEffect, useState, type ReactNode } from "react";
import { Activity, Edit, Flame, Loader2, Phone, Settings, Shield, Timer, Trash2, TrendingUp, Trophy, UserPlus, Users, type LucideIcon } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { UnsavedChangesAlert } from "@/components/UnsavedChangesAlert";
import { Abas, Campo, Carregando, EmptyState, FotoUsuario, GlassPanel, Section, StatTile } from "@/components/dash-ui";
import { CampoNumero } from "@/components/CampoNumero";
import { SeletorCor } from "@/components/SeletorCor";
import { confirmar } from "@/components/Confirmar";
import { ChannelPicker, RoleChip } from "@/components/seletores";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

interface FamiliaConfig {
	categoriaCall: string | null;
	limiteCall: number;
	corCargo: string;
	canalLogs: string | null;
}
interface FamiliaStats {
	totalFamilias: number;
	familiasComCall: number;
	familiasComCargo: number;
	callsAtivas: number;
	totalMembros: number;
	totalSubDonos: number;
}
interface SubDono {
	id: string;
	username: string;
	avatar: string;
}
interface FamiliaRanking {
	id: string;
	ownerID: string;
	nomeDono: string;
	avatarDono: string | null;
	nomeFamilia: string;
	membrosAtual: number;
	membrosNaCall: number;
	recordCall?: number;
	tempoTotalCall?: number;
	recordTempo?: number;
	nomeCargo: string | null;
	corCargo: string;
	temCall: boolean;
	callAtiva?: boolean;
	subDonos: number;
	subDonosData?: SubDono[];
}
interface Categoria {
	id: string;
	nome: string;
}
interface Canal {
	id: string;
	nome: string;
	tipo: string;
}
interface FamiliaData {
	stats: FamiliaStats;
	rankings: {
		porMembros: FamiliaRanking[];
		porCallAtiva: FamiliaRanking[];
		porRecord: FamiliaRanking[];
		porTempoTotal: FamiliaRanking[];
	};
	servidor: {
		categorias: Categoria[];
		canais: Canal[];
	};
}

interface FamiliaGerenciar {
	id: string;
	ownerID: string;
	nomeDono: string;
	avatarDono: string | null;
	nomeFamilia: string;
	nomeCargo: string | null;
	nomeCall: string | null;
	corCargo: string;
	subDonosData: SubDono[];
	criadoEm: string;
}
type AbaFamilia = "config" | "ranking-membros" | "ranking-call-ativa" | "ranking-record" | "ranking-tempo" | "gerenciar";
type Coluna = { titulo: string; celula: (familia: FamiliaRanking) => ReactNode };

const RECURSOS_RANKING: { icone: LucideIcon; titulo: string; texto: string }[] = [
	{ icone: Timer, titulo: "Atualiza sozinho", texto: "A mensagem é editada a cada 30 segundos." },
	{ icone: TrendingUp, titulo: "Ordem ao vivo", texto: "As famílias com mais gente em call ficam no topo." },
	{ icone: Flame, titulo: "Recorde em destaque", texto: "Mostra a família com o maior recorde da história." },
];

const formatarTempo = (segundos: number): string => {
	if (segundos === 0) return "0s";
	const dias = Math.floor(segundos / 86400);
	const horas = Math.floor((segundos % 86400) / 3600);
	const minutos = Math.floor((segundos % 3600) / 60);
	const segs = segundos % 60;
	const partes = [];
	if (dias > 0) partes.push(`${dias}d`);
	if (horas > 0) partes.push(`${horas}h`);
	if (minutos > 0) partes.push(`${minutos}m`);
	if (segs > 0) partes.push(`${segs}s`);
	return partes.join(" ");
};

function SubDonos({ lista, maximo = 3 }: { lista?: SubDono[]; maximo?: number }) {
	if (!lista?.length) return <span className="text-xs text-muted-foreground">Nenhum</span>;
	const resto = lista.slice(maximo);
	return (
		<TooltipProvider>
			<div className="flex gap-1">
				{lista.slice(0, maximo).map((subDono) => (
					<Tooltip key={subDono.id}>
						<TooltipTrigger asChild>
							<button type="button" aria-label={subDono.username}>
								<Avatar className="h-7 w-7">
									<AvatarImage src={subDono.avatar} alt="" />
									<AvatarFallback className="text-xs font-semibold">{subDono.username.charAt(0).toUpperCase()}</AvatarFallback>
								</Avatar>
							</button>
						</TooltipTrigger>
						<TooltipContent side="top">{subDono.username}</TooltipContent>
					</Tooltip>
				))}
				{resto.length > 0 && (
					<Tooltip>
						<TooltipTrigger asChild>
							<button type="button" aria-label={`Mais ${resto.length} sub-donos`} className="flex h-7 min-w-7 items-center justify-center border border-border bg-secondary px-1 font-mono text-xs font-semibold">
								+{resto.length}
							</button>
						</TooltipTrigger>
						<TooltipContent side="top" className="max-w-48">
							<p className="font-semibold">Outros sub-donos</p>
							{resto.map((subDono) => (
								<p key={subDono.id} className="truncate">
									{subDono.username}
								</p>
							))}
						</TooltipContent>
					</Tooltip>
				)}
			</div>
		</TooltipProvider>
	);
}

function EstadoCall({ familia }: { familia: FamiliaRanking }) {
	if (!familia.temCall) return <span className="text-xs text-muted-foreground">Sem call</span>;
	return <Badge variant={familia.callAtiva ? "default" : "secondary"}>{familia.callAtiva ? `${familia.membrosNaCall} online` : "Inativa"}</Badge>;
}

const numero = (valor: ReactNode, destaque = false) => <span className={destaque ? "numero" : "font-mono tabular-nums text-muted-foreground"}>{valor}</span>;
const COL_SUBDONOS: Coluna = { titulo: "Sub-donos", celula: (f) => <SubDonos lista={f.subDonosData} /> };
const COL_CALL: Coluna = { titulo: "Call", celula: (f) => <EstadoCall familia={f} /> };
const COL_CARGO: Coluna = {
	titulo: "Cargo",
	celula: (f) => (f.nomeCargo ? <RoleChip cargo={{ id: f.id, nome: f.nomeCargo, cor: f.corCargo }} /> : <span className="text-xs text-muted-foreground">Sem cargo</span>),
};

function TabelaRanking({ titulo, descricao, icone, vazio, lista, colunas }: { titulo: string; descricao: string; icone: LucideIcon; vazio: string; lista: FamiliaRanking[]; colunas: Coluna[] }) {
	return (
		<GlassPanel title={titulo} description={descricao} icon={icone} bodyClassName={lista.length ? "p-0" : undefined}>
			{lista.length === 0 ? (
				<EmptyState icon={icone} title={vazio} />
			) : (
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead className="w-14">#</TableHead>
							<TableHead>Família</TableHead>
							{colunas.map((c) => (
								<TableHead key={c.titulo} className="whitespace-nowrap">
									{c.titulo}
								</TableHead>
							))}
						</TableRow>
					</TableHeader>
					<TableBody>
						{lista.map((familia, i) => (
							<TableRow key={familia.id}>
								<TableCell className={cn("font-mono text-xs", i < 3 ? "font-bold" : "text-muted-foreground")}>{i + 1}</TableCell>
								<TableCell>
									<div className="flex min-w-[180px] items-center gap-3">
										<FotoUsuario src={familia.avatarDono} />
										<div className="min-w-0">
											<p className="font-medium">{familia.nomeFamilia}</p>
											<p className="text-xs text-muted-foreground">por {familia.nomeDono}</p>
										</div>
									</div>
								</TableCell>
								{colunas.map((c) => (
									<TableCell key={c.titulo} className="whitespace-nowrap">
										{c.celula(familia)}
									</TableCell>
								))}
							</TableRow>
						))}
					</TableBody>
				</Table>
			)}
		</GlassPanel>
	);
}

function LinhaInfo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
	return (
		<div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 text-sm">
			<span className="text-muted-foreground">{rotulo}</span>
			<div className="min-w-0 break-words">{children}</div>
		</div>
	);
}

export default function FamiliaPage() {
	const { toast } = useToast();
	const [config, setConfig] = useState<FamiliaConfig>({
		categoriaCall: null,
		limiteCall: 10,
		corCargo: "#5865f2",
		canalLogs: null,
	});
	const [originalConfig, setOriginalConfig] = useState<FamiliaConfig>({
		categoriaCall: null,
		limiteCall: 10,
		corCargo: "#5865f2",
		canalLogs: null,
	});
	const [stats, setStats] = useState<FamiliaStats>({
		totalFamilias: 0,
		familiasComCall: 0,
		familiasComCargo: 0,
		callsAtivas: 0,
		totalMembros: 0,
		totalSubDonos: 0,
	});
	const [rankings, setRankings] = useState<{
		porMembros: FamiliaRanking[];
		porCallAtiva: FamiliaRanking[];
		porRecord: FamiliaRanking[];
		porTempoTotal: FamiliaRanking[];
	}>({
		porMembros: [],
		porCallAtiva: [],
		porRecord: [],
		porTempoTotal: [],
	});
	const [categorias, setCategorias] = useState<Categoria[]>([]);
	const [canais, setCanais] = useState<Canal[]>([]);
	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState(false);
	const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
	const [abaAtiva, setAbaAtiva] = useState<AbaFamilia>("config");
	const [canalSelecionado, setCanalSelecionado] = useState<string | null>(null);
	const [enviandoRank, setEnviandoRank] = useState(false);

	const [familiasGerenciar, setFamiliasGerenciar] = useState<
		FamiliaGerenciar[]
	>([]);
	const [loadingGerenciar, setLoadingGerenciar] = useState(false);
	const [excluindoFamilia, setExcluindoFamilia] = useState<string | null>(null);
	const [removendoSubDono, setRemovendoSubDono] = useState<{
		familiaId: string;
		subDonoId: string;
	} | null>(null);

	const [modalEditarAberto, setModalEditarAberto] = useState(false);
	const [familiaEditando, setFamiliaEditando] =
		useState<FamiliaGerenciar | null>(null);

	useEffect(() => {
		fetchData();
	}, []);
	const fetchData = async () => {
		try {
			setLoading(true);

			try {
				const configResponse = await api.get("/api/familia/config");
				if (configResponse.success) {
					setConfig(configResponse.data.config);
					setOriginalConfig(configResponse.data.config);
				} else {
					console.error("Erro na resposta de config:", configResponse);
				}
			} catch (error) {
				console.error("Erro ao fazer request de config:", error);
			}

			try {
				const dataResponse = await api.get("/api/familia/dados");
				if (dataResponse.success) {
					const data: FamiliaData = dataResponse.data;
					setStats(data.stats);
					setRankings(data.rankings);
					setCategorias(data.servidor.categorias);
					setCanais(data.servidor.canais);
				} else {
					console.error("Erro na resposta de dados:", dataResponse);
				}
			} catch (error) {
				console.error("Erro ao fazer request de dados:", error);
				toast({
					title: "Erro",
					description: "Erro ao carregar dados das famílias",
					variant: "destructive",
				});
			}
		} catch (error) {
			console.error("Erro geral ao carregar dados:", error);
		} finally {
			setLoading(false);
		}
	};
	useEffect(() => {
		const hasChanges =
			JSON.stringify(config) !== JSON.stringify(originalConfig);
		setHasUnsavedChanges(hasChanges);
	}, [config, originalConfig]);
	const handleSave = async () => {
		setSaving(true);
		try {
			const response = await api.post("/api/familia/config", config);
			if (response.success) {
				setOriginalConfig(config);
				toast({
					title: "Sucesso",
					description: response.message,
				});
				fetchData();
			} else {
				toast({
					title: "Erro",
					description: response.error || "Erro ao salvar configurações",
					variant: "destructive",
				});
			}
		} catch (error) {
			toast({
				title: "Erro",
				description: "Erro de conexão ao salvar",
				variant: "destructive",
			});
		} finally {
			setSaving(false);
		}
	};
	const handleReset = () => {
		setConfig(originalConfig);
	};
	const handleEnviarRank = async () => {
		if (!canalSelecionado) {
			toast({
				title: "Erro",
				description: "Selecione um canal primeiro",
				variant: "destructive",
			});
			return;
		}
		setEnviandoRank(true);
		try {
			const response = await api.post("/api/familia/enviar-rank", {
				canalId: canalSelecionado,
			});

			if (response.success) {
				toast({
					title: "Sucesso",
					description: response.message,
				});
				setCanalSelecionado(null);
			} else {
				toast({
					title: "Erro",
					description: response.error || "Erro ao enviar ranking",
					variant: "destructive",
				});
			}
		} catch (error) {
			toast({
				title: "Erro",
				description: "Erro de conexão ao enviar ranking",
				variant: "destructive",
			});
		} finally {
			setEnviandoRank(false);
		}
	};
	const fetchFamiliasGerenciar = async () => {
		try {
			setLoadingGerenciar(true);
			const response = await api.get("/api/familia/gerenciar");

			if (response.success && response.data) {
				const familias = response.data.familias || [];

				if (familias.length === 0) {
					setFamiliasGerenciar([]);
					return;
				}

				const familiasFormatadas = familias.map((f: any) => {
					return {
						id: f.id,
						ownerID: f.dono?.id || "unknown",
						nomeDono: f.dono?.displayName || f.dono?.username || "Desconhecido",
						avatarDono: f.dono?.avatar || null,
						nomeFamilia: f.nomeFamilia || "Sem nome",
						nomeCargo: f.cargo?.nome || null,
						nomeCall: f.call?.nome || null,
						corCargo: f.cargo?.cor || "#5865f2",
						subDonosData: f.subDonos || [],
						criadoEm: f.createdAt || new Date().toISOString(),
					};
				});

				setFamiliasGerenciar(familiasFormatadas);
			} else {
				console.error("Resposta sem sucesso ou sem dados:", response);
				toast({
					title: "Erro",
					description: response.error || "Erro ao carregar famílias",
					variant: "destructive",
				});
			}
		} catch (error) {
			console.error("Erro ao carregar famílias:", error);
			toast({
				title: "Erro",
				description: "Erro ao carregar famílias para gerenciamento",
				variant: "destructive",
			});
		} finally {
			setLoadingGerenciar(false);
		}
	};

	const handleAbrirModalEdicao = (familia: FamiliaGerenciar) => {
		setFamiliaEditando(familia);
		setModalEditarAberto(true);
	};

	const handleFecharModalEdicao = () => {
		setModalEditarAberto(false);
		setFamiliaEditando(null);
	};

	const handleRemoverSubDonoNoModal = async (
		subDonoId: string,
		subDonoNome: string
	) => {
		if (!familiaEditando) return;

		const confirmacao = await confirmar({
			titulo: `Remover ${subDonoNome} como sub-dono?`,
			descricao: "Não dá para desfazer.",
			acao: "Remover",
			perigo: true,
		});

		if (!confirmacao) return;

		setRemovendoSubDono({ familiaId: familiaEditando.id, subDonoId });
		try {
			const response = await api.delete(
				`/api/familia/${familiaEditando.id}/subdono/${subDonoId}`
			);
			if (response.success) {
				toast({
					title: "Sucesso",
					description: `${subDonoNome} removido como sub-dono`,
				});

				setFamiliaEditando({
					...familiaEditando,
					subDonosData: familiaEditando.subDonosData.filter(
						(s) => s.id !== subDonoId
					),
				});

				fetchFamiliasGerenciar();
				fetchData();
			} else {
				toast({
					title: "Erro",
					description: response.error || "Erro ao remover sub-dono",
					variant: "destructive",
				});
			}
		} catch (error) {
			toast({
				title: "Erro",
				description: "Erro de conexão ao remover sub-dono",
				variant: "destructive",
			});
		} finally {
			setRemovendoSubDono(null);
		}
	};

	const handleExcluirFamiliaNoModal = async () => {
		if (!familiaEditando) return;

		const confirmacao = await confirmar({
			titulo: `Excluir a família "${familiaEditando.nomeFamilia}"?`,
			descricao: "A família, o cargo associado e o canal de call serão removidos. Não dá para desfazer.",
			acao: "Excluir",
			perigo: true,
		});

		if (!confirmacao) return;

		setExcluindoFamilia(familiaEditando.id);
		try {
			const response = await api.delete(`/api/familia/${familiaEditando.id}`);
			if (response.success) {
				toast({
					title: "Sucesso",
					description: `Família "${familiaEditando.nomeFamilia}" excluída com sucesso`,
				});
				handleFecharModalEdicao();
				fetchFamiliasGerenciar();
				fetchData();
			} else {
				toast({
					title: "Erro",
					description: response.error || "Erro ao excluir família",
					variant: "destructive",
				});
			}
		} catch (error) {
			toast({
				title: "Erro",
				description: "Erro de conexão ao excluir família",
				variant: "destructive",
			});
		} finally {
			setExcluindoFamilia(null);
		}
	};

	useEffect(() => {
		if (abaAtiva === "gerenciar") {
			fetchFamiliasGerenciar();
		}
	}, [abaAtiva]);
	if (loading) {
		return (
			<div className="space-y-6 p-4 md:p-6">
				<PageHeader
					eyebrow="Comunidade"
					title="Sistema de Famílias"
					description="Gerencie famílias, configure calls e acompanhe rankings."
					icon={Users}
				/>
				<Carregando />
			</div>
		);
	}
	return (
		<div className={cn("space-y-6 p-4 md:p-6", hasUnsavedChanges && "pb-24")}>
			<PageHeader
				eyebrow="Comunidade"
				title="Sistema de Famílias"
				description="Gerencie famílias, configure calls e acompanhe rankings."
				icon={Users}
			/>
			<UnsavedChangesAlert show={hasUnsavedChanges} onSave={handleSave} onDiscard={handleReset} loading={saving} />
			<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
				<StatTile icon={Users} label="Total de famílias" value={stats.totalFamilias} />
				<StatTile icon={Activity} label="Calls ativas" value={stats.callsAtivas} />
				<StatTile icon={UserPlus} label="Membros totais" value={stats.totalMembros} />
				<StatTile icon={Shield} label="Sub-donos" value={stats.totalSubDonos} tone="muted" />
			</div>

			<Section label="Ranking no Discord">
				<GlassPanel title="Enviar ranking" description="Publica o ranking de famílias em um canal." icon={Trophy} bodyClassName="space-y-5">
					<Campo label="Canal de destino">
						<ChannelPicker
							canais={canais.map((canal) => ({
								id: canal.id,
								nome: canal.nome,
								tipo: canal.tipo === "voz" ? 2 : canal.tipo === "categoria" ? 4 : 0,
							}))}
							multiplo={false}
							selecionados={canalSelecionado ? [canalSelecionado] : []}
							onChange={(ids) => setCanalSelecionado(ids[0] || null)}
							placeholder="Selecione um canal..."
						/>
					</Campo>
					<div className="flex flex-wrap items-center gap-3">
						<Button onClick={handleEnviarRank} disabled={!canalSelecionado || enviandoRank}>
							{enviandoRank ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trophy className="mr-2 h-4 w-4" />}
							{enviandoRank ? "Enviando..." : "Enviar ranking"}
						</Button>
						{canalSelecionado && (
							<Button variant="outline" onClick={() => setCanalSelecionado(null)} disabled={enviandoRank}>
								Limpar
							</Button>
						)}
					</div>
					<div className="grid gap-px border border-border bg-border sm:grid-cols-3">
						{RECURSOS_RANKING.map(({ icone: Icone, titulo, texto }) => (
							<div key={titulo} className="space-y-1.5 bg-background p-4">
								<Icone className="h-4 w-4 text-muted-foreground" />
								<p className="text-sm font-medium">{titulo}</p>
								<p className="text-xs leading-relaxed text-muted-foreground">{texto}</p>
							</div>
						))}
					</div>
				</GlassPanel>
			</Section>

			<Abas
				valor={abaAtiva}
				onChange={setAbaAtiva}
				abas={[
					{ id: "config", label: "Configuração", icone: Settings },
					{ id: "ranking-membros", label: "Por membros", icone: Users },
					{ id: "ranking-call-ativa", label: "Call ativa", icone: Activity },
					{ id: "ranking-record", label: "Recorde", icone: Trophy },
					{ id: "ranking-tempo", label: "Tempo total", icone: Timer },
					{ id: "gerenciar", label: "Gerenciar", icone: Shield },
				]}
			/>

			{abaAtiva === "config" && (
				<GlassPanel title="Configurações do sistema" description="Valem para todas as famílias." icon={Settings} bodyClassName="space-y-6">
					<Campo label="Categoria das calls de família" ajuda="Onde os canais de voz das famílias são criados.">
						<ChannelPicker
							canais={categorias.map((categoria) => ({ id: categoria.id, nome: categoria.nome, tipo: 4 }))}
							multiplo={false}
							selecionados={config.categoriaCall ? [config.categoriaCall] : []}
							onChange={(ids) => setConfig((prev) => ({ ...prev, categoriaCall: ids[0] || null }))}
							placeholder="Selecione uma categoria..."
						/>
					</Campo>
					<div className="grid gap-6 sm:grid-cols-2">
						<Campo label="Limite padrão de pessoas" ajuda="Quantas pessoas cabem na call de cada família (1 a 99).">
							<CampoNumero id="limite" rotulo="Limite padrão de pessoas" className="max-w-[10rem]" min={1} max={99} valor={config.limiteCall} onChange={(limiteCall) => setConfig((prev) => ({ ...prev, limiteCall }))} />
						</Campo>
						<Campo label="Cor padrão dos cargos" ajuda="Usada nos cargos de famílias novas.">
							<SeletorCor rotulo="Cor padrão dos cargos" value={config.corCargo} onChange={(corCargo) => setConfig((prev) => ({ ...prev, corCargo }))} />
						</Campo>
					</div>
					<Campo label="Canal de avisos" ajuda="Quando o dono sai do servidor, a família passa para o primeiro sub-dono. O aviso chega aqui.">
						<ChannelPicker
							canais={canais.map((canal) => ({ id: canal.id, nome: canal.nome, tipo: 0 }))}
							multiplo={false}
							selecionados={config.canalLogs ? [config.canalLogs] : []}
							onChange={(ids) => setConfig((prev) => ({ ...prev, canalLogs: ids[0] || null }))}
							placeholder="Sem avisos"
						/>
					</Campo>
					<Button variant="outline" onClick={handleReset} disabled={!hasUnsavedChanges || saving}>
						Restaurar
					</Button>
				</GlassPanel>
			)}

			{abaAtiva === "ranking-membros" && (
				<TabelaRanking
					titulo="Total de membros"
					descricao="Famílias com mais pessoas no cargo."
					icone={Users}
					vazio="Nenhuma família encontrada"
					lista={rankings.porMembros}
					colunas={[{ titulo: "Membros", celula: (f) => numero(f.membrosAtual, true) }, COL_SUBDONOS, COL_CALL, COL_CARGO]}
				/>
			)}
			{abaAtiva === "ranking-call-ativa" && (
				<TabelaRanking
					titulo="Em call agora"
					descricao="Famílias com mais pessoas conectadas neste momento."
					icone={Phone}
					vazio="Nenhuma família em call agora"
					lista={rankings.porCallAtiva}
					colunas={[{ titulo: "Em call", celula: (f) => numero(`${f.membrosNaCall} online`, true) }, { titulo: "Membros", celula: (f) => numero(f.membrosAtual) }, COL_SUBDONOS, COL_CARGO]}
				/>
			)}
			{abaAtiva === "ranking-record" && (
				<TabelaRanking
					titulo="Recorde de call"
					descricao="O maior número de pessoas que cada família já juntou em call."
					icone={Trophy}
					vazio="Nenhum recorde registrado ainda"
					lista={rankings.porRecord}
					colunas={[{ titulo: "Recorde", celula: (f) => numero(f.recordCall, true) }, { titulo: "Membros", celula: (f) => numero(f.membrosAtual) }, COL_SUBDONOS, COL_CALL, COL_CARGO]}
				/>
			)}
			{abaAtiva === "ranking-tempo" && (
				<TabelaRanking
					titulo="Tempo total em call"
					descricao="Todo o tempo que cada família já passou em call."
					icone={Timer}
					vazio="Nenhum tempo registrado ainda"
					lista={rankings.porTempoTotal}
					colunas={[
						{ titulo: "Tempo total", celula: (f) => numero(formatarTempo(f.tempoTotalCall || 0), true) },
						{ titulo: "Recorde de tempo", celula: (f) => numero(formatarTempo(f.recordTempo || 0)) },
						{ titulo: "Membros", celula: (f) => numero(f.membrosAtual) },
						COL_SUBDONOS,
						COL_CARGO,
					]}
				/>
			)}

			{abaAtiva === "gerenciar" && (
				<GlassPanel title="Gerenciar famílias" description="Todas as famílias cadastradas no servidor." icon={Shield} bodyClassName={!loadingGerenciar && familiasGerenciar.length ? "p-0" : undefined}>
					{loadingGerenciar ? (
						<Carregando className="min-h-[200px]" />
					) : familiasGerenciar.length === 0 ? (
						<EmptyState icon={Shield} title="Nenhuma família cadastrada" />
					) : (
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Dono</TableHead>
									<TableHead>Família</TableHead>
									<TableHead className="whitespace-nowrap">Sub-donos</TableHead>
									<TableHead>Cargo</TableHead>
									<TableHead>Call</TableHead>
									<TableHead className="whitespace-nowrap">Criada em</TableHead>
									<TableHead>
										<span className="sr-only">Ações</span>
									</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{familiasGerenciar.map((familia) => (
									<TableRow key={familia.id}>
										<TableCell>
											<div className="flex min-w-[140px] items-center gap-3">
												<FotoUsuario src={familia.avatarDono} />
												<span className="font-medium">{familia.nomeDono}</span>
											</div>
										</TableCell>
										<TableCell className="font-medium">{familia.nomeFamilia}</TableCell>
										<TableCell>
											<SubDonos lista={familia.subDonosData} />
										</TableCell>
										<TableCell className="whitespace-nowrap">
											{familia.nomeCargo ? <RoleChip cargo={{ id: familia.id, nome: familia.nomeCargo, cor: familia.corCargo }} /> : <span className="text-xs text-muted-foreground">Sem cargo</span>}
										</TableCell>
										<TableCell className="whitespace-nowrap">
											{familia.nomeCall ? (
												<span className="inline-flex items-center gap-1.5">
													<Phone className="h-3.5 w-3.5 text-muted-foreground" />
													{familia.nomeCall}
												</span>
											) : (
												<span className="text-xs text-muted-foreground">Sem call</span>
											)}
										</TableCell>
										<TableCell className="font-mono text-xs text-muted-foreground">{new Date(familia.criadoEm).toLocaleDateString("pt-BR")}</TableCell>
										<TableCell className="text-right">
											<Button variant="outline" size="sm" onClick={() => handleAbrirModalEdicao(familia)}>
												<Edit className="mr-1.5 h-4 w-4" />
												Editar
											</Button>
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					)}
				</GlassPanel>
			)}

			<Dialog open={modalEditarAberto} onOpenChange={setModalEditarAberto}>
				<DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
					<DialogHeader>
						<DialogTitle>Editar família</DialogTitle>
						<DialogDescription>Dono, sub-donos, cargo e call de {familiaEditando?.nomeFamilia}.</DialogDescription>
					</DialogHeader>

					{familiaEditando && (
						<div className="min-w-0 space-y-6">
							<Section label="Dono">
								<div className="flex items-center gap-3 border border-border p-4">
									<FotoUsuario src={familiaEditando.avatarDono} className="h-10 w-10" />
									<div className="min-w-0">
										<p className="truncate font-medium">{familiaEditando.nomeDono}</p>
										<p className="break-all font-mono text-xs text-muted-foreground">{familiaEditando.ownerID}</p>
									</div>
								</div>
							</Section>

							<Campo label="Nome da família" ajuda="Somente leitura. O nome não pode ser alterado pelo painel.">
								<Input value={familiaEditando.nomeFamilia} disabled aria-label="Nome da família" />
							</Campo>

							<Section label={`Sub-donos (${familiaEditando.subDonosData.length})`}>
								{familiaEditando.subDonosData.length === 0 ? (
									<EmptyState icon={Shield} title="Nenhum sub-dono" className="p-6" />
								) : (
									<div className="divide-y divide-border border border-border">
										{familiaEditando.subDonosData.map((subDono) => {
											const removendo = removendoSubDono?.familiaId === familiaEditando.id && removendoSubDono?.subDonoId === subDono.id;
											return (
												<div key={subDono.id} className="flex items-center gap-3 p-3">
													<FotoUsuario src={subDono.avatar} />
													<div className="min-w-0 flex-1">
														<p className="truncate text-sm font-medium">{subDono.username}</p>
														<p className="truncate font-mono text-xs text-muted-foreground">{subDono.id}</p>
													</div>
													<Button variant="destructive" size="sm" onClick={() => handleRemoverSubDonoNoModal(subDono.id, subDono.username)} disabled={removendo}>
														{removendo ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Trash2 className="mr-1.5 h-4 w-4" />}
														Remover
													</Button>
												</div>
											);
										})}
									</div>
								)}
								<p className="text-xs text-muted-foreground">Para adicionar um sub-dono, use o comando no Discord.</p>
							</Section>

							<Section label="Cargo e call">
								<div className="divide-y divide-border border border-border">
									<LinhaInfo rotulo="Cargo">
										{familiaEditando.nomeCargo ? <RoleChip cargo={{ id: familiaEditando.id, nome: familiaEditando.nomeCargo, cor: familiaEditando.corCargo }} /> : "Sem cargo"}
									</LinhaInfo>
									{familiaEditando.nomeCargo && (
										<LinhaInfo rotulo="Cor">
											<span className="flex items-center gap-2 font-mono text-xs">
												<span className="h-5 w-5 border border-forte" style={{ backgroundColor: familiaEditando.corCargo }} />
												{familiaEditando.corCargo}
											</span>
										</LinhaInfo>
									)}
									<LinhaInfo rotulo="Call">{familiaEditando.nomeCall || "Sem call"}</LinhaInfo>
								</div>
								<p className="text-xs text-muted-foreground">O bot cuida do cargo e da call sozinho.</p>
							</Section>

							<Section label="Informações">
								<div className="divide-y divide-border border border-border">
									<LinhaInfo rotulo="Criada em">
										{new Date(familiaEditando.criadoEm).toLocaleDateString("pt-BR", {
											day: "2-digit",
											month: "long",
											year: "numeric",
											hour: "2-digit",
											minute: "2-digit",
										})}
									</LinhaInfo>
									<LinhaInfo rotulo="ID da família">
										<span className="break-all font-mono text-xs">{familiaEditando.id}</span>
									</LinhaInfo>
								</div>
							</Section>
						</div>
					)}

					<DialogFooter className="gap-2 sm:justify-between">
						<Button variant="destructive" onClick={handleExcluirFamiliaNoModal} disabled={excluindoFamilia === familiaEditando?.id}>
							{excluindoFamilia === familiaEditando?.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
							Excluir família
						</Button>
						<Button variant="outline" onClick={handleFecharModalEdicao}>
							Fechar
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);
}
