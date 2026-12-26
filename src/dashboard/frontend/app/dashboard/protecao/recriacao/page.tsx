"use client";

import { useEffect, useMemo, useState } from "react";
import {
	AlertTriangle,
	Archive,
	Clock,
	Crown,
	Database,
	Download,
	Eye,
	EyeOff,
	FolderTree,
	Hash,
	History,
	Loader2,
	Plus,
	Recycle,
	RefreshCw,
	ShieldAlert,
	ShieldCheck,
	Trash2,
	Users,
	XCircle,
	type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, GlassPanel, Section, SettingRow, StatTile, StatusPill, Campo, Carregando, FotoUsuario } from "@/components/dash-ui";
import {
	ChannelChip,
	ChannelPicker,
	RoleChip,
	RolePicker,
	type CanalOpcao,
	type CargoOpcao,
} from "@/components/seletores";
import { UserChip, UserPicker, type UsuarioOpcao } from "@/components/UserPicker";
import { Etiqueta } from "@/components/marca/Rotulo";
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
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { CampoNumero } from "@/components/CampoNumero";
import { dataHora, rotaBackup, salvarJson, tamanhoLegivel, type BackupMeta, type Faltando } from "./tipos";

interface Config {
	ativo: boolean;
	recriar: { cargos: boolean; canais: boolean; categorias: boolean };
	devolver_membros: boolean;
	restaurar_permissoes: boolean;
	atraso_segundos: number;
	whitelist: { usuarios: EntradaWhitelist[]; cargos: EntradaWhitelist[] };
	ignorados: { canais: string[]; categorias: string[] };
	backup: { ativo: boolean; intervalo_horas: number; maximo: number; incluir_membros: boolean };
}

type AcaoRecriacao = "cargos" | "canais" | "categorias";

interface EntradaWhitelist {
	id: string;
	acoes: AcaoRecriacao[];
}

type Pessoa = UsuarioOpcao;

interface ItemHistorico {
	id: string;
	quando: string;
	tipo: "cargo" | "canal" | "categoria" | "backup";
	acao: "recriado" | "falha" | "backup" | "nao_recriado";
	nome: string;
	executorId: string | null;
	origem: string;
	detalhes: string;
}

interface Resposta {
	config: Config;
	categorias: CanalOpcao[];
	canais: CanalOpcao[];
	pessoas: Pessoa[];
	cargos: CargoOpcao[];
	isentos_fixos: (UsuarioOpcao & { motivo: string })[];
	historico: ItemHistorico[];
	backups: BackupMeta[];
	faltando: Faltando | null;
	estatisticas: { recriados: number; falhas: number; nao_recriados: number; backups_feitos: number; taxa: number | null };
	ultimo_backup: string | null;
	proximo_backup: string | null;
	antinuke: { ativo: boolean; pune_cargos: boolean; pune_canais: boolean };
	estado: {
		snapshot: { pronto: boolean; cargos: number; canais: number; categorias: number; overwrites: number };
		fazendo_backup: boolean;
		restauracao: { total: number; feitos: number; falhas: number } | null;
	};
}

const ATRASOS = [
	{ label: "Imediato", valor: 0 },
	{ label: "3s", valor: 3 },
	{ label: "5s", valor: 5 },
	{ label: "10s", valor: 10 },
	{ label: "30s", valor: 30 },
	{ label: "1 min", valor: 60 },
];

const INTERVALOS = [
	{ label: "1h", valor: 1 },
	{ label: "3h", valor: 3 },
	{ label: "6h", valor: 6 },
	{ label: "12h", valor: 12 },
	{ label: "24h", valor: 24 },
	{ label: "48h", valor: 48 },
	{ label: "7 dias", valor: 168 },
];

const ACOES_WL: { acao: AcaoRecriacao; label: string }[] = [
	{ acao: "cargos", label: "Cargos" },
	{ acao: "canais", label: "Canais" },
	{ acao: "categorias", label: "Categorias" },
];
const TODAS_ACOES_WL = ACOES_WL.map((a) => a.acao);

function quando(data: string | null) {
	if (!data) return "nunca";
	const diff = Date.now() - new Date(data).getTime();
	const futuro = diff < 0;
	const min = Math.floor(Math.abs(diff) / 60000);
	const texto =
		min < 1 ? "agora" : min < 60 ? `${min} min` : min < 1440 ? `${Math.floor(min / 60)}h` : `${Math.floor(min / 1440)}d`;
	if (texto === "agora") return texto;
	return futuro ? `em ${texto}` : `há ${texto}`;
}

