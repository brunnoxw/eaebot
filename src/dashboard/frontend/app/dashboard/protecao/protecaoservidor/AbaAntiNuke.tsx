"use client";

import { useEffect, useMemo, useState } from "react";
import {
	AlertTriangle,
	Ban,
	Crown,
	Eye,
	FolderTree,
	Gavel,
	Hash,
	Sticker,
	History,
	Lock,
	RefreshCw,
	Recycle,
	RotateCcw,
	ShieldCheck,
	Timer,
	UserMinus,
	UserX,
	Users,
	type LucideIcon
} from "lucide-react";
import Link from "next/link";
import { Campo, EmptyState, GlassPanel, Opcoes, Section, SettingRow, StatTile, Carregando } from "@/components/dash-ui";
import { RoleChip, RolePicker, type CargoOpcao } from "@/components/seletores";
import { UserChip, UserPicker, type UsuarioOpcao } from "@/components/UserPicker";
import { UnsavedChangesAlert } from "@/components/UnsavedChangesAlert";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { CampoNumero } from "@/components/CampoNumero";

type Acao =
	| "cargo_criar"
	| "cargo_excluir"
	| "cargo_editar"
	| "canal_criar"
	| "canal_excluir"
	| "canal_editar"
	| "canal_permissoes"
	| "figurinha_criar";
type Punicao = "nenhuma" | "remover_cargos" | "castigo" | "expulsar" | "banir";

interface EntradaWhitelist {
	id: string;
	acoes: Acao[];
}

interface Config {
	ativo: boolean;
	protecoes: Record<Acao, boolean>;
	whitelist: { usuarios: EntradaWhitelist[]; cargos: EntradaWhitelist[] };
	punicao: { tipo: Punicao; castigo_minutos: number };
}

interface ItemHistorico {
	quando: string;
	tipo: string;
	titulo: string;
	executorId: string | null;
	alvo: string;
	resultado: string | null;
}

interface Resposta {
	config: Config;
	cargos: CargoOpcao[];
	usuarios: UsuarioOpcao[];
	isentos_fixos: (UsuarioOpcao & { motivo: string })[];
	logs_ativos: number;
	recriacao: { ativo: boolean; cargos: boolean; canais: boolean; categorias: boolean };
	logs_total: number;
	diagnostico: {
		administrador: boolean;
		permissoes: Record<string, boolean>;
		cargo_do_bot: { id: string; nome: string } | null;
		cargos_acima_do_bot: number;
	};
	estado: {
		pronto: boolean;
		cargos_monitorados: number;
		canais_monitorados: number;
		contadores: { revertidos: number; bloqueados: number; punicoes: number };
		historico: ItemHistorico[];
	};
}

const GRUPOS: { titulo: string; icone: LucideIcon; acoes: { acao: Acao; label: string; curto: string; desc: string }[] }[] = [
	{
		titulo: "Cargos",
		icone: Crown,
		acoes: [
			{
				acao: "cargo_excluir",
				label: "Cargo excluído",
				curto: "Excluir",
				desc: "Pune quem excluir. Quem recria o cargo é o Sistema de Recriação.",
			},
			{
				acao: "cargo_editar",
				label: "Cargo editado",
				curto: "Editar",
				desc: "Desfaz mudanças de nome, cor, permissões, exibição separada e menção.",
			},
			{
				acao: "cargo_criar",
				label: "Cargo criado",
				curto: "Criar",
				desc: "Apaga cargos criados por quem não está na whitelist.",
			},
		],
	},
	{
		titulo: "Canais",
		icone: Hash,
		acoes: [
			{
				acao: "canal_excluir",
				label: "Canal excluído",
				curto: "Excluir",
				desc: "Pune quem excluir. Quem recria o canal ou a categoria é o Sistema de Recriação.",
			},
			{
				acao: "canal_editar",
				label: "Canal editado",
				curto: "Editar",
				desc: "Desfaz mudanças de nome, tópico, limite, slowmode, NSFW e bitrate.",
			},
			{
				acao: "canal_permissoes",
				label: "Permissões do canal",
				curto: "Permissões",
				desc: "Desfaz mudanças nas permissões (overwrites) de cargos e membros.",
			},
			{
				acao: "canal_criar",
				label: "Canal criado",
				curto: "Criar",
				desc: "Apaga canais criados por quem não está na whitelist.",
			},
		],
	},
	{
		titulo: "Figurinhas",
		icone: Sticker,
		acoes: [
			{
				acao: "figurinha_criar",
				label: "Figurinha criada",
				curto: "Criar",
				desc: "Apaga na hora figurinhas criadas por quem não está na whitelist e pune o autor.",
			},
		],
	},
];
const TODAS_ACOES = GRUPOS.flatMap((g) => g.acoes.map((a) => a.acao));

