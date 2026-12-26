"use client";

import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { PageHeader } from "@/components/PageHeader";
import { UnsavedChangesAlert } from "@/components/UnsavedChangesAlert";
import { Campo, Carregando, GlassPanel, Section, SettingRow, StatTile, StatusPill } from "@/components/dash-ui";
import { ChannelPicker, RoleChip, RolePicker } from "@/components/seletores";
import {
	UserCheck,
	Users,
	Settings,
	Plus,
	Sparkles,
	Rocket,
	Hash,
	type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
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

interface AutoroleConfig {
	_id: string;
	guildID: string;
	config: {
		ativo: boolean;
		removerCargosAntigos: boolean;
		canalLogs: string;
		regras: {
			novo_membro: {
				ativo: boolean;
				cargos: string[];
			};
			boost_server: {
				ativo: boolean;
				cargos: string[];
			};
		};
	};
}

export default function AutorolePage() {
	const { toast } = useToast();
	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState(false);
	const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
	const [roles, setRoles] = useState<Role[]>([]);
	const [channels, setChannels] = useState<Channel[]>([]);
	const [config, setConfig] = useState<AutoroleConfig | null>(null);
	const [selectedRoleNovoMembro, setSelectedRoleNovoMembro] = useState("");
	const [selectedRoleBoost, setSelectedRoleBoost] = useState("");

	useEffect(() => {
		fetchData();
	}, []);

	const fetchData = async () => {
		try {
			setLoading(true);
			const [rolesRes, channelsRes, configRes] = await Promise.all([
				api.get("/api/server/roles"),
				api.get("/api/server/channels"),
				api.get("/api/autorole/config"),
			]);

			if (rolesRes.sucesso || rolesRes.success) {
				const cargosData =
					rolesRes.roles || rolesRes.cargos || rolesRes.data || [];
				const cargosFormatados = cargosData.map((cargo: any) => ({
					id: cargo.id,
					nome: cargo.nome || cargo.name,
					name: cargo.name || cargo.nome,
					hexColor: cargo.hexColor || cargo.color,
					color: cargo.color || cargo.hexColor,
					position: cargo.position,
					managed: cargo.managed,
				}));
				setRoles(cargosFormatados);
			}

			if (channelsRes.sucesso || channelsRes.success) {
				const canaisData = channelsRes.canais || channelsRes.data || [];
				const canaisFormatados = canaisData
					.filter(
						(canal: Channel) =>
							canal.tipo === "texto" || canal.tipo === "anuncio"
					)
					.map((canal: Channel) => ({
						id: canal.id,
						nome: canal.nome,
						tipo: canal.tipo,
					}));
				setChannels(canaisFormatados);
			}

			if (configRes.sucesso) {
				setConfig(configRes.config);
				setHasUnsavedChanges(false);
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

	const handleSaveConfig = async () => {
		if (!config) return;

		try {
			setSaving(true);

			await api.put("/api/autorole/config", {
				ativo: config.config.ativo,
				removerCargosAntigos: config.config.removerCargosAntigos,
				canalLogs: config.config.canalLogs,
			});

			await api.put("/api/autorole/regra/novo_membro", {
				ativo: config.config.regras.novo_membro.ativo,
				cargos: config.config.regras.novo_membro.cargos,
			});

			await api.put("/api/autorole/regra/boost_server", {
				ativo: config.config.regras.boost_server.ativo,
				cargos: config.config.regras.boost_server.cargos,
			});

			setHasUnsavedChanges(false);
			toast({
				title: "Salvo!",
				description: "Todas as configurações foram salvas com sucesso!",
			});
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
		await fetchData();
		setHasUnsavedChanges(false);
		toast({
			title: "Alterações descartadas",
			description: "As configurações foram recarregadas",
		});
	};

	const handleToggleRegra = async (
		tipo: "novo_membro" | "boost_server",
		ativo: boolean
	) => {
		if (!config) return;
		setConfig({
			...config,
			config: {
				...config.config,
				regras: {
					...config.config.regras,
					[tipo]: {
						...config.config.regras[tipo],
						ativo,
					},
				},
			},
		});
		setHasUnsavedChanges(true);
	};

	const handleAddCargo = async (
		tipo: "novo_membro" | "boost_server",
		cargoID: string
	) => {
		if (!cargoID || !config) return;

		const novosCargos = [...config.config.regras[tipo].cargos, cargoID];
		setConfig({
			...config,
			config: {
				...config.config,
				regras: {
					...config.config.regras,
					[tipo]: {
						...config.config.regras[tipo],
						cargos: novosCargos,
					},
				},
			},
		});

		if (tipo === "novo_membro") {
			setSelectedRoleNovoMembro("");
		} else {
			setSelectedRoleBoost("");
		}

		setHasUnsavedChanges(true);

		toast({
			title: "Cargo adicionado",
			description: "Lembre-se de salvar as alterações",
		});
	};

	const handleRemoveCargo = async (
		tipo: "novo_membro" | "boost_server",
		cargoID: string
	) => {
		if (!config) return;

		const novosCargos = config.config.regras[tipo].cargos.filter(
			(id) => id !== cargoID
		);
		setConfig({
			...config,
			config: {
				...config.config,
				regras: {
					...config.config.regras,
					[tipo]: {
						...config.config.regras[tipo],
						cargos: novosCargos,
					},
				},
			},
		});

		setHasUnsavedChanges(true);

		toast({
			title: "Cargo removido",
			description: "Lembre-se de salvar as alterações",
		});
	};

	const getRoleName = (roleId: string) => {
		const role = roles.find((r) => r.id === roleId);
		return role ? role.nome || role.name || "Cargo desconhecido" : "Cargo desconhecido";
	};

	const getRoleColor = (roleId: string) => {
		const role = roles.find((r) => r.id === roleId);
		return role?.hexColor || role?.color || "#99aab5";
	};

	const renderRule = (opts: {
		tipo: "novo_membro" | "boost_server";
		title: string;
		description: string;
		icon: LucideIcon;
		selected: string;
		setSelected: (v: string) => void;
	}) => {
		const regra = config?.config.regras[opts.tipo];
		const cargos = regra?.cargos ?? [];
		return (
			<GlassPanel
				title={opts.title}
				description={opts.description}
				icon={opts.icon}
				action={
					<Switch
						checked={regra?.ativo}
						onCheckedChange={(checked) => handleToggleRegra(opts.tipo, checked)}
					/>
				}
			>
				<div
					className={cn(
						"space-y-4 transition-opacity",
						!regra?.ativo && "opacity-60"
					)}
				>
					<div className="flex flex-col gap-2 sm:flex-row">
						<RolePicker
							cargos={roles
								.filter((role) => !role.managed && (role.name || role.nome) !== "@everyone")
								.sort((a, b) => b.position - a.position)
								.map((role) => ({
									id: role.id,
									nome: role.nome || role.name || "",
									cor: role.hexColor || role.color || "#99aab5",
								}))}
							selecionados={opts.selected ? [opts.selected] : []}
							onChange={(ids) => opts.setSelected(ids[0] || "")}
							multiplo={false}
							paraDar={false}
							excluir={cargos}
							placeholder="Selecione um cargo..."
							className="flex-1"
						/>
						<Button
							onClick={() => handleAddCargo(opts.tipo, opts.selected)}
							disabled={!opts.selected}
						>
							<Plus className="mr-2 h-4 w-4" />
							Adicionar
						</Button>
					</div>

					<div>
						<p className="mb-2 rotulo text-muted-foreground">
							Cargos atribuídos ({cargos.length})
						</p>
						{cargos.length > 0 ? (
							<div className="flex flex-wrap gap-1.5">
								{cargos.map((cargoId) => (
									<RoleChip
										key={cargoId}
										cargo={{
											id: cargoId,
											nome: getRoleName(cargoId),
											cor: getRoleColor(cargoId),
										}}
										onRemove={() => handleRemoveCargo(opts.tipo, cargoId)}
									/>
								))}
							</div>
						) : (
							<p className="text-sm text-muted-foreground">Nenhum cargo ainda.</p>
						)}
					</div>
				</div>
			</GlassPanel>
		);
	};

	const cabecalho = (ativo?: boolean) => (
		<PageHeader
			eyebrow="Membros"
			title="Autorole"
			description="Dá cargos sozinho a quem entra e a quem impulsiona o servidor."
			icon={UserCheck}
			actions={ativo === undefined ? undefined : <StatusPill active={ativo} activeLabel="Sistema ativo" inactiveLabel="Sistema inativo" />}
		/>
	);

	if (loading) {
		return (
			<div className="space-y-6 p-4 md:p-6">
				{cabecalho()}
				<Carregando />
			</div>
		);
	}

	const totalRegras = [
		config?.config.regras.novo_membro.ativo,
		config?.config.regras.boost_server.ativo,
	].filter(Boolean).length;
	const totalCargos =
		(config?.config.regras.novo_membro.cargos.length || 0) +
		(config?.config.regras.boost_server.cargos.length || 0);

	return (
		<div className={cn("space-y-6 p-4 md:p-6", hasUnsavedChanges && "pb-28")}>
			{cabecalho(!!config?.config.ativo)}

			<UnsavedChangesAlert
				show={hasUnsavedChanges}
				onSave={handleSaveConfig}
				onDiscard={handleDiscard}
				loading={saving}
			/>

			<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
				<StatTile icon={Settings} label="Regras ativas" value={totalRegras} />
				<StatTile icon={Users} label="Cargos" value={totalCargos} />
				<StatTile icon={Hash} label="Canais" value={channels.length} />
				<StatTile
					icon={UserCheck}
					label="Status"
					value={
						<span
							className={cn(
								"text-base",
								config?.config.ativo ? "text-foreground" : "text-muted-foreground"
							)}
						>
							{config?.config.ativo ? "Online" : "Offline"}
						</span>
					}
				/>
			</div>

			<Section label="Geral">
				<GlassPanel
					title="Configurações gerais"
					description="Vale para todas as regras."
					icon={Settings}
				>
					<div className="grid gap-3 md:grid-cols-2">
						<SettingRow
							label="Ativar autorole"
							description="Dá os cargos das regras abaixo."
						>
							<Switch
								checked={config?.config.ativo}
								onCheckedChange={(checked) => {
									setConfig(
										config
											? {
													...config,
													config: { ...config.config, ativo: checked },
												}
											: null
									);
									setHasUnsavedChanges(true);
								}}
							/>
						</SettingRow>

						<SettingRow
							label="Remover cargos antigos"
							description="Tira os cargos anteriores ao dar os novos."
						>
							<Switch
								checked={config?.config.removerCargosAntigos}
								onCheckedChange={(checked) => {
									setConfig(
										config
											? {
													...config,
													config: {
														...config.config,
														removerCargosAntigos: checked,
													},
												}
											: null
									);
									setHasUnsavedChanges(true);
								}}
							/>
						</SettingRow>

						<Campo caixa className="md:col-span-2" label="Canal de logs" ajuda="Onde cada cargo dado fica registrado.">
							<ChannelPicker
								canais={channels.map((canal) => ({
									id: canal.id,
									nome: canal.nome,
									tipo: canal.tipo === "anuncio" ? 5 : 0,
								}))}
								multiplo={false}
								selecionados={config?.config.canalLogs ? [config.config.canalLogs] : []}
								onChange={(ids) => {
									if (!config) return;
									setConfig({
										...config,
										config: { ...config.config, canalLogs: ids[0] || "" },
									});
									setHasUnsavedChanges(true);
								}}
								placeholder="Selecione um canal..."
							/>
						</Campo>
					</div>
				</GlassPanel>
			</Section>

			<Section label="Regras de atribuição">
				<div className="grid gap-6 lg:grid-cols-2">
					{renderRule({
						tipo: "novo_membro",
						title: "Novo membro",
						description: "Cargos dados a quem entra no servidor.",
						icon: Sparkles,
						selected: selectedRoleNovoMembro,
						setSelected: setSelectedRoleNovoMembro,
					})}
					{renderRule({
						tipo: "boost_server",
						title: "Boost no servidor",
						description: "Cargos dados a quem impulsiona o servidor.",
						icon: Rocket,
						selected: selectedRoleBoost,
						setSelected: setSelectedRoleBoost,
					})}
				</div>
			</Section>
		</div>
	);
}
