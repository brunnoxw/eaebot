"use client";
import { PageHeader } from "@/components/PageHeader";
import { Campo, Carregando, GlassPanel, SettingRow, StatTile } from "@/components/dash-ui";
import { ChannelPicker, RolePicker } from "@/components/seletores";
import { UnsavedChangesAlert } from "@/components/UnsavedChangesAlert";
import { Switch } from "@/components/ui/switch";
import { CampoNumero } from "@/components/CampoNumero";
import { Button } from "@/components/ui/button";
import {
	Users,
	Settings,
	Plus,
	Trash2,
	Crown,
	Shield,
	Heart,
	Sparkles,
} from "lucide-react";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
interface Role {
	id: string;
	nome: string;
	name?: string;
	hexColor: string;
	color?: string;
	position: number;
	managed?: boolean;
}
interface Channel {
	id: string;
	nome: string;
	tipo: string;
}
interface Permissao {
	roleID: string;
	max: number;
}
interface TipoPanela {
	ativo: boolean;
	remover_ao_sair?: boolean;
	cargo_principal: string;
	permissoes: Permissao[];
}
interface Config {
	_id: string;
	guildID: string;
	admin: TipoPanela;
	primeira_dama: TipoPanela;
	pd_posse: TipoPanela;
	anti_ban: TipoPanela;
}
interface Estatisticas {
	tipos_ativos: number;
	total_membros_com_cargos: number;
	por_tipo: {
		admin: number;
		primeira_dama: number;
		pd_posse: number;
		anti_ban: number;
	};
}
const TIPOS_PANELA = [
	{
		key: "admin" as const,
		label: "Admin",
		icon: Shield,
		description: "Administradores do servidor",
	},
	{
		key: "primeira_dama" as const,
		label: "Primeira Dama",
		icon: Crown,
		description: "Primeira dama do servidor",
	},
	{
		key: "pd_posse" as const,
		label: "PD Posse",
		icon: Heart,
		description: "PD de posse",
	},
	{
		key: "anti_ban" as const,
		label: "Anti-Ban",
		icon: Sparkles,
		description: "Proteção contra banimento",
	},
];
export default function PanelaPage() {
	const { toast } = useToast();
	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState(false);
	const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
	const [roles, setRoles] = useState<Role[]>([]);
	const [config, setConfig] = useState<Config | null>(null);
	const [estatisticas, setEstatisticas] = useState<Estatisticas | null>(null);
	const [channels, setChannels] = useState<Channel[]>([]);
	const [logsChannel, setLogsChannel] = useState<string>("");
	const [selectedPermissaoRole, setSelectedPermissaoRole] = useState<{
		[key: string]: string;
	}>({});
	const [permissaoMax, setPermissaoMax] = useState<{ [key: string]: number }>(
		{}
	);
	useEffect(() => {
		loadData();
	}, []);
	const loadData = async () => {
		try {
			setLoading(true);
			const [rolesRes, configRes, statsRes, channelsRes, logsRes] =
				await Promise.all([
					api.get("/api/server/roles"),
					api.get("/api/panela/config"),
					api.get("/api/panela/estatisticas"),
					api.get("/api/server/channels"),
					api.get("/api/panela/logs"),
				]);
			if (rolesRes.sucesso || rolesRes.success) {
				const rolesData = rolesRes.cargos || rolesRes.roles || [];
				setRoles(rolesData);
			}
			if (configRes.sucesso) {
				setConfig(configRes.config);
			}
			if (statsRes.sucesso) {
				setEstatisticas(statsRes.estatisticas);
			}
			if (channelsRes.sucesso || channelsRes.success) {
				const channelsData = channelsRes.canais || channelsRes.channels || [];
				setChannels(channelsData.filter((c: Channel) => c.tipo === "texto"));
			}
			if (logsRes.sucesso) {
				setLogsChannel(logsRes.logs_channel || "");
			}
		} catch (error) {
			console.error("Erro ao carregar dados:", error);
			toast({
				title: "Erro",
				description: "Erro ao carregar configurações",
				variant: "destructive",
			});
		} finally {
			setLoading(false);
		}
	};
	const updateTipoPanela = (
		tipo: keyof Config,
		updates: Partial<TipoPanela>
	) => {
		if (config && typeof config[tipo] === "object" && config[tipo] !== null) {
			setConfig({
				...config,
				[tipo]: {
					...(config[tipo] as TipoPanela),
					...updates,
				},
			});
			setHasUnsavedChanges(true);
		}
	};
	const handleSave = async () => {
		if (!config) return;
		try {
			setSaving(true);
			const response = await api.put("/api/panela/config", {
				admin: config.admin,
				primeira_dama: config.primeira_dama,
				pd_posse: config.pd_posse,
				anti_ban: config.anti_ban,
			});
			if (response.sucesso) {
				toast({
					title: "Sucesso",
					description: response.mensagem || "Configurações salvas com sucesso!",
				});
				setHasUnsavedChanges(false);
				await loadData();
			} else {
				throw new Error(response.erro || "Erro ao salvar");
			}
		} catch (error) {
			console.error("Erro ao salvar:", error);
			toast({
				title: "Erro",
				description: "Erro ao salvar configurações",
				variant: "destructive",
			});
		} finally {
			setSaving(false);
		}
	};
	const handleDiscard = async () => {
		await loadData();
		setHasUnsavedChanges(false);
		toast({
			title: "Alterações descartadas",
			description: "As configurações foram recarregadas",
		});
	};
	const handleSaveLogsChannel = async () => {
		try {
			const response = await api.put("/api/panela/logs", {
				logs_channel: logsChannel,
			});
			if (response.sucesso) {
				toast({
					title: "Sucesso",
					description: "Canal de logs atualizado com sucesso!",
				});
			} else {
				throw new Error(response.erro || "Erro ao salvar");
			}
		} catch (error) {
			console.error("Erro ao salvar canal de logs:", error);
			toast({
				title: "Erro",
				description: "Erro ao salvar canal de logs",
				variant: "destructive",
			});
		}
	};
	const adicionarPermissao = (tipoKey: keyof Config) => {
		if (!config) return;
		const roleID = selectedPermissaoRole[tipoKey];
		const max = permissaoMax[tipoKey];
		if (!roleID || max === undefined || max <= 0) {
			toast({
				title: "Atenção",
				description: "Selecione um cargo e defina uma quantidade válida",
				variant: "destructive",
			});
			return;
		}
		const tipoPanela = config[tipoKey] as TipoPanela;
		if (tipoPanela.permissoes.find((p) => p.roleID === roleID)) {
			toast({
				title: "Atenção",
				description: "Esta permissão já existe",
				variant: "destructive",
			});
			return;
		}
		updateTipoPanela(tipoKey, {
			permissoes: [...tipoPanela.permissoes, { roleID, max }],
		});
		setSelectedPermissaoRole({ ...selectedPermissaoRole, [tipoKey]: "" });
		setPermissaoMax({ ...permissaoMax, [tipoKey]: 0 });

		toast({
			title: "Sucesso",
			description: "Permissão adicionada",
		});
	};
	const removerPermissao = (tipoKey: keyof Config, roleID: string) => {
		if (!config) return;
		const tipoPanela = config[tipoKey] as TipoPanela;
		updateTipoPanela(tipoKey, {
			permissoes: tipoPanela.permissoes.filter((p) => p.roleID !== roleID),
		});
		toast({
			title: "Sucesso",
			description: "Permissão removida",
		});
	};
	const getRoleById = (id: string) => roles.find((r) => r.id === id);
	const getRoleName = (role: Role | undefined) => {
		if (!role) return "Cargo não encontrado";
		return role.nome || role.name || "Sem nome";
	};
	const getRoleColor = (role: Role | undefined) => {
		if (!role) return "#99AAB5";
		return role.hexColor || role.color || "#99AAB5";
	};
	const roleOptions = roles
		.filter((role) => !role.managed && getRoleName(role) !== "@everyone")
		.map((role) => ({
			id: role.id,
			nome: getRoleName(role),
			cor: getRoleColor(role),
		}));
	if (loading) {
		return (
			<div className="space-y-6 p-4 md:p-6">
				<PageHeader
					eyebrow="Membros"
					title="Sistema de Panela"
					description="Configure os cargos que podem ser distribuídos pelos membros da panela."
					icon={Crown}
				/>
				<Carregando />
			</div>
		);
	}
	return (
		<div className={cn("space-y-6 p-4 md:p-6", hasUnsavedChanges && "pb-24")}>
			<PageHeader
				eyebrow="Membros"
				title="Sistema de Panela"
				description="Configure os cargos que podem ser distribuídos pelos membros da panela."
				icon={Crown}
			/>
			<UnsavedChangesAlert
				show={hasUnsavedChanges}
				onSave={handleSave}
				onDiscard={handleDiscard}
				loading={saving}
			/>
			{estatisticas && (
				<div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
					<StatTile icon={Settings} label="Tipos ativos" value={estatisticas.tipos_ativos} />
					<StatTile icon={Users} label="Cargos distribuídos" value={estatisticas.total_membros_com_cargos} />
					<StatTile icon={Shield} label="Admin" value={estatisticas.por_tipo.admin} />
					<StatTile icon={Users} label="Primeira-dama" value={estatisticas.por_tipo.primeira_dama} />
					<StatTile icon={Users} label="PD posse" value={estatisticas.por_tipo.pd_posse} />
					<StatTile icon={Shield} label="Anti-ban" value={estatisticas.por_tipo.anti_ban} tone="muted" />
				</div>
			)}
			<GlassPanel
				title="Canal de logs"
				description="Cada cargo dado ou tirado pela panela aparece aqui."
				icon={Settings}
			>
				<div className="space-y-2">
					<div className="flex flex-col gap-2 sm:flex-row">
						<ChannelPicker
							canais={channels.map((channel) => ({ id: channel.id, nome: channel.nome }))}
							multiplo={false}
							selecionados={logsChannel ? [logsChannel] : []}
							onChange={(ids) => setLogsChannel(ids[0] || "")}
							placeholder="Selecione um canal..."
						/>
						<Button onClick={handleSaveLogsChannel} className="sm:h-11">
							Salvar
						</Button>
					</div>
					<p className="text-xs text-muted-foreground">
						{logsChannel
							? `Canal atual: #${channels.find((c) => c.id === logsChannel)?.nome || "não encontrado"}`
							: "Nenhum canal configurado"}
					</p>
				</div>
			</GlassPanel>
			{TIPOS_PANELA.map((tipo) => {
				const tipoPanela = config?.[tipo.key] as TipoPanela | undefined;
				if (!tipoPanela) return null;
				const Icon = tipo.icon;
				return (
					<GlassPanel
						key={tipo.key}
						title={tipo.label}
						description={tipo.description}
						icon={Icon}
					>
						<div className="space-y-3">
							<SettingRow label="Ativar tipo" description={`Libera a panela de ${tipo.label}.`}>
								<Switch
									checked={tipoPanela.ativo}
									onCheckedChange={(checked) =>
										updateTipoPanela(tipo.key, { ativo: checked })
									}
								/>
							</SettingRow>
							{tipoPanela.ativo && (
								<>
									<Campo caixa label="Cargo principal" ajuda="É o cargo que a panela dá aos membros.">
										<RolePicker
											cargos={roleOptions}
											selecionados={tipoPanela.cargo_principal ? [tipoPanela.cargo_principal] : []}
											onChange={(ids) => updateTipoPanela(tipo.key, { cargo_principal: ids[0] || "" })}
											multiplo={false}
											paraDar={false}
											placeholder="Selecione o cargo principal..."
										/>
									</Campo>
									<SettingRow label="Remover quando quem deu sair" description="Se quem deu o cargo sair do servidor, quem recebeu perde o cargo.">
										<Switch
											checked={tipoPanela.remover_ao_sair ?? tipo.key !== "admin"}
											onCheckedChange={(checked) => updateTipoPanela(tipo.key, { remover_ao_sair: checked })}
										/>
									</SettingRow>
									<Campo caixa label="Permissões" ajuda="Quais cargos podem dar o cargo principal e para quantas pessoas.">
										<div className="flex flex-wrap gap-2">
											<RolePicker
												cargos={roleOptions.filter(
													(role) =>
														role.id !== tipoPanela.cargo_principal &&
														!tipoPanela.permissoes.some((permissao) => permissao.roleID === role.id)
												)}
												selecionados={selectedPermissaoRole[tipo.key] ? [selectedPermissaoRole[tipo.key]] : []}
												onChange={(ids) =>
													setSelectedPermissaoRole((prev) => ({ ...prev, [tipo.key]: ids[0] || "" }))
												}
												multiplo={false}
												paraDar={false}
												placeholder="Selecione um cargo..."
												className="min-w-[200px] flex-1"
											/>
											<CampoNumero
												rotulo="Máximo de pessoas"
												className="h-11 w-32"
												min={0}
												max={1000}
												valor={permissaoMax[tipo.key] || 0}
												onChange={(n) => setPermissaoMax({ ...permissaoMax, [tipo.key]: n })}
											/>
											<Button
												onClick={() => adicionarPermissao(tipo.key)}
												size="icon"
												className="h-11 w-11"
												aria-label="Adicionar permissão"
											>
												<Plus className="h-4 w-4" />
											</Button>
										</div>
										{tipoPanela.permissoes.length > 0 && (
											<ul className="divide-y divide-border border border-border">
												{tipoPanela.permissoes.map((permissao) => {
													const role = getRoleById(permissao.roleID);
													return (
														<li key={permissao.roleID} className="flex items-center gap-3 px-3 py-2">
															<span
																className="h-2.5 w-2.5 shrink-0"
																style={{
																	backgroundColor: getRoleColor(role),
																}}
															/>
															<span className="min-w-0 flex-1 truncate text-sm font-medium">{getRoleName(role)}</span>
															<span className="shrink-0 text-xs text-muted-foreground">
																máximo <span className="numero text-foreground">{permissao.max}</span>
															</span>
															<Button
																variant="ghost"
																size="icon"
																className="h-8 w-8 text-muted-foreground hover:text-destructive"
																aria-label={`Remover ${getRoleName(role)}`}
																onClick={() =>
																	removerPermissao(
																		tipo.key,
																		permissao.roleID
																	)
																}
															>
																<Trash2 className="h-4 w-4" />
															</Button>
														</li>
													);
												})}
											</ul>
										)}
									</Campo>
								</>
							)}
						</div>
					</GlassPanel>
				);
			})}
		</div>
	);
}
