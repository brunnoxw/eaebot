"use client";

import { useEffect, useMemo, useState } from "react";
import { AtSign, Bot, Eye, Hash, MessageSquareWarning, ShieldCheck, UserX } from "lucide-react";
import { Campo, Carregando, GlassPanel, Section, Segmentos, SettingRow } from "@/components/dash-ui";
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
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { CampoNumero } from "@/components/CampoNumero";

type Acao = "warn" | "mute" | "kick" | "ban";

interface Protecao {
	ativo: boolean;
	bots: {
		isentar_bots: boolean;
		isentar_todos_bots: boolean;
		bots_isentos: string[];
		usuarios_isentos: string[];
		anti_bots_ativado: boolean;
		acao_bot: Acao;
	};
	anti_contas_fakes: { ativo: boolean; idade_minima_conta: number; acao: Acao };
	protecao_chat: {
		anti_spam: { ativo: boolean; max_mensagens: number; tempo_limite: number; acao: Acao; cargo_mute: string; usuarios_mutados: unknown[] };
		anti_mencao: { ativo: boolean; max_mencoes: number; acao: Acao };
	};
	logs: { canal_logs: string; privatizar_bans: boolean };
	[outros: string]: unknown;
}

const ACOES: { id: Acao; label: string }[] = [
	{ id: "warn", label: "Avisar" },
	{ id: "mute", label: "Mutar" },
	{ id: "kick", label: "Expulsar" },
	{ id: "ban", label: "Banir" },
];

function EscolhaAcao({
	valor,
	onChange,
	desabilitado,
	sem = [],
}: {
	valor: Acao;
	onChange: (a: Acao) => void;
	desabilitado?: boolean;
	sem?: Acao[];
}) {
	return <Segmentos opcoes={ACOES.filter((a) => !sem.includes(a.id))} valor={valor} onChange={onChange} disabled={desabilitado} />;
}

function Linha({ children }: { children: React.ReactNode }) {
	return <div className="flex flex-wrap items-center gap-2 border border-border border-t-0 bg-background px-4 py-3 text-sm">{children}</div>;
}