const PUNICOES: { tipo: Punicao; label: string; desc: string; icone: LucideIcon }[] = [
	{ tipo: "remover_cargos", label: "Remover cargos", desc: "Tira todos os cargos que o bot consegue tirar.", icone: UserMinus },
	{ tipo: "castigo", label: "Castigo", desc: "Aplica timeout pelo tempo escolhido.", icone: Timer },
	{ tipo: "expulsar", label: "Expulsar", desc: "Expulsa do servidor.", icone: UserX },
	{ tipo: "banir", label: "Banir", desc: "Bane do servidor.", icone: Ban },
	{ tipo: "nenhuma", label: "Só reverter", desc: "Desfaz a ação, sem punir.", icone: RotateCcw },
];

const PRESETS_CASTIGO = [
	{ label: "10 min", valor: 10 },
	{ label: "1 hora", valor: 60 },
	{ label: "1 dia", valor: 1440 },
	{ label: "7 dias", valor: 10080 },
	{ label: "28 dias", valor: 40320 },
];

const NOMES_PERMISSOES: Record<string, string> = {
	ver_auditoria: "Ver registro de auditoria",
	gerenciar_cargos: "Gerenciar cargos",
	gerenciar_canais: "Gerenciar canais",
	banir: "Banir membros",
	expulsar: "Expulsar membros",
	castigar: "Castigar membros",
	gerenciar_expressoes: "Gerenciar expressões (figurinhas)",
};

function tempoDesde(data: string) {
	const s = Math.max(0, Math.floor((Date.now() - new Date(data).getTime()) / 1000));
	if (s < 60) return "agora";
	const min = Math.floor(s / 60);
	if (min < 60) return `há ${min} min`;
	const h = Math.floor(min / 60);
	return h < 24 ? `há ${h}h` : `há ${Math.floor(h / 24)}d`;
}

