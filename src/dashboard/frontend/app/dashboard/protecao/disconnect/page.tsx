"use client";

import { useEffect, useMemo, useState } from "react";
import {
	AlertTriangle,
	ArrowRight,
	Crown,
	EarOff,
	Eye,
	History,
	Loader2,
	MicOff,
	MoveRight,
	PhoneOff,
	RefreshCw,
	RotateCcw,
	ShieldCheck,
	UserMinus,
	Users,
	Volume2,
	type LucideIcon,
} from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Abas, Campo, Carregando, EmptyState, FotoUsuario, GlassPanel, Section, SettingRow, StatTile, StatusPill } from "@/components/dash-ui";
import {
	ChannelChip,
	ChannelPicker,
	RoleChip,
	RolePicker,
	type CanalOpcao,
	type CargoOpcao,
} from "@/components/seletores";
import { UserChip, UserPicker, type UsuarioOpcao } from "@/components/UserPicker";
import { UnsavedChangesAlert } from "@/components/UnsavedChangesAlert";
import { SeletorTempo, duracao } from "@/components/SeletorTempo";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { CampoNumero } from "@/components/CampoNumero";

interface Config {
	ativo: boolean;
	avisos: { ativo: boolean; maximo: number; expira_minutos: number };
	cargos_mantidos: string[];
	whitelist: { usuarios: string[]; cargos: string[] };
	canais_ignorados: string[];
}

interface PessoaAviso {
	usuario: UsuarioOpcao;
	avisos: number;
	ultimo_aviso: string | null;
	total_desconexoes: number;
	total_punicoes: number;
	ultima_punicao: string | null;
}

interface Resposta {
	config: Config;
	cargos: CargoOpcao[];
	canais: CanalOpcao[];
	usuarios: UsuarioOpcao[];
	pessoas: PessoaAviso[];
	estatisticas: { com_aviso: number; desconexoes: number; punicoes: number };
}

type Tipo = "desconectar" | "mover" | "silenciar" | "ensurdecer";

const TIPOS: Record<
	Tipo,
	{ aba: string; icone: LucideIcon; fez: string; acao: string; acoes: string; liberados: string }
> = {
	desconectar: { aba: "Desconectar", icone: PhoneOff, fez: "desconectou", acao: "desconexão", acoes: "desconexões", liberados: "Desconectam" },
	mover: { aba: "Mover", icone: MoveRight, fez: "moveu", acao: "movimentação", acoes: "movimentações", liberados: "Movem" },
	silenciar: { aba: "Silenciar", icone: MicOff, fez: "silenciou", acao: "silenciada", acoes: "silenciadas", liberados: "Silenciam" },
	ensurdecer: { aba: "Ensurdecer", icone: EarOff, fez: "ensurdeceu", acao: "ensurdecida", acoes: "ensurdecidas", liberados: "Ensurdecem" },
};

function quando(data: string | null) {
	if (!data) return "-";
	const min = Math.floor((Date.now() - new Date(data).getTime()) / 60000);
	if (min < 1) return "agora";
	if (min < 60) return `há ${min} min`;
	if (min < 1440) return `há ${Math.floor(min / 60)}h`;
	return `há ${Math.floor(min / 1440)}d`;
}