function Presets<T extends number>({
	opcoes,
	valor,
	onChange,
	desabilitado,
}: {
	opcoes: { label: string; valor: T }[];
	valor: T;
	onChange: (v: T) => void;
	desabilitado?: boolean;
}) {
	return (
		<div className="flex flex-wrap gap-1.5">
			{opcoes.map((o) => (
				<Button
					key={o.valor}
					type="button"
					size="sm"
					disabled={desabilitado}
					variant={valor === o.valor ? "default" : "outline"}
					onClick={() => onChange(o.valor)}
				>
					{o.label}
				</Button>
			))}
		</div>
	);
}

function SeletorAcoesWl({
	acoes,
	onChange,
	desabilitado,
}: {
	acoes: AcaoRecriacao[];
	onChange: (acoes: AcaoRecriacao[]) => void;
	desabilitado?: boolean;
}) {
	return (
		<div className="flex flex-wrap items-center gap-1">
			<span className="rotulo mr-1 text-muted-foreground">
				Pode apagar
			</span>
			{ACOES_WL.map(({ acao, label }) => {
				const ativo = acoes.includes(acao);
				return (
					<button
						key={acao}
						type="button"
						aria-pressed={ativo}
						disabled={desabilitado}
						onClick={() => onChange(ativo ? acoes.filter((a) => a !== acao) : [...acoes, acao])}
						className={cn(
							"border px-2.5 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60",
							ativo
								? "border-primary bg-primary text-primary-foreground"
								: "border-border text-muted-foreground hover:border-forte hover:text-foreground"
						)}
					>
						{label}
					</button>
				);
			})}
		</div>
	);
}

function IconeHistorico({ item }: { item: ItemHistorico }) {
	const mapa: Record<string, { icone: LucideIcon; classe: string }> = {
		recriado: { icone: Recycle, classe: "border-forte text-foreground" },
		falha: { icone: XCircle, classe: "border-destructive text-destructive" },
		backup: { icone: Archive, classe: "border-border text-muted-foreground" },
		nao_recriado: { icone: EyeOff, classe: "border-border text-muted-foreground" },
	};
	const { icone: Icone, classe } = mapa[item.acao] || mapa.backup;
	return (
		<span className={cn("flex h-8 w-8 shrink-0 items-center justify-center border", classe)}>
			<Icone className="h-4 w-4" />
		</span>
	);
}

const TITULO_ACAO: Record<string, string> = {
	recriado: "recriado",
	falha: "falhou ao recriar",
	nao_recriado: "apagado e não recriado",
	backup: "",
};
const NOME_TIPO: Record<string, string> = { cargo: "Cargo", canal: "Canal", categoria: "Categoria", backup: "" };
const NOME_ORIGEM: Record<string, string> = { antinuke: "exclusão sem permissão", painel: "pelo painel", automatico: "agendado" };