export function AbaMembrosChat() {
	const { toast } = useToast();
	const { can } = useAuth();
	const podeEditar = can("protecao_servidor");
	const [carregando, setCarregando] = useState(true);
	const [salvando, setSalvando] = useState(false);
	const [config, setConfig] = useState<Protecao | null>(null);
	const [original, setOriginal] = useState<Protecao | null>(null);
	const [cargos, setCargos] = useState<CargoOpcao[]>([]);
	const [canais, setCanais] = useState<CanalOpcao[]>([]);
	const [conhecidos, setConhecidos] = useState<UsuarioOpcao[]>([]);

	useEffect(() => {
		Promise.all([api.get("/api/server/protection"), api.get("/api/server/roles"), api.get("/api/server/channels")])
			.then(([p, r, c]) => {
				if (!p?.sucesso) throw new Error(p?.erro || "Falha ao carregar");
				setConfig(p.configuracoes);
				setOriginal(p.configuracoes);
				setConhecidos(p.isentos_info || []);
				setCargos(
					(r?.cargos || []).map((x: any) => ({
						id: x.id,
						nome: x.nome,
						cor: typeof x.cor === "number" ? `#${x.cor.toString(16).padStart(6, "0")}` : x.cor || "#000000",
					}))
				);
				setCanais((c?.canais || []).filter((x: any) => x.tipo === "texto").map((x: any) => ({ id: x.id, nome: x.nome, tipo: 0 })));
			})
			.catch((e: any) => toast({ title: "Erro ao carregar", description: e?.message, variant: "destructive" }))
			.finally(() => setCarregando(false));
	}, []);

	const cargoPorId = useMemo(() => new Map(cargos.map((c) => [c.id, c])), [cargos]);

	if (carregando || !config || !original) {
		return (
			<Carregando />
		);
	}

	const alterado = JSON.stringify(config) !== JSON.stringify(original);
	const set = (p: Partial<Protecao>) => setConfig((c) => (c ? { ...c, ...p } : c));
	const setBots = (p: Partial<Protecao["bots"]>) => set({ bots: { ...config.bots, ...p } });
	const setFakes = (p: Partial<Protecao["anti_contas_fakes"]>) => set({ anti_contas_fakes: { ...config.anti_contas_fakes, ...p } });
	const setSpam = (p: Partial<Protecao["protecao_chat"]["anti_spam"]>) =>
		set({ protecao_chat: { ...config.protecao_chat, anti_spam: { ...config.protecao_chat.anti_spam, ...p } } });
	const setMencao = (p: Partial<Protecao["protecao_chat"]["anti_mencao"]>) =>
		set({ protecao_chat: { ...config.protecao_chat, anti_mencao: { ...config.protecao_chat.anti_mencao, ...p } } });
	const des = !podeEditar;

	const salvar = async () => {
		try {
			setSalvando(true);
			const res = await api.post("/api/server/protection", config);
			if (!res?.sucesso) throw new Error(res?.detalhes?.join?.(" ") || res?.erro || "Falha ao salvar");
			setOriginal(config);
			toast({ title: "Salvo!", description: "A proteção de membros e chat já está usando a nova configuração." });
		} catch (e: any) {
			toast({ title: "Erro ao salvar", description: e?.message, variant: "destructive" });
		} finally {
			setSalvando(false);
		}
	};

	const cargoMute = config.protecao_chat.anti_spam.cargo_mute;

	return (
		<div className={cn("relative space-y-6", alterado && "pb-24")}>
			{podeEditar && <UnsavedChangesAlert show={alterado} onSave={salvar} onDiscard={() => setConfig(original)} loading={salvando} />}
			{!podeEditar && (
				<div className="flex items-center gap-2 border border-forte bg-card px-4 py-3 text-sm text-muted-foreground">
					<Eye className="h-4 w-4 shrink-0" />
					Você pode ver, mas não alterar. Peça a permissão “Proteção do Servidor: Membros & Chat”.
				</div>
			)}

			<SettingRow
				className="bg-card"
				label="Ativar proteção de membros e chat"
				description="Liga as proteções desta aba. Também é o que liga o auto-role."
			>
				<Switch disabled={des} checked={config.ativo} onCheckedChange={(v) => set({ ativo: v })} />
			</SettingRow>

			<div className="grid gap-6 lg:grid-cols-2">
				<Section label="Entrada de membros">
					<GlassPanel title="Quem entra no servidor" icon={UserX} bodyClassName="space-y-3">
						<div>
							<SettingRow label="Anti-bots" description="Bot adicionado por alguém fora da lista de isentos é punido.">
								<Switch disabled={des} checked={config.bots.anti_bots_ativado} onCheckedChange={(v) => setBots({ anti_bots_ativado: v })} />
							</SettingRow>
							{config.bots.anti_bots_ativado && (
								<Linha>
									<span className="text-muted-foreground">Bot não autorizado:</span>
									<EscolhaAcao valor={config.bots.acao_bot} onChange={(a) => setBots({ acao_bot: a })} desabilitado={des} sem={["mute"]} />
								</Linha>
							)}
						</div>
						<div>
							<SettingRow label="Anti contas fakes" description="Contas criadas há pouco tempo são punidas ao entrar.">
								<Switch disabled={des} checked={config.anti_contas_fakes.ativo} onCheckedChange={(v) => setFakes({ ativo: v })} />
							</SettingRow>
							{config.anti_contas_fakes.ativo && (
								<Linha>
									<span className="text-muted-foreground">Conta com menos de</span>
									<CampoNumero
										valor={config.anti_contas_fakes.idade_minima_conta}
										min={1}
										max={365}
										disabled={des}
										className="h-8 w-16 text-center"
										onChange={(v) => setFakes({ idade_minima_conta: v })}
									/>
									<span className="text-muted-foreground">dias:</span>
									<EscolhaAcao valor={config.anti_contas_fakes.acao} onChange={(a) => setFakes({ acao: a })} desabilitado={des} sem={["mute"]} />
								</Linha>
							)}
						</div>
					</GlassPanel>
				</Section>

				<Section label="Chat">
					<GlassPanel title="Mensagens" icon={MessageSquareWarning} bodyClassName="space-y-3">
						<div>
							<SettingRow label="Anti-spam" description="Muitas mensagens em pouco tempo.">
								<Switch disabled={des} checked={config.protecao_chat.anti_spam.ativo} onCheckedChange={(v) => setSpam({ ativo: v })} />
							</SettingRow>
							{config.protecao_chat.anti_spam.ativo && (
								<>
									<Linha>
										<CampoNumero
											valor={config.protecao_chat.anti_spam.max_mensagens}
											min={2}
											max={50}
											disabled={des}
											className="h-8 w-16 text-center"
											onChange={(v) => setSpam({ max_mensagens: v })}
										/>
										<span className="text-muted-foreground">mensagens em</span>
										<CampoNumero
											valor={config.protecao_chat.anti_spam.tempo_limite}
											min={5}
											max={300}
											disabled={des}
											className="h-8 w-16 text-center"
											onChange={(v) => setSpam({ tempo_limite: v })}
										/>
										<span className="text-muted-foreground">segundos:</span>
										<EscolhaAcao valor={config.protecao_chat.anti_spam.acao} onChange={(a) => setSpam({ acao: a })} desabilitado={des} />
									</Linha>
									<Campo caixa className="border-t-0" label="Cargo de mute" ajuda="Dado a quem for mutado pelo anti-spam (sai sozinho depois).">
										{!des && (
											<RolePicker
												cargos={cargos}
												multiplo={false}
												paraDar={false}
												selecionados={cargoMute ? [cargoMute] : []}
												onChange={(ids) => setSpam({ cargo_mute: ids[0] || "" })}
												placeholder="Escolher cargo"
											/>
										)}
										{cargoMute && (
											<RoleChip
												cargo={cargoPorId.get(cargoMute) || { id: cargoMute, nome: "Cargo apagado", cor: "#000000" }}
												onRemove={des ? undefined : () => setSpam({ cargo_mute: "" })}
											/>
										)}
									</Campo>
								</>
							)}
						</div>
						<div>
							<SettingRow label="Anti menção em massa" description="Muitas menções numa mensagem só.">
								<Switch disabled={des} checked={config.protecao_chat.anti_mencao.ativo} onCheckedChange={(v) => setMencao({ ativo: v })} />
							</SettingRow>
							{config.protecao_chat.anti_mencao.ativo && (
								<Linha>
									<AtSign className="h-4 w-4 text-muted-foreground" />
									<span className="text-muted-foreground">Mais de</span>
									<CampoNumero
										valor={config.protecao_chat.anti_mencao.max_mencoes}
										min={1}
										max={20}
										disabled={des}
										className="h-8 w-16 text-center"
										onChange={(v) => setMencao({ max_mencoes: v })}
									/>
									<span className="text-muted-foreground">menções:</span>
									<EscolhaAcao valor={config.protecao_chat.anti_mencao.acao} onChange={(a) => setMencao({ acao: a })} desabilitado={des} />
								</Linha>
							)}
						</div>
					</GlassPanel>
				</Section>
			</div>

			<div className="grid gap-6 lg:grid-cols-2">
				<Section label="Isentos">
					<GlassPanel title="Quem estas proteções ignoram" icon={ShieldCheck} bodyClassName="space-y-3">
						<SettingRow label="Ignorar bots" description="Bots não são punidos pelo anti-spam e afins.">
							<Switch disabled={des} checked={config.bots.isentar_bots} onCheckedChange={(v) => setBots({ isentar_bots: v })} />
						</SettingRow>
						{!des && (
							<UserPicker
								buscarUrl="/api/server/protection/usuarios"
								selecionados={config.bots.usuarios_isentos}
								conhecidos={conhecidos}
								placeholder="Adicionar usuário ou bot isento"
								onChange={(ids, marcados) => {
									setConhecidos((atual) => [...atual.filter((u) => !ids.includes(u.id)), ...marcados]);
									setBots({ usuarios_isentos: ids });
								}}
							/>
						)}
						{config.bots.usuarios_isentos.length > 0 ? (
							<div className="flex flex-wrap gap-1.5">
								{config.bots.usuarios_isentos.map((id) => (
									<UserChip
										key={id}
										usuario={conhecidos.find((u) => u.id === id) || { id, nome: id, avatar: null, bot: false, noServidor: false }}
										onRemove={des ? undefined : () => setBots({ usuarios_isentos: config.bots.usuarios_isentos.filter((u) => u !== id) })}
									/>
								))}
							</div>
						) : (
							<p className="text-sm text-muted-foreground">
								<Bot className="mr-1 inline h-4 w-4" /> Nenhum usuário isento. Bots autorizados entram aqui.
							</p>
						)}
					</GlassPanel>
				</Section>

				<Section label="Logs">
					<GlassPanel title="Canal de logs" description="Onde estas proteções avisam o que fizeram." icon={Hash} bodyClassName="space-y-3">
						{!des && (
							<ChannelPicker
								canais={canais}
								multiplo={false}
								selecionados={config.logs.canal_logs ? [config.logs.canal_logs] : []}
								onChange={(ids) => set({ logs: { ...config.logs, canal_logs: ids[0] || "" } })}
								placeholder="Escolher canal"
							/>
						)}
						{config.logs.canal_logs ? (
							<ChannelChip
								canal={canais.find((c) => c.id === config.logs.canal_logs) || { id: config.logs.canal_logs, nome: "Canal apagado", tipo: 0 }}
								onRemove={des ? undefined : () => set({ logs: { ...config.logs, canal_logs: "" } })}
							/>
						) : (
							<p className="text-sm text-muted-foreground">Sem canal: as proteções funcionam, mas não avisam.</p>
						)}
						<p className="text-xs text-muted-foreground">
							Anti-Nuke, Ações em massa e as outras proteções usam a aba Proteção da página de Logs.
						</p>
					</GlassPanel>
				</Section>
			</div>
		</div>
	);
}