function Fluxo({ avisos, acao }: { avisos: Config["avisos"]; acao: string }) {
	const passos = avisos.ativo
		? [
				...Array.from({ length: Math.min(avisos.maximo, 3) }, (_, i) => ({
					titulo: `${i + 1}ª ${acao}`,
					texto: `Aviso ${i + 1}/${avisos.maximo} por DM`,
					tom: "amber" as const,
				})),
				...(avisos.maximo > 3 ? [{ titulo: "...", texto: "", tom: "muted" as const }] : []),
				{ titulo: `${avisos.maximo + 1}ª ${acao}`, texto: "Perde os cargos", tom: "red" as const },
			]
		: [{ titulo: `1ª ${acao}`, texto: "Perde os cargos", tom: "red" as const }];
	return (
		<ol className="flex flex-wrap items-stretch gap-2">
			{passos.map((p, i) => (
				<li key={`${p.titulo}-${i}`} className="flex items-center gap-2">
					{i > 0 && <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
					<div
						className={cn(
							"h-full border px-3 py-2",
							p.tom === "amber" && "border-border",
							p.tom === "red" && "border-destructive",
							p.tom === "muted" && "border-transparent"
						)}
					>
						<p className="text-xs font-semibold">{p.titulo}</p>
						{p.texto && (
							<p className={cn("mt-0.5 font-mono text-[11px]", p.tom === "red" ? "text-destructive" : "text-muted-foreground")}>{p.texto}</p>
						)}
					</div>
				</li>
			))}
		</ol>
	);
}

export default function ProtecaoVozPage() {
	const [tipo, setTipo] = useState<Tipo>("desconectar");
	return <Protecao key={tipo} tipo={tipo} onTrocar={setTipo} />;
}

function Protecao({ tipo, onTrocar }: { tipo: Tipo; onTrocar: (tipo: Tipo) => void }) {
	const txt = TIPOS[tipo];
	const IconeTipo = txt.icone;
	const { toast } = useToast();
	const { can } = useAuth();
	const podeEditar = can("protecao_disconnect_configurar");

	const [carregando, setCarregando] = useState(true);
	const [salvando, setSalvando] = useState(false);
	const [atualizando, setAtualizando] = useState(false);
	const [zerando, setZerando] = useState<string | null>(null);
	const [dados, setDados] = useState<Resposta | null>(null);
	const [config, setConfig] = useState<Config | null>(null);
	const [original, setOriginal] = useState<Config | null>(null);
	const [conhecidos, setConhecidos] = useState<UsuarioOpcao[]>([]);

	const aplicar = (res: Resposta, sobrescrever = true) => {
		setDados(res);
		if (sobrescrever) {
			setConfig(res.config);
			setOriginal(res.config);
			setConhecidos(res.usuarios || []);
		}
	};
	const carregar = async (sobrescrever = true) => {
		const res = await api.get(`/api/protecao-disconnect/config?tipo=${tipo}`);
		if (!res?.sucesso) throw new Error(res?.erro || "Falha ao carregar");
		aplicar(res, sobrescrever);
	};

	useEffect(() => {
		carregar()
			.catch((e: any) => toast({ title: "Erro ao carregar", description: e?.message, variant: "destructive" }))
			.finally(() => setCarregando(false));
	}, []);

	const cargoPorId = useMemo(() => new Map((dados?.cargos || []).map((c) => [c.id, c])), [dados]);
	const canalPorId = useMemo(() => new Map((dados?.canais || []).map((c) => [c.id, c])), [dados]);

	const abas = (bloqueado: boolean) => (
		<Abas
			abas={(Object.keys(TIPOS) as Tipo[]).map((t) => ({ id: t, label: TIPOS[t].aba, icone: TIPOS[t].icone }))}
			valor={tipo}
			onChange={(t) => {
				if (t === tipo) return;
				if (bloqueado) {
					toast({ title: "Salve ou descarte as alterações antes de trocar de aba" });
					return;
				}
				onTrocar(t);
			}}
		/>
	);
	const cabecalho = (ativo?: boolean) => (
		<PageHeader
			eyebrow="Proteção"
			title="Proteção de Voz"
			description="Quem desconectar, mover, silenciar ou ensurdecer alguém leva aviso por DM; depois do limite, perde os cargos."
			icon={PhoneOff}
			actions={
				ativo === undefined ? undefined : (
					<StatusPill active={ativo} activeLabel={`${txt.aba}: ativa`} inactiveLabel={`${txt.aba}: desligada`} />
				)
			}
		/>
	);

	if (carregando || !config || !original || !dados) {
		return (
			<div className="space-y-6 p-4 md:p-6">
				{cabecalho()}
				{abas(false)}
				{carregando ? <Carregando /> : <EmptyState icon={AlertTriangle} title="Não consegui carregar" description="Recarregue a página para tentar de novo." />}
			</div>
		);
	}

	const alterado = JSON.stringify(config) !== JSON.stringify(original);
	const set = (p: Partial<Config>) => setConfig((c) => (c ? { ...c, ...p } : c));
	const setAvisos = (p: Partial<Config["avisos"]>) => set({ avisos: { ...config.avisos, ...p } });
	const setWl = (p: Partial<Config["whitelist"]>) => set({ whitelist: { ...config.whitelist, ...p } });

	const salvar = async () => {
		try {
			setSalvando(true);
			const res = await api.put(`/api/protecao-disconnect/config?tipo=${tipo}`, config);
			if (!res?.sucesso) throw new Error(res?.erro || "Falha ao salvar");
			aplicar(res);
			toast({ title: "Salvo!", description: "A proteção já está usando a nova configuração." });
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
		} finally {
			setAtualizando(false);
		}
	};

	const zerar = async (p: PessoaAviso) => {
		try {
			setZerando(p.usuario.id);
			const res = await api.post(`/api/protecao-disconnect/avisos/zerar?tipo=${tipo}`, { userID: p.usuario.id });
			if (!res?.sucesso) throw new Error(res?.erro || "Falha ao zerar");
			toast({ title: `Avisos de ${p.usuario.nome} zerados` });
			await carregar(false);
		} catch (e: any) {
			toast({ title: "Erro", description: e?.message, variant: "destructive" });
		} finally {
			setZerando(null);
		}
	};

	const est = dados.estatisticas;

	return (
		<div className={cn("relative space-y-6 p-4 md:p-6", alterado && "pb-24")}>
			{cabecalho(original.ativo)}
			{abas(podeEditar && alterado)}

			{podeEditar && (
				<UnsavedChangesAlert show={alterado} onSave={salvar} onDiscard={() => setConfig(original)} loading={salvando} />
			)}
			{!podeEditar && (
				<div className="flex items-center gap-2 border border-forte bg-card px-4 py-3 text-sm text-muted-foreground">
					<Eye className="h-4 w-4 shrink-0" />
					Você pode ver esta página, mas não alterar. Peça a permissão “Proteção de Voz: Configurar”.
				</div>
			)}

			<div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
				<StatTile icon={AlertTriangle} label="Com aviso agora" value={est.com_aviso} tone="amber" />
				<StatTile icon={IconeTipo} label={`Total de ${txt.acoes}`} value={est.desconexoes} />
				<StatTile icon={UserMinus} label="Perderam os cargos" value={est.punicoes} tone="amber" />
			</div>

			<div className="grid gap-6 lg:grid-cols-2">
				<Section label="Funcionamento">
					<GlassPanel title="Avisos" description={`O que acontece a cada ${txt.acao}.`} icon={AlertTriangle} bodyClassName="space-y-3">
						<SettingRow label="Ativar proteção" description={`${txt.aba} alguém na call passa a gerar aviso e punição.`}>
							<Switch disabled={!podeEditar} checked={config.ativo} onCheckedChange={(v) => set({ ativo: v })} />
						</SettingRow>
						<SettingRow label="Avisar antes de punir" description="Desligado, a pessoa perde os cargos já na primeira vez.">
							<Switch disabled={!podeEditar} checked={config.avisos.ativo} onCheckedChange={(v) => setAvisos({ ativo: v })} />
						</SettingRow>
						{config.avisos.ativo && (
							<>
								<Campo caixa label="Avisos antes de punir" ajuda="Passou disso, perde os cargos.">
									<CampoNumero
										valor={config.avisos.maximo}
										min={1}
										max={20}
										disabled={!podeEditar}
										className="w-24"
										onChange={(v) => setAvisos({ maximo: v })}
									/>
								</Campo>
								<Campo
									caixa
									label="Avisos expiram depois de"
									ajuda={
										config.avisos.expira_minutos
											? `Os avisos zeram se a pessoa ficar ${duracao(config.avisos.expira_minutos)} sem ${txt.aba.toLowerCase()} ninguém.`
											: "Os avisos nunca zeram sozinhos."
									}
								>
									<SeletorTempo
										minutos={config.avisos.expira_minutos}
										desabilitado={!podeEditar}
										onChange={(m) => setAvisos({ expira_minutos: m })}
									/>
								</Campo>
							</>
						)}
						<div className="space-y-2 border border-border bg-background p-4">
							<span className="rotulo block text-muted-foreground">Na prática</span>
							<Fluxo avisos={config.avisos} acao={txt.acao} />
						</div>
					</GlassPanel>
				</Section>

				<Section label="Punição">
					<GlassPanel
						title="Cargos que ficam"
						description="Na punição a pessoa perde todos os outros cargos (os que o bot consegue tirar)."
						icon={Crown}
						bodyClassName="space-y-3"
					>
						{podeEditar && (
							<RolePicker
								cargos={dados.cargos}
								paraDar={false}
								selecionados={config.cargos_mantidos}
								onChange={(ids) => set({ cargos_mantidos: ids })}
								placeholder="Adicionar cargo que fica"
							/>
						)}
						{config.cargos_mantidos.length === 0 ? (
							<EmptyState icon={Crown} title="Nenhum cargo escolhido" description="Na punição a pessoa perde todos os cargos." />
						) : (
							<div className="flex flex-wrap gap-1.5">
								{config.cargos_mantidos.map((id) => (
									<RoleChip
										key={id}
										cargo={cargoPorId.get(id) || { id, nome: "Cargo apagado", cor: "#000000" }}
										onRemove={podeEditar ? () => set({ cargos_mantidos: config.cargos_mantidos.filter((c) => c !== id) }) : undefined}
									/>
								))}
							</div>
						)}
						<p className="text-xs text-muted-foreground">
							Dica: escolha o cargo de membro/verificado, para a pessoa continuar vendo o servidor.
						</p>
					</GlassPanel>
				</Section>
			</div>

			<Section label={`Quem pode ${txt.aba.toLowerCase()}`}>
				<div className="grid gap-6 lg:grid-cols-3">
					<GlassPanel title="Usuários" description={`${txt.liberados} sem aviso.`} icon={Users} bodyClassName="space-y-3">
						{podeEditar && (
							<UserPicker
								buscarUrl="/api/protecao-disconnect/usuarios"
								selecionados={config.whitelist.usuarios}
								conhecidos={conhecidos}
								placeholder="Adicionar usuário"
								onChange={(ids, marcados) => {
									setConhecidos((atual) => [...atual.filter((u) => !ids.includes(u.id)), ...marcados]);
									setWl({ usuarios: ids });
								}}
							/>
						)}
						{config.whitelist.usuarios.length === 0 ? (
							<p className="text-sm text-muted-foreground">Só o dono do servidor e bots.</p>
						) : (
							<div className="flex flex-wrap gap-1.5">
								{config.whitelist.usuarios.map((id) => (
									<UserChip
										key={id}
										usuario={conhecidos.find((u) => u.id === id) || { id, nome: id, avatar: null, bot: false, noServidor: false }}
										onRemove={podeEditar ? () => setWl({ usuarios: config.whitelist.usuarios.filter((u) => u !== id) }) : undefined}
									/>
								))}
							</div>
						)}
					</GlassPanel>
					<GlassPanel title="Cargos" description={`${txt.liberados} sem aviso se tiverem o cargo.`} icon={ShieldCheck} bodyClassName="space-y-3">
						{podeEditar && (
							<RolePicker
								cargos={dados.cargos}
								paraDar={false}
								selecionados={config.whitelist.cargos}
								onChange={(ids) => setWl({ cargos: ids })}
								placeholder="Adicionar cargo"
							/>
						)}
						{config.whitelist.cargos.length === 0 ? (
							<p className="text-sm text-muted-foreground">Nenhum cargo liberado.</p>
						) : (
							<div className="flex flex-wrap gap-1.5">
								{config.whitelist.cargos.map((id) => (
									<RoleChip
										key={id}
										cargo={cargoPorId.get(id) || { id, nome: "Cargo apagado", cor: "#000000" }}
										onRemove={podeEditar ? () => setWl({ cargos: config.whitelist.cargos.filter((c) => c !== id) }) : undefined}
									/>
								))}
							</div>
						)}
					</GlassPanel>
					<GlassPanel title="Calls ignoradas" description={tipo === "mover" ? "Mover de ou para essas calls/categorias não conta." : `${txt.aba} nessas calls/categorias não conta.`} icon={Volume2} bodyClassName="space-y-3">
						{podeEditar && (
							<ChannelPicker
								canais={dados.canais}
								selecionados={config.canais_ignorados}
								onChange={(ids) => set({ canais_ignorados: ids })}
								placeholder="Adicionar call ou categoria"
							/>
						)}
						{config.canais_ignorados.length === 0 ? (
							<p className="text-sm text-muted-foreground">Vale em todas as calls.</p>
						) : (
							<div className="flex flex-wrap gap-1.5">
								{config.canais_ignorados.map((id) => (
									<ChannelChip
										key={id}
										canal={canalPorId.get(id) || { id, nome: "Canal apagado", tipo: 2 }}
										onRemove={podeEditar ? () => set({ canais_ignorados: config.canais_ignorados.filter((c) => c !== id) }) : undefined}
									/>
								))}
							</div>
						)}
					</GlassPanel>
				</div>
			</Section>

			<Section label="Atividade">
				<GlassPanel
					title={`Quem ${txt.fez} alguém`}
					description="Os 50 mais recentes. Bots e o dono do servidor não entram."
					icon={History}
					bodyClassName={dados.pessoas.length ? "p-0" : undefined}
					action={
						<Button variant="outline" size="sm" onClick={atualizar} disabled={atualizando}>
							<RefreshCw className={cn("mr-2 h-4 w-4", atualizando && "animate-spin")} />
							Atualizar
						</Button>
					}
				>
					{dados.pessoas.length === 0 ? (
						<EmptyState icon={IconeTipo} title="Ninguém por aqui" description={`Quando alguém ${txt.aba.toLowerCase()} outra pessoa, aparece aqui.`} />
					) : (
						<div className="divide-y divide-border">
							{dados.pessoas.map((p) => {
								const maximo = original.avisos.maximo;
								return (
									<div key={p.usuario.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
										<div className="flex min-w-0 flex-1 items-center gap-3">
											<FotoUsuario src={p.usuario.avatar} className="h-9 w-9" />
											<div className="min-w-0">
												<p className="truncate text-sm font-medium">{p.usuario.nome}</p>
												<p className="truncate text-xs text-muted-foreground">
													{p.total_desconexoes} {p.total_desconexoes === 1 ? txt.acao : txt.acoes} · {p.total_punicoes} punição(ões) · último {quando(p.ultimo_aviso)}
												</p>
											</div>
										</div>
										<div className="flex items-center gap-2">
											{original.avisos.ativo && (
												<span
													className={cn(
														"numero border px-2.5 py-1 text-xs",
														p.avisos === 0
															? "border-border text-muted-foreground"
															: p.avisos >= maximo
																? "border-destructive text-destructive"
																: "border-forte text-foreground"
													)}
												>
													{p.avisos}/{maximo} avisos
												</span>
											)}
											{podeEditar && p.avisos > 0 && (
												<Button
													size="sm"
													variant="ghost"
													disabled={zerando === p.usuario.id}
													onClick={() => zerar(p)}
												>
													{zerando === p.usuario.id ? (
														<Loader2 className="mr-2 h-4 w-4 animate-spin" />
													) : (
														<RotateCcw className="mr-2 h-4 w-4" />
													)}
													Zerar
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
		</div>
	);
}