function textoSimples(texto: string, cargos: Map<string, CargoOpcao>) {
	return texto
		.replace(/<@&(\d+)>/g, (_, id) => `@${cargos.get(id)?.nome ?? "cargo"}`)
		.replace(/<#(\d+)>/g, "#canal")
		.replace(/<@!?(\d+)>/g, "@usuário")
		.replace(/[`*]/g, "");
}

function SeletorAcoes({
	acoes,
	onChange,
	desabilitado,
}: {
	acoes: Acao[];
	onChange: (acoes: Acao[]) => void;
	desabilitado?: boolean;
}) {
	const alternar = (acao: Acao) =>
		onChange(acoes.includes(acao) ? acoes.filter((a) => a !== acao) : [...acoes, acao]);
	const tudo = TODAS_ACOES.every((a) => acoes.includes(a));
	return (
		<div className="flex flex-wrap items-center gap-x-5 gap-y-3">
			{GRUPOS.map((grupo) => (
				<div key={grupo.titulo} className="flex flex-wrap items-center gap-1">
					<span className="rotulo mr-1 text-muted-foreground">{grupo.titulo}</span>
					{grupo.acoes.map(({ acao, curto }) => {
						const ativo = acoes.includes(acao);
						return (
							<button
								key={acao}
								type="button"
								aria-pressed={ativo}
								disabled={desabilitado}
								onClick={() => alternar(acao)}
								className={cn(
									"border px-2.5 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60",
									ativo
										? "border-primary bg-primary text-primary-foreground"
										: "border-border text-muted-foreground hover:border-forte hover:text-foreground"
								)}
							>
								{curto}
							</button>
						);
					})}
				</div>
			))}
			{!desabilitado && (
				<button
					type="button"
					onClick={() => onChange(tudo ? [] : [...TODAS_ACOES])}
					className="text-xs font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
				>
					{tudo ? "Nenhuma" : "Todas"}
				</button>
			)}
		</div>
	);
}

function StatusRecriacao({ ativo, oque }: { ativo: boolean; oque: string }) {
	return (
		<Link
			href="/dashboard/protecao/recriacao"
			className={cn(
				"flex flex-wrap items-center gap-3 border-t px-4 py-3 text-sm transition-colors hover:bg-accent",
				ativo ? "border-border text-muted-foreground" : "border-forte"
			)}
		>
			{ativo ? <Recycle className="h-4 w-4 shrink-0" /> : <AlertTriangle className="h-4 w-4 shrink-0" />}
			<span className="min-w-0 flex-1">
				{ativo ? (
					<>
						<b className="font-semibold text-foreground">Sistema de Recriação ativo:</b> {oque} excluídos sem permissão são recriados.
					</>
				) : (
					<>
						<b className="font-semibold">Recriação de {oque} desligada:</b> quem excluir é punido, mas nada é recriado.
					</>
				)}
			</span>
			<span className="shrink-0 text-xs font-semibold text-foreground underline underline-offset-4">Configurar</span>
		</Link>
	);
}

export function AbaAntiNuke() {
	const { toast } = useToast();
	const { can } = useAuth();
	const podeEditar = can("antinuke_configurar");

	const [carregando, setCarregando] = useState(true);
	const [salvando, setSalvando] = useState(false);
	const [atualizando, setAtualizando] = useState(false);
	const [dados, setDados] = useState<Resposta | null>(null);
	const [config, setConfig] = useState<Config | null>(null);
	const [original, setOriginal] = useState<Config | null>(null);
	const [usuariosInfo, setUsuariosInfo] = useState<UsuarioOpcao[]>([]);

	const aplicar = (res: Resposta, sobrescrever = true) => {
		setDados(res);
		if (sobrescrever) {
			setConfig(res.config);
			setOriginal(res.config);
			setUsuariosInfo(res.usuarios || []);
		}
	};

	const carregar = async (sobrescrever = true) => {
		const res = await api.get("/api/antinuke/config");
		if (!res?.sucesso) throw new Error(res?.erro || "Falha ao carregar");
		aplicar(res, sobrescrever);
	};

	useEffect(() => {
		carregar()
			.catch((e: any) => toast({ title: "Erro ao carregar", description: e?.message, variant: "destructive" }))
			.finally(() => setCarregando(false));
	}, []);

	const cargoPorId = useMemo(() => new Map((dados?.cargos || []).map((c) => [c.id, c])), [dados]);

	if (carregando || !config || !original || !dados) {
		return (
			<Carregando />
		);
	}

	const alterado = JSON.stringify(config) !== JSON.stringify(original);
	const set = (parcial: Partial<Config>) => setConfig((c) => (c ? { ...c, ...parcial } : c));
	const setWhitelist = (parcial: Partial<Config["whitelist"]>) =>
		setConfig((c) => (c ? { ...c, whitelist: { ...c.whitelist, ...parcial } } : c));

	const salvar = async () => {
		try {
			setSalvando(true);
			const res = await api.put("/api/antinuke/config", config);
			if (!res?.sucesso) throw new Error(res?.erro || "Falha ao salvar");
			aplicar(res);
			toast({ title: "Salvo!", description: "O Anti-Nuke já está usando a nova configuração." });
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

	const { diagnostico, estado } = dados;
	const faltando = Object.entries(diagnostico.permissoes)
		.filter(([, ok]) => !ok)
		.map(([k]) => NOMES_PERMISSOES[k] || k);
	const protecoesLigadas = TODAS_ACOES.filter((a) => config.protecoes[a]).length;
	const infoUsuario = (id: string): UsuarioOpcao =>
		usuariosInfo.find((u) => u.id === id) || { id, nome: id, avatar: null, bot: false, noServidor: false };

	return (
		<div className={cn("relative space-y-6", alterado && "pb-24")}>

			{podeEditar && (
				<UnsavedChangesAlert show={alterado} onSave={salvar} onDiscard={() => setConfig(original)} loading={salvando} />
			)}

			{!podeEditar && (
				<div className="flex items-center gap-2 border border-forte bg-card px-4 py-3 text-sm text-muted-foreground">
					<Eye className="h-4 w-4 shrink-0" />
					Você pode ver esta página, mas não alterar. Peça a permissão “Anti-Nuke: Configurar”.
				</div>
			)}

			{(faltando.length > 0 || diagnostico.cargos_acima_do_bot > 0 || dados.logs_ativos === 0) && (
				<div className="space-y-2 border border-forte bg-card p-4">
					<p className="flex items-center gap-2 text-sm font-bold">
						<AlertTriangle className="h-4 w-4" /> Pontos de atenção
					</p>
					<ul className="list-disc space-y-1 pl-6 text-sm leading-relaxed text-muted-foreground marker:text-foreground">
						{faltando.length > 0 && !diagnostico.administrador && (
							<li>O bot está sem: {faltando.join(", ")}. Sem isso ele não consegue restaurar ou punir.</li>
						)}
						{diagnostico.cargos_acima_do_bot > 0 && (
							<li>
								<span className="numero text-foreground">{diagnostico.cargos_acima_do_bot}</span>{" "}
								{diagnostico.cargos_acima_do_bot === 1 ? "cargo está" : "cargos estão"} acima de{" "}
								<b className="text-foreground">{diagnostico.cargo_do_bot?.nome ?? "o cargo do bot"}</b>. O bot não consegue reverter, recriar na
								posição certa nem punir quem tiver esses cargos. Suba o cargo do bot para o topo.
							</li>
						)}
						{dados.logs_ativos === 0 && (
							<li>
								Nenhuma log do Anti-Nuke está ligada.{" "}
								<Link href="/dashboard/servidor/logs" className="font-semibold text-foreground underline underline-offset-4 hover:text-muted-foreground">
									Ative na aba Proteção das Logs
								</Link>{" "}
								para ver cada restauração no Discord.
							</li>
						)}
					</ul>
				</div>
			)}

			<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
				<StatTile icon={Crown} label="Cargos monitorados" value={estado.cargos_monitorados} />
				<StatTile icon={FolderTree} label="Canais monitorados" value={estado.canais_monitorados} />
				<StatTile
					icon={RotateCcw}
					label="Reversões"
					value={estado.contadores.revertidos + estado.contadores.bloqueados}
					tone="amber"
				/>
				<StatTile icon={Gavel} label="Punições" value={estado.contadores.punicoes} tone="amber" />
			</div>

			<div className="grid gap-6 lg:grid-cols-2">
				<Section label="Funcionamento">
					<GlassPanel
						title="O que é protegido"
						description={`${protecoesLigadas} de ${TODAS_ACOES.length} proteções ligadas.`}
						icon={ShieldCheck}
						bodyClassName="space-y-5"
					>
						<SettingRow
							label="Ativar Anti-Nuke"
							description="Quando ativo, alterações de quem não está na whitelist são desfeitas na hora."
						>
							<Switch disabled={!podeEditar} checked={config.ativo} onCheckedChange={(v) => set({ ativo: v })} />
						</SettingRow>

						{GRUPOS.map((grupo) => (
							<div key={grupo.titulo} className="space-y-2">
								<p className="rotulo flex items-center gap-2 text-muted-foreground">
									<grupo.icone className="h-3.5 w-3.5" /> {grupo.titulo}
								</p>
								<div className="border border-border">
									{grupo.acoes.map(({ acao, label, desc }, i) => (
										<SettingRow key={acao} label={label} description={desc} className={cn("border-0", i > 0 && "border-t")}>
											<Switch
												disabled={!podeEditar}
												checked={config.protecoes[acao]}
												onCheckedChange={(v) => set({ protecoes: { ...config.protecoes, [acao]: v } })}
											/>
										</SettingRow>
									))}
									{grupo.titulo !== "Figurinhas" && (
										<StatusRecriacao
											ativo={grupo.titulo === "Cargos" ? dados.recriacao.cargos : dados.recriacao.canais}
											oque={grupo.titulo === "Cargos" ? "cargos" : "canais"}
										/>
									)}
								</div>
							</div>
						))}
					</GlassPanel>
				</Section>

				<div className="space-y-6">
					<Section label="Punição">
						<GlassPanel
							title="O que acontece com o autor"
							description="Aplicada uma vez por ataque, mesmo que a pessoa faça várias alterações seguidas."
							icon={Gavel}
							bodyClassName="space-y-4"
						>
							<Opcoes
								disabled={!podeEditar}
								valor={config.punicao.tipo}
								onChange={(tipo) => set({ punicao: { ...config.punicao, tipo } })}
								opcoes={PUNICOES.map((p) => ({ id: p.tipo, titulo: p.label, descricao: p.desc, icone: p.icone }))}
							/>

							{config.punicao.tipo === "castigo" && (
								<Campo caixa label="Duração do castigo">
									<div className="flex flex-wrap items-center gap-2">
										{PRESETS_CASTIGO.map((p) => (
											<Button
												key={p.valor}
												type="button"
												size="sm"
												disabled={!podeEditar}
												variant={config.punicao.castigo_minutos === p.valor ? "default" : "outline"}
												onClick={() => set({ punicao: { ...config.punicao, castigo_minutos: p.valor } })}
											>
												{p.label}
											</Button>
										))}
										<div className="flex items-center gap-2">
											<CampoNumero
												valor={config.punicao.castigo_minutos}
												min={1}
												max={40320}
												disabled={!podeEditar}
												className="w-24"
												onChange={(v) => set({
														punicao: {
															...config.punicao,
															castigo_minutos: v,
														},
													})}
											/>
											<span className="text-xs text-muted-foreground">minutos</span>
										</div>
									</div>
								</Campo>
							)}
						</GlassPanel>
					</Section>

					<Section label="Sempre isentos">
						<GlassPanel bodyClassName="p-0">
							<div className="divide-y divide-border">
								{dados.isentos_fixos.map((u) => (
									<div key={u.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-5 py-3">
										<UserChip usuario={u} />
										<span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
											<Lock className="h-3 w-3" /> {u.motivo}
										</span>
									</div>
								))}
							</div>
							<p className="border-t border-border px-5 py-3 text-xs leading-relaxed text-muted-foreground">
								Outros bots (de música, tickets, calls temporárias...) também precisam estar na whitelist, senão eles são
								punidos e o que criam ou editam é revertido.
							</p>
						</GlassPanel>
					</Section>
				</div>
			</div>

			<Section label="Whitelist do Anti-Nuke">
				<p className="text-sm leading-relaxed text-muted-foreground">
					Vale só para o Anti-Nuke: quem está aqui não é revertido nem punido. Quem pode apagar sem o item voltar fica na{" "}
					<Link href="/dashboard/protecao/recriacao" className="font-semibold text-foreground underline underline-offset-4 hover:text-muted-foreground">
						whitelist da Recriação
					</Link>
					.
				</p>
				<div className="grid gap-6 lg:grid-cols-2">
					<GlassPanel
						title="Usuários e bots"
						description="Escolha o que cada um pode fazer sem ser revertido nem punido."
						icon={Users}
						bodyClassName="space-y-3"
					>
						{podeEditar && (
							<UserPicker
								buscarUrl="/api/antinuke/usuarios"
								selecionados={config.whitelist.usuarios.map((u) => u.id)}
								conhecidos={usuariosInfo}
								placeholder="Adicionar usuário ou bot"
								onChange={(ids, marcados) => {
									setUsuariosInfo((atual) => [...atual.filter((u) => !ids.includes(u.id)), ...marcados]);
									const atuais = new Map(config.whitelist.usuarios.map((u) => [u.id, u]));
									setWhitelist({
										usuarios: ids.map((id) => atuais.get(id) || { id, acoes: [...TODAS_ACOES] }),
									});
								}}
							/>
						)}
						{config.whitelist.usuarios.length === 0 ? (
							<EmptyState
								icon={Users}
								title="Ninguém na whitelist"
								description="Só o dono do servidor e o bot podem mexer em cargos e canais."
							/>
						) : (
							<div className="divide-y divide-border border border-border bg-background">
								{config.whitelist.usuarios.map((entrada) => (
									<div key={entrada.id} className="space-y-3 p-4">
										<UserChip
											usuario={infoUsuario(entrada.id)}
											onRemove={
												podeEditar
													? () =>
															setWhitelist({
																usuarios: config.whitelist.usuarios.filter((u) => u.id !== entrada.id),
															})
													: undefined
											}
										/>
										<SeletorAcoes
											acoes={entrada.acoes}
											desabilitado={!podeEditar}
											onChange={(acoes) =>
												setWhitelist({
													usuarios: config.whitelist.usuarios.map((u) => (u.id === entrada.id ? { ...u, acoes } : u)),
												})
											}
										/>
										{entrada.acoes.length === 0 && (
											<p className="border-l-2 border-forte pl-3 text-xs">Sem nenhuma ação marcada, é como se não estivesse na whitelist.</p>
										)}
									</div>
								))}
							</div>
						)}
					</GlassPanel>

					<GlassPanel
						title="Cargos"
						description="Quem tiver o cargo pode fazer as ações marcadas."
						icon={Crown}
						bodyClassName="space-y-3"
					>
						{podeEditar && (
							<RolePicker
								cargos={dados.cargos}
								selecionados={config.whitelist.cargos.map((c) => c.id)}
								paraDar={false}
								placeholder="Adicionar cargo"
								onChange={(ids) => {
									const atuais = new Map(config.whitelist.cargos.map((c) => [c.id, c]));
									setWhitelist({ cargos: ids.map((id) => atuais.get(id) || { id, acoes: [...TODAS_ACOES] }) });
								}}
							/>
						)}
						{config.whitelist.cargos.length === 0 ? (
							<EmptyState
								icon={Crown}
								title="Nenhum cargo na whitelist"
								description="Adicione cargos de staff que podem organizar o servidor."
							/>
						) : (
							<div className="divide-y divide-border border border-border bg-background">
								{config.whitelist.cargos.map((entrada) => (
									<div key={entrada.id} className="space-y-3 p-4">
										<RoleChip
											cargo={cargoPorId.get(entrada.id) || { id: entrada.id, nome: "Cargo apagado", cor: "#000000" }}
											onRemove={
												podeEditar
													? () => setWhitelist({ cargos: config.whitelist.cargos.filter((c) => c.id !== entrada.id) })
													: undefined
											}
										/>
										<SeletorAcoes
											acoes={entrada.acoes}
											desabilitado={!podeEditar}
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

			<Section label="Atividade">
				<GlassPanel
					title="Últimas ações"
					description="Desde que o bot ligou. O histórico completo fica no canal de logs."
					icon={History}
					action={
						<Button variant="outline" size="sm" onClick={atualizar} disabled={atualizando}>
							<RefreshCw className={cn("mr-2 h-4 w-4", atualizando && "animate-spin")} />
							Atualizar
						</Button>
					}
					bodyClassName={estado.historico.length ? "p-0" : undefined}
				>
					{estado.historico.length === 0 ? (
						<EmptyState
							icon={ShieldCheck}
							title="Nada por aqui"
							description={
								estado.pronto
									? "Nenhuma alteração foi revertida desde que o bot ligou."
									: "O bot ainda está montando o snapshot dos cargos e canais."
							}
						/>
					) : (
						<div className="divide-y divide-border">
							{estado.historico.map((item, i) => {
								const executor = item.executorId ? usuariosInfo.find((u) => u.id === item.executorId) : null;
								return (
									<div key={`${item.quando}-${i}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3">
										<span
											className={cn(
												"flex h-8 w-8 shrink-0 items-center justify-center border",
												item.tipo === "punicao_aplicada" ? "border-forte text-foreground" : "border-border text-muted-foreground"
											)}
										>
											{item.tipo === "punicao_aplicada" ? <Gavel className="h-4 w-4" /> : <RotateCcw className="h-4 w-4" />}
										</span>
										<div className="min-w-0 flex-1">
											<p className="truncate text-sm font-medium">{item.titulo}</p>
											<p className="truncate text-xs text-muted-foreground">
												{textoSimples(item.alvo, cargoPorId)}
												{item.resultado && ` · ${textoSimples(item.resultado, cargoPorId)}`}
											</p>
										</div>
										<div className="font-mono text-xs sm:text-right text-muted-foreground">
											<p className="break-all">{executor?.nome || item.executorId || "executor desconhecido"}</p>
											<p>{tempoDesde(item.quando)}</p>
										</div>
									</div>
								);
							})}
						</div>
					)}
				</GlassPanel>
			</Section>
		</div>
	);
}
