"use client";

import { useEffect, useMemo, useState } from "react";
import {
	Ban,
	Eye,
	Gavel,
	History,
	RefreshCw,
	RotateCcw,
	ShieldCheck,
	Timer,
	UserMinus,
	UserX,
	Users,
	Zap,
	type LucideIcon
} from "lucide-react";
import { EmptyState, GlassPanel, Section, SettingRow, Carregando } from "@/components/dash-ui";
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

type Tipo = "ban" | "kick" | "castigo";
type Punicao = "nenhuma" | "remover_cargos" | "castigo" | "expulsar" | "banir";

interface Regra {
	ativo: boolean;
	limite: number;
	janela_segundos: number;
	desfazer?: boolean;
}

interface Config {
	ativo: boolean;
	ban: Regra;
	kick: Regra;
	castigo: Regra;
	punicao: { tipo: Punicao; castigo_minutos: number };
	whitelist: { usuarios: string[]; cargos: string[] };
}

interface Disparo {
	quando: string;
	tipo: Tipo;
	executorId: string;
	executor: UsuarioOpcao | null;
	quantidade: number;
	janela: number;
	resultado: string;
}

interface Resposta {
	config: Config;
	cargos: CargoOpcao[];
	usuarios: UsuarioOpcao[];
	historico: Disparo[];
}

const TIPOS: { tipo: Tipo; titulo: string; acao: string; icone: LucideIcon; desfazer: string | null }[] = [
	{ tipo: "ban", titulo: "Ban em massa", acao: "bans", icone: Ban, desfazer: "Desbanir quem foi banido" },
	{ tipo: "kick", titulo: "Kick em massa", acao: "kicks", icone: UserX, desfazer: null },
	{ tipo: "castigo", titulo: "Castigo em massa", acao: "castigos", icone: Timer, desfazer: "Tirar os castigos aplicados" },
];

const PUNICOES: { tipo: Punicao; label: string; icone: LucideIcon }[] = [
	{ tipo: "remover_cargos", label: "Remover cargos", icone: UserMinus },
	{ tipo: "castigo", label: "Castigo", icone: Timer },
	{ tipo: "expulsar", label: "Expulsar", icone: UserX },
	{ tipo: "banir", label: "Banir", icone: Ban },
	{ tipo: "nenhuma", label: "Só desfazer", icone: RotateCcw },
];

function quando(data: string) {
	const min = Math.floor((Date.now() - new Date(data).getTime()) / 60000);
	if (min < 1) return "agora";
	if (min < 60) return `há ${min} min`;
	return min < 1440 ? `há ${Math.floor(min / 60)}h` : `há ${Math.floor(min / 1440)}d`;
}