export default function RecriacaoPage() {
	const { toast } = useToast();
	const { can } = useAuth();
	const podeConfigurar = can("protecao_recriacao");
	const podeGerenciar = can("recriacao_gerenciar");

	const [carregando, setCarregando] = useState(true);
	const [salvando, setSalvando] = useState(false);
	const [atualizando, setAtualizando] = useState(false);
	const [fazendoBackup, setFazendoBackup] = useState(false);
	const [dados, setDados] = useState<Resposta | null>(null);
	const [config, setConfig] = useState<Config | null>(null);
	const [original, setOriginal] = useState<Config | null>(null);

	const [usuariosWl, setUsuariosWl] = useState<UsuarioOpcao[]>([]);
	const [confirmar, setConfirmar] = useState<{ tipo: "restaurar" } | { tipo: "apagar"; backup: BackupMeta } | null>(
		null
	);

	const aplicar = (res: Resposta, sobrescrever = true) => {
		setDados(res);
		if (sobrescrever) {
			setConfig(res.config);
			setOriginal(res.config);
			setUsuariosWl(res.pessoas || []);
		}
	};

	const carregar = async (sobrescrever = true) => {
		const res = await api.get("/api/recriacao/config");
		if (!res?.sucesso) throw new Error(res?.erro || "Falha ao carregar");
		aplicar(res, sobrescrever);
		return res as Resposta;
	};

	useEffect(() => {
		carregar()
			.catch((e: any) => toast({ title: "Erro ao carregar", description: e?.message, variant: "destructive" }))
			.finally(() => setCarregando(false));
	}, []);

	const restaurando = !!dados?.estado.restauracao;
	useEffect(() => {
		if (!restaurando) return;
		const t = setInterval(() => carregar(false).catch(() => {}), 3000);
		return () => clearInterval(t);
	}, [restaurando]);

	const pessoaPorId = useMemo(() => new Map((dados?.pessoas || []).map((p) => [p.id, p])), [dados]);
	const categoriaPorId = useMemo(() => new Map((dados?.categorias || []).map((c) => [c.id, c])), [dados]);
	const canalPorId = useMemo(() => new Map((dados?.canais || []).map((c) => [c.id, c])), [dados]);

	if (carregando || !config || !original || !dados) {
		return (
			<Carregando />
		);
	}

	const alterado = JSON.stringify(config) !== JSON.stringify(original);
	const set = (parcial: Partial<Config>) => setConfig((c) => (c ? { ...c, ...parcial } : c));
	const setBackup = (parcial: Partial<Config["backup"]>) => set({ backup: { ...config.backup, ...parcial } });
	const setIgnorados = (parcial: Partial<Config["ignorados"]>) => set({ ignorados: { ...config.ignorados, ...parcial } });
	const setWhitelist = (parcial: Partial<Config["whitelist"]>) => set({ whitelist: { ...config.whitelist, ...parcial } });
	const cargoPorId = new Map(dados.cargos.map((c) => [c.id, c]));
	const infoUsuario = (id: string): UsuarioOpcao =>
		usuariosWl.find((u) => u.id === id) ||
		pessoaPorId.get(id) || { id, nome: id, avatar: null, bot: false, noServidor: false };

	const salvar = async () => {
		try {
			setSalvando(true);
			const res = await api.put("/api/recriacao/config", config);
			if (!res?.sucesso) throw new Error(res?.erro || "Falha ao salvar");
			aplicar(res);
			toast({ title: "Salvo!", description: "A Recriação já está usando a nova configuração." });
		} catch (e: any) {
			toast({ title: "Erro ao salvar", description: e?.message, variant: "destructive" });
		} finally {
			setSalvando(false);
		}
	};

	const atualizar = async () => {
		try {
			setAtualizando(true);
			await carregar(false);
		} catch (e: any) {
			toast({ title: "Erro ao atualizar", description: e?.message, variant: "destructive" });
		} finally {
			setAtualizando(false);
		}
	};

	const backupAgora = async () => {
		try {
			setFazendoBackup(true);
			const res = await api.post("/api/recriacao/backups", {});
			if (!res?.sucesso) throw new Error(res?.erro || "Falha no backup");
			toast({ title: "Backup feito", description: `${res.backup.totais.cargos} cargos e ${res.backup.totais.canais} canais salvos.` });
			await carregar(false);
		} catch (e: any) {
			toast({ title: "Erro no backup", description: e?.message, variant: "destructive" });
		} finally {
			setFazendoBackup(false);
		}
	};

	const baixarBackup = async (b: BackupMeta) => {
		try {
			const res = await api.get(`/api/recriacao/backups/${b.id}`);
			if (!res?.sucesso) throw new Error(res?.erro || "Falha ao baixar");
			salvarJson(res.backup);
		} catch (e: any) {
			toast({ title: "Erro ao baixar", description: e?.message, variant: "destructive" });
		}
	};

	const executarConfirmacao = async () => {
		if (!confirmar) return;
		const acao = confirmar;
		setConfirmar(null);
		try {
			if (acao.tipo === "apagar") {
				const res = await api.delete(`/api/recriacao/backups/${acao.backup.id}`);
				if (!res?.sucesso) throw new Error(res?.erro || "Falha ao apagar");
				toast({ title: "Backup apagado" });
			} else {
				const backupId = dados.faltando?.backup.id;
				const res = await api.post("/api/recriacao/restaurar", { backupId, ids: null });
				if (!res?.sucesso) throw new Error(res?.erro || "Falha ao restaurar");
				toast({ title: "Restauração iniciada", description: `${res.total} ${res.total === 1 ? "item" : "itens"} na fila.` });
			}
			await carregar(false);
		} catch (e: any) {
			toast({ title: "Erro", description: e?.message, variant: "destructive" });
		}
	};

	const { estatisticas: est, estado, antinuke } = dados;
	const totalFaltando = (dados.faltando?.cargos.length || 0) + (dados.faltando?.canais.length || 0);

	return (
		<div className={cn("relative space-y-6 p-4 md:p-6", alterado && "pb-24")}>
			<PageHeader
				eyebrow="Proteção"
				title="Sistema de Recriação"
				description="Recria cargos, canais e categorias apagados sem permissão e guarda backups da estrutura do servidor."
				icon={Recycle}
				actions={<StatusPill active={original.ativo} activeLabel="Recriação ativa" inactiveLabel="Recriação desligada" />}
			/>

			{podeConfigurar && (
				<UnsavedChangesAlert show={alterado} onSave={salvar} onDiscard={() => setConfig(original)} loading={salvando} />
			)}

			{!podeConfigurar && (
				<div className="flex items-center gap-2 border border-forte bg-card px-4 py-3 text-sm text-muted-foreground">
					<Eye className="h-4 w-4 shrink-0" />
					Você pode ver esta página{podeGerenciar ? " e usar os backups" : ""}, mas não mudar a configuração.
				</div>
			)}

			{estado.restauracao && (
				<div className="space-y-3 border border-forte bg-card p-4">
					<p className="flex items-center gap-2 text-sm font-medium">
						<Loader2 className="h-4 w-4 animate-spin" />
						<span>
							Restaurando do backup: <span className="numero">{estado.restauracao.feitos}</span> de <span className="numero">{estado.restauracao.total}</span>
						</span>
						{estado.restauracao.falhas > 0 && (
							<span className="text-destructive">({estado.restauracao.falhas} falharam)</span>
						)}
					</p>
					<div className="h-2 border border-forte">
						<div
							className="h-full bg-primary transition-[width]"
							style={{ width: `${(estado.restauracao.feitos / Math.max(1, estado.restauracao.total)) * 100}%` }}
						/>
					</div>
				</div>
			)}

			<Link
				href="/dashboard/protecao/antinuke"
				className="flex flex-wrap items-center gap-3 border border-border bg-card p-4 text-sm transition-colors hover:border-forte"
			>
				<span
					className={cn(
						"flex h-9 w-9 shrink-0 items-center justify-center border",
						antinuke.ativo ? "border-forte text-foreground" : "border-border text-muted-foreground"
					)}
				>
					<ShieldAlert className="h-4 w-4" />
				</span>
				<span className="min-w-0 flex-1 basis-60 leading-relaxed text-muted-foreground">
					<b className="font-semibold text-foreground">Punição fica com o Anti-Nuke:</b> ele usa a whitelist dele para decidir quem é punido
					por apagar. Ele está{" "}
					{antinuke.ativo ? (
						<span className="font-semibold text-foreground">ativo</span>
					) : (
						<span className="font-semibold text-foreground">desligado: o bot recria, mas ninguém é punido</span>
					)}
					. A whitelist desta página só decide o que volta.
				</span>
				<span className="shrink-0 text-xs font-semibold underline underline-offset-4">Abrir Anti-Nuke</span>
			</Link>

			<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
				<StatTile icon={Recycle} label="Itens recriados" value={est.recriados} />
				<StatTile
					icon={XCircle}
					label={est.taxa === null ? "Falhas" : `Falhas · ${est.taxa}% de sucesso`}
					value={est.falhas}
					tone={est.falhas ? "destructive" : "muted"}
				/>
				<StatTile icon={Database} label="Backups salvos" value={dados.backups.length} />
				<StatTile icon={Clock} label="Último backup" value={quando(dados.ultimo_backup)} tone="muted" />
			</div>

			{totalFaltando > 0 && dados.faltando && (
				<div className="flex flex-wrap items-center gap-3 border border-forte bg-card p-4">
					<AlertTriangle className="h-5 w-5 shrink-0" />
					<p className="min-w-0 flex-1 basis-60 text-sm">
						<b className="numero">{totalFaltando}</b> {totalFaltando === 1 ? "item do último backup não existe" : "itens do último backup não existem"} mais no servidor (
						{dados.faltando.cargos.length} cargos, {dados.faltando.canais.length} canais/categorias).
					</p>
					<Button asChild variant="outline" size="sm">
						<Link href={`${rotaBackup(dados.faltando.backup.id)}?aba=faltando`}>Ver no backup</Link>
					</Button>
					{podeGerenciar && (
						<Button size="sm" disabled={restaurando} onClick={() => setConfirmar({ tipo: "restaurar" })}>
							<Recycle className="mr-2 h-4 w-4" />
							Recriar tudo
						</Button>
					)}
				</div>
			)}

			<div className="grid gap-6 lg:grid-cols-2">
				<Section label="Recriação">
					<GlassPanel
						title="Recriação automática"
						description="O que acontece quando alguém fora da whitelist apaga algo."
						icon={Recycle}
						bodyClassName="space-y-3"
					>
						<SettingRow label="Ativar recriação" description="Recria na hora o que for apagado sem permissão.">
							<Switch disabled={!podeConfigurar} checked={config.ativo} onCheckedChange={(v) => set({ ativo: v })} />
						</SettingRow>
						<div className="divide-y divide-border border border-border">
							<SettingRow className="border-0" label="Cargos" description="Com nome, cor, permissões e posição.">
								<Switch
									disabled={!podeConfigurar}
									checked={config.recriar.cargos}
									onCheckedChange={(v) => set({ recriar: { ...config.recriar, cargos: v } })}
								/>
							</SettingRow>
							<SettingRow className="border-0" label="Canais" description="Com nome, tipo, tópico, limite, slowmode e posição.">
								<Switch
									disabled={!podeConfigurar}
									checked={config.recriar.canais}
									onCheckedChange={(v) => set({ recriar: { ...config.recriar, canais: v } })}
								/>
							</SettingRow>
							<SettingRow className="border-0" label="Categorias" description="E os canais que eram dela voltam para dentro.">
								<Switch
									disabled={!podeConfigurar}
									checked={config.recriar.categorias}
									onCheckedChange={(v) => set({ recriar: { ...config.recriar, categorias: v } })}
								/>
							</SettingRow>
							<SettingRow className="border-0" label="Devolver o cargo aos membros" description="Todo mundo que tinha o cargo recebe ele de volta.">
								<Switch
									disabled={!podeConfigurar}
									checked={config.devolver_membros}
									onCheckedChange={(v) => set({ devolver_membros: v })}
								/>
							</SettingRow>
							<SettingRow
								className="border-0"
								label="Restaurar permissões"
								description="Canais voltam com as mesmas permissões, e o cargo recriado volta para as permissões dos canais."
							>
								<Switch
									disabled={!podeConfigurar}
									checked={config.restaurar_permissoes}
									onCheckedChange={(v) => set({ restaurar_permissoes: v })}
								/>
							</SettingRow>
						</div>
						<Campo
							caixa
							label="Esperar antes de recriar"
							ajuda="Num ataque, dá tempo da punição do Anti-Nuke parar o autor antes de o bot recriar tudo."
						>
							<Presets
								opcoes={ATRASOS}
								valor={config.atraso_segundos}
								desabilitado={!podeConfigurar}
								onChange={(v) => set({ atraso_segundos: v })}
							/>
						</Campo>
					</GlassPanel>
				</Section>

				<div className="space-y-6">
					<Section label="Backups">
						<GlassPanel
							title="Backup automático"
							description="Uma cópia da estrutura do servidor no banco, para ver e restaurar."
							icon={Archive}
							bodyClassName="space-y-3"
							action={
								podeGerenciar && (
									<Button size="sm" onClick={backupAgora} disabled={fazendoBackup || estado.fazendo_backup}>
										{fazendoBackup ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
										Fazer backup agora
									</Button>
								)
							}
						>
							<SettingRow label="Ativar backup automático" description="Salva cargos, canais, categorias e permissões.">
								<Switch
									disabled={!podeConfigurar}
									checked={config.backup.ativo}
									onCheckedChange={(v) => setBackup({ ativo: v })}
								/>
							</SettingRow>
							<Campo caixa label="Intervalo">
								<Presets
									opcoes={INTERVALOS}
									valor={config.backup.intervalo_horas}
									desabilitado={!podeConfigurar}
									onChange={(v) => setBackup({ intervalo_horas: v })}
								/>
							</Campo>
							<SettingRow label="Backups guardados" description="Os mais antigos são apagados ao passar do limite.">
								<CampoNumero
									valor={config.backup.maximo}
									min={1}
									max={50}
									disabled={!podeConfigurar}
									className="w-20"
									onChange={(v) => setBackup({ maximo: v })}
								/>
							</SettingRow>
							<SettingRow
								label="Guardar quem tem cada cargo"
								description="Permite devolver os cargos ao restaurar do backup."
							>
								<Switch
									disabled={!podeConfigurar}
									checked={config.backup.incluir_membros}
									onCheckedChange={(v) => setBackup({ incluir_membros: v })}
								/>
							</SettingRow>
							<p className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs text-muted-foreground">
								<span>Último: {dados.ultimo_backup ? `${dataHora(dados.ultimo_backup)} (${quando(dados.ultimo_backup)})` : "nunca"}</span>
								<span>
									Próximo:{" "}
									{!original.backup.ativo
										? "desligado"
										: dados.proximo_backup
											? quando(dados.proximo_backup)
											: "em alguns minutos"}
								</span>
							</p>
						</GlassPanel>
					</Section>

					<Section label="Agora">
						<GlassPanel bodyClassName="p-0">
							<div className="grid grid-cols-2 gap-px bg-border sm:grid-cols-4">
								{[
									{ label: "Cargos", valor: estado.snapshot.cargos, icone: Crown },
									{ label: "Categorias", valor: estado.snapshot.categorias, icone: FolderTree },
									{ label: "Canais", valor: estado.snapshot.canais, icone: Hash },
									{ label: "Permissões", valor: estado.snapshot.overwrites, icone: ShieldCheck },
								].map((i) => (
									<div key={i.label} className="min-w-0 bg-card p-4">
										<i.icone className="h-4 w-4 text-muted-foreground" />
										<p className="numero mt-3 text-2xl leading-none">{i.valor}</p>
										<p className="mt-2 truncate text-xs text-muted-foreground">{i.label}</p>
									</div>
								))}
							</div>
							<p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">
								Monitorados ao vivo desde que o bot ligou{estado.snapshot.pronto ? "" : " (carregando...)"}.
							</p>
						</GlassPanel>
					</Section>
				</div>
			</div>

			<Section label="Whitelist da Recriação">
				<div className="grid gap-6 lg:grid-cols-2">
					<GlassPanel
						title="Usuários e bots"
						description="O que eles apagarem não é recriado. Não muda nada na punição do Anti-Nuke."
						icon={Users}
						bodyClassName="space-y-3"
					>
						{podeConfigurar && (
							<UserPicker
								buscarUrl="/api/recriacao/usuarios"
								selecionados={config.whitelist.usuarios.map((u) => u.id)}
								conhecidos={usuariosWl}
								placeholder="Adicionar usuário ou bot"
								onChange={(ids, marcados) => {
									setUsuariosWl((atual) => [...atual.filter((u) => !ids.includes(u.id)), ...marcados]);
									const atuais = new Map(config.whitelist.usuarios.map((u) => [u.id, u]));
									setWhitelist({
										usuarios: ids.map((id) => atuais.get(id) || { id, acoes: [...TODAS_ACOES_WL] }),
									});
								}}
							/>
						)}
						<div className="divide-y divide-border border border-border bg-background">
							{dados.isentos_fixos.map((u) => (
								<div key={u.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-4 py-3">
									<UserChip usuario={u} />
									<span className="text-xs text-muted-foreground">{u.motivo} · sempre</span>
								</div>
							))}
							{config.whitelist.usuarios.map((entrada) => (
								<div key={entrada.id} className="space-y-3 p-4">
									<UserChip
										usuario={infoUsuario(entrada.id)}
										onRemove={
											podeConfigurar
												? () => setWhitelist({ usuarios: config.whitelist.usuarios.filter((u) => u.id !== entrada.id) })
												: undefined
										}
									/>
									<SeletorAcoesWl
										acoes={entrada.acoes}
										desabilitado={!podeConfigurar}
										onChange={(acoes) =>
											setWhitelist({
												usuarios: config.whitelist.usuarios.map((u) => (u.id === entrada.id ? { ...u, acoes } : u)),
											})
										}
									/>
								</div>
							))}
						</div>
						<p className="text-xs text-muted-foreground">
							Coloque aqui bots que apagam canais de propósito (tickets, calls temporárias), senão os canais deles voltam.
						</p>
					</GlassPanel>
					<GlassPanel
						title="Cargos"
						description="Quem tiver o cargo pode apagar o que estiver marcado sem o item voltar."
						icon={Crown}
						bodyClassName="space-y-3"
					>
						{podeConfigurar && (
							<RolePicker
								cargos={dados.cargos}
								selecionados={config.whitelist.cargos.map((c) => c.id)}
								paraDar={false}
								placeholder="Adicionar cargo"
								onChange={(ids) => {
									const atuais = new Map(config.whitelist.cargos.map((c) => [c.id, c]));
									setWhitelist({ cargos: ids.map((id) => atuais.get(id) || { id, acoes: [...TODAS_ACOES_WL] }) });
								}}
							/>
						)}
						{config.whitelist.cargos.length === 0 ? (
							<EmptyState
								icon={Crown}
								title="Nenhum cargo na whitelist"
								description="Sem cargos aqui, tudo que for apagado (menos pelo dono e pelo bot) volta."
							/>
						) : (
							<div className="divide-y divide-border border border-border bg-background">
								{config.whitelist.cargos.map((entrada) => (
									<div key={entrada.id} className="space-y-3 p-4">
										<RoleChip
											cargo={cargoPorId.get(entrada.id) || { id: entrada.id, nome: "Cargo apagado", cor: "#000000" }}
											onRemove={
												podeConfigurar
													? () => setWhitelist({ cargos: config.whitelist.cargos.filter((c) => c.id !== entrada.id) })
													: undefined
											}
										/>
										<SeletorAcoesWl
											acoes={entrada.acoes}
											desabilitado={!podeConfigurar}
											onChange={(acoes) =>
												setWhitelist({
													cargos: config.whitelist.cargos.map((c) => (c.id === entrada.id ? { ...c, acoes } : c)),
												})
											}
										/>
									</div>
								))}
							</div>
						)}
					</GlassPanel>
				</div>
			</Section>

			<Section label="Ignorados">
				<div className="grid gap-6 lg:grid-cols-2">
					<GlassPanel
						title="Categorias ignoradas"
						description="Nem a categoria nem os canais dela são recriados ou salvos no backup."
						icon={FolderTree}
						bodyClassName="space-y-3"
					>
						{podeConfigurar && (
							<ChannelPicker
								canais={dados.categorias}
								selecionados={config.ignorados.categorias}
								onChange={(ids) => setIgnorados({ categorias: ids })}
								placeholder="Adicionar categoria"
							/>
						)}
						{config.ignorados.categorias.length === 0 ? (
							<p className="text-sm text-muted-foreground">Nenhuma categoria ignorada.</p>
						) : (
							<div className="flex flex-wrap gap-1.5">
								{config.ignorados.categorias.map((id) => (
									<ChannelChip
										key={id}
										canal={categoriaPorId.get(id) || { id, nome: "Categoria apagada", tipo: 4 }}
										onRemove={
											podeConfigurar
												? () => setIgnorados({ categorias: config.ignorados.categorias.filter((c) => c !== id) })
												: undefined
										}
									/>
								))}
							</div>
						)}
						<p className="text-xs text-muted-foreground">
							Calls das categorias das Calls Automáticas já são ignoradas sozinhas: o próprio sistema de calls cria outras.
						</p>
					</GlassPanel>
					<GlassPanel
						title="Canais ignorados"
						description="Canais temporários ou que não fazem falta (tickets, logs antigos...)."
						icon={Hash}
						bodyClassName="space-y-3"
					>
						{podeConfigurar && (
							<ChannelPicker
								canais={dados.canais}
								selecionados={config.ignorados.canais}
								onChange={(ids) => setIgnorados({ canais: ids })}
								placeholder="Adicionar canal"
							/>
						)}
						{config.ignorados.canais.length === 0 ? (
							<p className="text-sm text-muted-foreground">Nenhum canal ignorado.</p>
						) : (
							<div className="flex flex-wrap gap-1.5">
								{config.ignorados.canais.map((id) => (
									<ChannelChip
										key={id}
										canal={canalPorId.get(id) || { id, nome: "Canal apagado", tipo: 0 }}
										onRemove={
											podeConfigurar
												? () => setIgnorados({ canais: config.ignorados.canais.filter((c) => c !== id) })
												: undefined
										}
									/>
								))}
							</div>
						)}
					</GlassPanel>
				</div>
			</Section>

			<Section label="Backups salvos">
				<GlassPanel
					title="Backups"
					description="Abra um backup para ver a estrutura e recriar o que estiver faltando."
					icon={Database}
					bodyClassName={dados.backups.length ? "p-0" : undefined}
					action={
						<Button variant="outline" size="sm" onClick={atualizar} disabled={atualizando}>
							<RefreshCw className={cn("mr-2 h-4 w-4", atualizando && "animate-spin")} />
							Atualizar
						</Button>
					}
				>
					{dados.backups.length === 0 ? (
						<EmptyState
							icon={Archive}
							title="Nenhum backup ainda"
							description={
								original.backup.ativo
									? "O primeiro backup automático sai em alguns minutos."
									: "Faça um backup agora ou ligue o backup automático."
							}
						/>
					) : (
						<div className="divide-y divide-border">
							{dados.backups.map((b, i) => {
								const autor = b.criadoPor ? pessoaPorId.get(b.criadoPor) : null;
								return (
									<div key={b.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 transition-colors hover:bg-accent">
										<span className="flex h-8 w-8 shrink-0 items-center justify-center border border-border text-muted-foreground">
											<Archive className="h-4 w-4" />
										</span>
										<div className="min-w-0 flex-1">
											<p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
												<span className="numero">{dataHora(b.criado)}</span>
												{i === 0 && <Etiqueta cheia className="px-1.5 py-0">mais recente</Etiqueta>}
												<Etiqueta className="px-1.5 py-0">
													{b.origem === "manual" ? `manual${autor ? ` · ${autor.nome}` : ""}` : "automático"}
												</Etiqueta>
											</p>
											<p className="mt-1 font-mono text-xs text-muted-foreground">
												{b.totais.cargos} cargos · {b.totais.categorias} categorias · {b.totais.canais} canais ·{" "}
												{b.totais.overwrites} permissões · {tamanhoLegivel(b.tamanho)}
											</p>
										</div>
										<div className="flex items-center gap-1">
											<Button asChild size="sm" variant="outline">
												<Link href={rotaBackup(b.id)}>
													<Eye className="mr-2 h-4 w-4" />
													Ver
												</Link>
											</Button>
											<Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => baixarBackup(b)} aria-label="Baixar JSON">
												<Download className="h-4 w-4" />
											</Button>
											{podeGerenciar && (
												<Button
													size="icon"
													variant="ghost"
													className="h-8 w-8 text-muted-foreground hover:text-destructive"
													onClick={() => setConfirmar({ tipo: "apagar", backup: b })}
													aria-label="Apagar backup"
												>
													<Trash2 className="h-4 w-4" />
												</Button>
											)}
										</div>
									</div>
								);
							})}
						</div>
					)}
				</GlassPanel>

			</Section>

			<Section label="Histórico">
				<GlassPanel
					title="Últimas recriações e backups"
					description="Fica salvo no banco (os 300 mais recentes)."
					icon={History}
					bodyClassName={dados.historico.length ? "p-0" : undefined}
				>
					{dados.historico.length === 0 ? (
						<EmptyState icon={ShieldCheck} title="Nada por aqui" description="Nenhuma recriação ou backup ainda." />
					) : (
						<div className="divide-y divide-border">
							{dados.historico.map((h) => {
								const autor = h.executorId ? pessoaPorId.get(h.executorId) : null;
								return (
									<div key={h.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3">
										<IconeHistorico item={h} />
										<div className="min-w-0 flex-1">
											<p className="truncate text-sm font-medium">
												{h.tipo === "backup" ? h.nome : `${NOME_TIPO[h.tipo]} ${h.nome} ${TITULO_ACAO[h.acao]}`}
											</p>
											<p className="truncate text-xs text-muted-foreground">
												{[NOME_ORIGEM[h.origem], h.detalhes].filter(Boolean).join(" · ")}
											</p>
										</div>
										<div className="flex items-center gap-2 text-xs sm:text-right text-muted-foreground">
											{autor?.avatar && <FotoUsuario src={autor.avatar} className="h-5 w-5" />}
											<div>
												<p>{autor?.nome || (h.executorId ? h.executorId : h.tipo === "backup" ? "Sistema" : "executor desconhecido")}</p>
												<p className="font-mono">{quando(h.quando)}</p>
											</div>
										</div>
									</div>
								);
							})}
						</div>
					)}
				</GlassPanel>
			</Section>

			<AlertDialog open={!!confirmar} onOpenChange={(v) => !v && setConfirmar(null)}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>
							{confirmar?.tipo === "apagar"
								? "Apagar este backup?"
								: "Recriar tudo que falta?"}
						</AlertDialogTitle>
						<AlertDialogDescription>
							{confirmar?.tipo === "apagar"
								? `O backup de ${dataHora(confirmar.backup.criado)} some para sempre. Os outros continuam salvos.`
								: "O bot cria os cargos primeiro, depois as categorias e os canais, com as permissões e os membros salvos no backup. Pode levar alguns minutos por causa dos limites do Discord."}
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>Cancelar</AlertDialogCancel>
						<AlertDialogAction
							onClick={executarConfirmacao}
							className={confirmar?.tipo === "apagar" ? "border-destructive bg-destructive text-destructive-foreground hover:bg-destructive/90" : undefined}
						>
							{confirmar?.tipo === "apagar" ? "Apagar backup" : "Recriar"}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}