export function AbaAcoesMassa() {
	const { toast } = useToast();
	const { can } = useAuth();
	const podeEditar = can("acoes_massa_configurar");
	const [carregando, setCarregando] = useState(true);
	const [salvando, setSalvando] = useState(false);
	const [atualizando, setAtualizando] = useState(false);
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
		const res = await api.get("/api/acoes-massa/config");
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
	const set = (p: Partial<Config>) => setConfig((c) => (c ? { ...c, ...p } : c));
	const setRegra = (t: Tipo, p: Partial<Regra>) => set({ [t]: { ...config[t], ...p } } as Partial<Config>);

	const salvar = async () => {
		try {
			setSalvando(true);
			const res = await api.put("/api/acoes-massa/config", config);
			if (!res?.sucesso) throw new Error(res?.erro || "Falha ao salvar");
			aplicar(res);
			toast({ title: "Salvo!", description: "As Ações em massa já estão usando a nova configuração." });
		} catch (e: any) {
			toast({ title: "Erro ao salvar", description: e?.message, variant: "destructive" });
		} finally {
			setSalvando(false);
		}
	};

	return (
		<div className={cn("relative space-y-6", alterado && "pb-24")}>
			{podeEditar && <UnsavedChangesAlert show={alterado} onSave={salvar} onDiscard={() => setConfig(original)} loading={salvando} />}
			{!podeEditar && (
				<div className="flex items-center gap-2 border border-forte bg-card px-4 py-3 text-sm text-muted-foreground">
					<Eye className="h-4 w-4 shrink-0" />
					Você pode ver, mas não alterar. Peça a permissão “Ações em Massa: Configurar”.
				</div>
			)}

			<SettingRow
				className="bg-card"
				label="Ativar proteção contra ações em massa"
				description="Quem banir, expulsar ou castigar muita gente em pouco tempo é punido e o bot desfaz o que der."
			>
				<Switch disabled={!podeEditar} checked={config.ativo} onCheckedChange={(v) => set({ ativo: v })} />
			</SettingRow>

			<Section label="Limites">
				<div className="grid gap-4 lg:grid-cols-3">
					{TIPOS.map(({ tipo, titulo, acao, icone: Icone, desfazer }) => {
						const regra = config[tipo];
						return (
							<GlassPanel
								key={tipo}
								title={titulo}
								icon={Icone}
								action={
									<Switch disabled={!podeEditar} checked={regra.ativo} onCheckedChange={(v) => setRegra(tipo, { ativo: v })} />
								}
								bodyClassName={cn("space-y-3", !regra.ativo && "opacity-60")}
							>
								<div className="flex flex-wrap items-center gap-2 text-sm">
									<span className="text-muted-foreground">Dispara com</span>
									<CampoNumero
										valor={regra.limite}
										min={1}
										max={100}
										disabled={!podeEditar || !regra.ativo}
										className="h-9 w-16 text-center"
										onChange={(v) => setRegra(tipo, { limite: v })}
									/>
									<span className="text-muted-foreground">{acao} em</span>
									<CampoNumero
										valor={regra.janela_segundos}
										min={5}
										max={3600}
										disabled={!podeEditar || !regra.ativo}
										className="h-9 w-20 text-center"
										onChange={(v) => setRegra(tipo, { janela_segundos: v })}
									/>
									<span className="text-muted-foreground">segundos</span>
								</div>
								{desfazer ? (
									<label className="flex items-center justify-between gap-3 border-t border-border pt-3 text-sm">
										{desfazer}
										<Switch
											disabled={!podeEditar || !regra.ativo}
											checked={regra.desfazer !== false}
											onCheckedChange={(v) => setRegra(tipo, { desfazer: v })}
										/>
									</label>
								) : (
									<p className="border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">
										O Discord não deixa desfazer um kick: o bot só pune quem fez.
									</p>
								)}
							</GlassPanel>
						);
					})}
				</div>
			</Section>

			<div className="grid gap-6 lg:grid-cols-2">
				<Section label="Punição">
					<GlassPanel title="O que acontece com o autor" description="Aplicada uma vez por ataque." icon={Gavel} bodyClassName="space-y-3">
						<div role="radiogroup" className="grid grid-cols-2 gap-px sm:grid-cols-3">
							{PUNICOES.map((p) => {
								const ativo = config.punicao.tipo === p.tipo;
								return (
									<button
										key={p.tipo}
										type="button"
										role="radio"
										aria-checked={ativo}
										disabled={!podeEditar}
										onClick={() => set({ punicao: { ...config.punicao, tipo: p.tipo } })}
										className={cn(
											"flex flex-col items-center gap-1.5 border p-3 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60",
											ativo ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:border-forte hover:text-foreground"
										)}
									>
										<p.icone className="h-4 w-4" />
										{p.label}
									</button>
								);
							})}
						</div>
						{config.punicao.tipo === "castigo" && (
							<div className="flex items-center gap-2">
								<CampoNumero
									valor={config.punicao.castigo_minutos}
									min={1}
									max={40320}
									disabled={!podeEditar}
									className="h-9 w-24"
									onChange={(v) => set({ punicao: { ...config.punicao, castigo_minutos: v } })}
								/>
								<span className="text-xs text-muted-foreground">minutos de castigo</span>
							</div>
						)}
						<p className="text-xs text-muted-foreground">
							Depois de disparar, por 1 minuto tudo o que a pessoa continuar fazendo também é desfeito na hora.
						</p>
					</GlassPanel>
				</Section>

				<Section label="Quem pode">
					<GlassPanel
						title="Whitelist"
						description="Podem banir/expulsar/castigar em sequência. O dono e o bot já estão liberados; outros bots contam."
						icon={ShieldCheck}
						bodyClassName="space-y-3"
					>
						{podeEditar && (
							<UserPicker
								buscarUrl="/api/acoes-massa/usuarios"
								selecionados={config.whitelist.usuarios}
								conhecidos={conhecidos}
								placeholder="Adicionar usuário ou bot"
								onChange={(ids, marcados) => {
									setConhecidos((atual) => [...atual.filter((u) => !ids.includes(u.id)), ...marcados]);
									set({ whitelist: { ...config.whitelist, usuarios: ids } });
								}}
							/>
						)}
						{config.whitelist.usuarios.length > 0 && (
							<div className="flex flex-wrap gap-1.5">
								{config.whitelist.usuarios.map((id) => (
									<UserChip
										key={id}
										usuario={conhecidos.find((u) => u.id === id) || { id, nome: id, avatar: null, bot: false, noServidor: false }}
										onRemove={
											podeEditar
												? () => set({ whitelist: { ...config.whitelist, usuarios: config.whitelist.usuarios.filter((u) => u !== id) } })
												: undefined
										}
									/>
								))}
							</div>
						)}
						{podeEditar && (
							<RolePicker
								cargos={dados.cargos}
								paraDar={false}
								selecionados={config.whitelist.cargos}
								onChange={(ids) => set({ whitelist: { ...config.whitelist, cargos: ids } })}
								placeholder="Adicionar cargo"
							/>
						)}
						{config.whitelist.cargos.length > 0 && (
							<div className="flex flex-wrap gap-1.5">
								{config.whitelist.cargos.map((id) => (
									<RoleChip
										key={id}
										cargo={cargoPorId.get(id) || { id, nome: "Cargo apagado", cor: "#000000" }}
										onRemove={
											podeEditar
												? () => set({ whitelist: { ...config.whitelist, cargos: config.whitelist.cargos.filter((c) => c !== id) } })
												: undefined
										}
									/>
								))}
							</div>
						)}
						{config.whitelist.usuarios.length === 0 && config.whitelist.cargos.length === 0 && (
							<p className="text-sm text-muted-foreground">
								<Users className="mr-1 inline h-4 w-4" /> Ninguém além do dono e do bot.
							</p>
						)}
					</GlassPanel>
				</Section>
			</div>

			<Section label="Atividade">
				<GlassPanel
					title="Disparos recentes"
					description="Desde que o bot ligou. O histórico completo fica no canal de logs."
					icon={History}
					bodyClassName={dados.historico.length ? "p-0" : undefined}
					action={
						<Button
							variant="outline"
							size="sm"
							disabled={atualizando}
							onClick={async () => {
								setAtualizando(true);
								await carregar(false).catch(() => {});
								setAtualizando(false);
							}}
						>
							<RefreshCw className={cn("mr-2 h-4 w-4", atualizando && "animate-spin")} />
							Atualizar
						</Button>
					}
				>
					{dados.historico.length === 0 ? (
						<EmptyState icon={Zap} title="Nenhum disparo" description="Quando alguém passar de um limite, aparece aqui." />
					) : (
						<div className="divide-y divide-border">
							{dados.historico.map((h, i) => {
								const info = TIPOS.find((t) => t.tipo === h.tipo);
								const Icone = info?.icone || Zap;
								return (
									<div key={`${h.quando}-${i}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3">
										<span className="flex h-8 w-8 shrink-0 items-center justify-center border border-border text-muted-foreground">
											<Icone className="h-4 w-4" />
										</span>
										<div className="min-w-0 flex-1">
											<p className="truncate text-sm font-medium">
												{info?.titulo}: {h.executor?.nome || h.executorId}
											</p>
											<p className="truncate text-xs text-muted-foreground">
												<span className="numero text-foreground">{h.quantidade}</span> {info?.acao} em <span className="numero text-foreground">{h.janela}s</span> · {h.resultado}
											</p>
										</div>
										<span className="font-mono text-xs text-muted-foreground">{quando(h.quando)}</span>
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
