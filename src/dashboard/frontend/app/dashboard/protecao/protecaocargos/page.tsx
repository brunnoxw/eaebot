"use client";
import { PageHeader } from "@/components/PageHeader";
import { Campo, Carregando, GlassPanel, Opcoes, SettingRow, StatusPill } from "@/components/dash-ui";
import { Etiqueta } from "@/components/marca/Rotulo";
import { RoleChip, RolePicker, type CargoOpcao } from "@/components/seletores";
import { UserChip, UserPicker, type UsuarioOpcao } from "@/components/UserPicker";
import { SeletorTempo, duracao, minutosDosAvisos } from "@/components/SeletorTempo";
import { UnsavedChangesAlert } from "@/components/UnsavedChangesAlert";
import { Label } from "@/components/ui/label";
import { NumberInput } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
	Command,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
} from "@/components/ui/command";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import {
	Shield,
	Check,
	ChevronsUpDown,
	Plus,
	Trash2,
	AlertCircle,
	Settings,
	Bot,
} from "lucide-react";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
interface Role {
	id: string;
	nome: string;
	name?: string;
	cor: number;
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
interface CargoConfigurado {
	cargoID: string;
	pode_adicionar: string[];
}
interface AvisosConfig {
	ativo: boolean;
	maximo: number;
	expira_minutos: number;
}
const AVISOS_PADRAO: AvisosConfig = { ativo: true, maximo: 3, expira_minutos: 10080 };
const lerAvisos = (avisos?: (Partial<AvisosConfig> & { expira_dias?: number }) | null): AvisosConfig => ({
	ativo: avisos?.ativo ?? AVISOS_PADRAO.ativo,
	maximo: avisos?.maximo ?? AVISOS_PADRAO.maximo,
	expira_minutos: minutosDosAvisos(avisos),
});
type ModoPunicao = "todos_exceto" | "selecionados";
interface PunicaoCargos {
	modo: ModoPunicao;
	cargos: string[];
}
const PUNICAO_PADRAO: PunicaoCargos = { modo: "todos_exceto", cargos: [] };
const lerPunicao = (punicao?: Partial<PunicaoCargos> | null): PunicaoCargos => ({
	modo: punicao?.modo === "selecionados" ? "selecionados" : "todos_exceto",
	cargos: Array.isArray(punicao?.cargos) ? punicao.cargos : [],
});
const MODOS_PUNICAO: { id: ModoPunicao; titulo: string; descricao: string }[] = [
	{
		id: "todos_exceto",
		titulo: "Todos, exceto alguns",
		descricao: "Tira todos os cargos do autor, menos os escolhidos abaixo.",
	},
	{
		id: "selecionados",
		titulo: "Só os escolhidos",
		descricao: "Tira do autor apenas os cargos escolhidos abaixo.",
	},
];
interface Config {
	ativo: boolean;
	canal_logs: string | null;
	remover_cargos_autor: boolean;
	avisos: AvisosConfig;
	punicao_cargos: PunicaoCargos;
	isentos: string[];
	cargos_admin: string[];
	cargos_protegidos: string[];
	cargos_configurados: CargoConfigurado[];
}
export default function ProtecaoCargosPage() {
	const { toast } = useToast();
	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState(false);
	const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
	const [roles, setRoles] = useState<Role[]>([]);
	const [channels, setChannels] = useState<Channel[]>([]);
	const [cargosPunicao, setCargosPunicao] = useState<CargoOpcao[]>([]);
	const [isentosInfo, setIsentosInfo] = useState<UsuarioOpcao[]>([]);
	const [config, setConfig] = useState<Config>({
		ativo: false,
		canal_logs: null,
		remover_cargos_autor: false,
		avisos: AVISOS_PADRAO,
		punicao_cargos: PUNICAO_PADRAO,
		isentos: [],
		cargos_admin: [],
		cargos_protegidos: [],
		cargos_configurados: [],
	});
	const [openCargoProtegidoSelect, setOpenCargoProtegidoSelect] =
		useState(false);
	const [selectedCargoProtegido, setSelectedCargoProtegido] =
		useState<string>("");
	const [openCargoConfiguradoSelect, setOpenCargoConfiguradoSelect] =
		useState(false);
	const [selectedCargoConfigurado, setSelectedCargoConfigurado] =
		useState<string>("");
	const [openPermitidosSelect, setOpenPermitidosSelect] = useState<{
		[key: string]: boolean;
	}>({});
	const [selectedPermitidos, setSelectedPermitidos] = useState<{
		[key: string]: string[];
	}>({});
	const [openCanalLogs, setOpenCanalLogs] = useState(false);
	const [openCargoAdmin, setOpenCargoAdmin] = useState(false);
	const [selectedCargoAdmin, setSelectedCargoAdmin] = useState<string>("");
	useEffect(() => {
		loadData();
	}, []);
	const loadData = async () => {
		try {
			setLoading(true);
			const rolesResponse = await api.get("/api/server/roles");
			if (rolesResponse.sucesso || rolesResponse.success) {
				const cargosData =
					rolesResponse.roles ||
					rolesResponse.cargos ||
					rolesResponse.data ||
					[];
				setRoles(cargosData);
			}
			const channelsResponse = await api.get("/api/server/channels");
			if (channelsResponse.sucesso || channelsResponse.success) {
				const canaisData =
					channelsResponse.canais || channelsResponse.data || [];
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
			const configResponse = await api.get("/api/protecaocargos/config");
			if (configResponse.sucesso) {
				const configData = configResponse.config;
				const newConfig = {
					ativo: configData.ativo || false,
					canal_logs: configData.canal_logs || null,
					remover_cargos_autor: configData.remover_cargos_autor || false,
					avisos: lerAvisos(configData.avisos),
					punicao_cargos: lerPunicao(configData.punicao_cargos),
					isentos: configData.isentos || [],
					cargos_admin: configData.cargos_admin || [],
					cargos_protegidos: configData.cargos_protegidos || [],
					cargos_configurados: configData.cargos_configurados || [],
				};
				setConfig(newConfig);
				setCargosPunicao(configResponse.cargos_punicao || []);
				setIsentosInfo(configResponse.isentos_info || []);
				setHasUnsavedChanges(false);
			}
		} catch (error) {
			console.error("Erro ao carregar dados:", error);
			toast({
				title: "Erro",
				description: "Erro ao carregar dados do servidor",
				variant: "destructive",
			});
		} finally {
			setLoading(false);
		}
	};
	const handleSave = async () => {
		try {
			setSaving(true);
			const dataToSend = {
				ativo: config.ativo,
				canal_logs: config.canal_logs,
				remover_cargos_autor: config.remover_cargos_autor,
				avisos: config.avisos,
				punicao_cargos: config.punicao_cargos,
				isentos: config.isentos,
				cargos_admin: JSON.stringify(config.cargos_admin),
				cargos_protegidos: JSON.stringify(config.cargos_protegidos),
				cargos_configurados: JSON.stringify(config.cargos_configurados),
			};
			const response = await api.put("/api/protecaocargos/config", dataToSend);
			if (response.sucesso) {
				toast({
					title: "Salvo!",
					description: response.mensagem || "Configurações salvas com sucesso!",
				});
				setHasUnsavedChanges(false);
				setConfig({
					ativo: response.config.ativo || false,
					canal_logs: response.config.canal_logs || null,
					remover_cargos_autor: response.config.remover_cargos_autor || false,
					avisos: lerAvisos(response.config.avisos),
					punicao_cargos: lerPunicao(response.config.punicao_cargos),
					isentos: response.config.isentos || [],
					cargos_admin: response.config.cargos_admin || [],
					cargos_protegidos: response.config.cargos_protegidos || [],
					cargos_configurados: response.config.cargos_configurados || [],
				});
			} else {
				throw new Error(response.erro);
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
	const updateConfig = (updates: Partial<Config>) => {
		setConfig((prev) => ({ ...prev, ...updates }));
		setHasUnsavedChanges(true);
	};
	const updateAvisos = (updates: Partial<AvisosConfig>) => {
		updateConfig({ avisos: { ...config.avisos, ...updates } });
	};
	const updatePunicao = (updates: Partial<PunicaoCargos>) => {
		updateConfig({ punicao_cargos: { ...config.punicao_cargos, ...updates } });
	};
	const handleDiscard = () => {
		loadData();
		setHasUnsavedChanges(false);
	};
	const addCargoProtegido = () => {
		if (!selectedCargoProtegido) {
			toast({
				title: "Atenção",
				description: "Selecione um cargo primeiro",
				variant: "destructive",
			});
			return;
		}
		if (config.cargos_protegidos.includes(selectedCargoProtegido)) {
			toast({
				title: "Atenção",
				description: "Este cargo já está na lista de protegidos",
				variant: "destructive",
			});
			return;
		}
		const newConfig = {
			...config,
			cargos_protegidos: [...config.cargos_protegidos, selectedCargoProtegido],
		};
		setConfig(newConfig);
		setHasUnsavedChanges(true);
		setSelectedCargoProtegido("");
		setOpenCargoProtegidoSelect(false);
		toast({
			title: "Sucesso",
			description:
				"Cargo adicionado à lista de protegidos. Configure as permissões abaixo se desejar.",
		});
	};
	const addCargoConfigurado = (cargoID: string) => {
		if (config.cargos_configurados.find((c) => c.cargoID === cargoID)) {
			toast({
				title: "Atenção",
				description: "Este cargo já possui configuração",
				variant: "destructive",
			});
			return;
		}
		const newConfig = {
			...config,
			cargos_configurados: [
				...config.cargos_configurados,
				{
					cargoID: cargoID,
					pode_adicionar: [],
				},
			],
		};
		setConfig(newConfig);
		setHasUnsavedChanges(true);
	};
	const removeCargoProtegido = (cargoID: string) => {
		const newConfig = {
			...config,
			cargos_protegidos: config.cargos_protegidos.filter(
				(id: string) => id !== cargoID
			),
		};
		setConfig(newConfig);
		setHasUnsavedChanges(true);
	};
	const removeCargoConfigurado = (cargoID: string) => {
		const newConfig = {
			...config,
			cargos_configurados: config.cargos_configurados.filter(
				(c: CargoConfigurado) => c.cargoID !== cargoID
			),
		};
		setConfig(newConfig);
		setHasUnsavedChanges(true);
	};
	const addMultipleCargoPermitido = (
		cargoConfiguradoID: string,
		cargoPermitidoIDs: string[]
	) => {
		const newConfig = {
			...config,
			cargos_configurados: config.cargos_configurados.map(
				(c: CargoConfigurado) =>
					c.cargoID === cargoConfiguradoID
						? {
								...c,
								pode_adicionar: [...c.pode_adicionar, ...cargoPermitidoIDs],
							}
						: c
			),
		};
		setConfig(newConfig);
		setHasUnsavedChanges(true);
	};
	const removeCargoPermitido = (
		cargoConfiguradoID: string,
		cargoPermitidoID: string
	) => {
		const newConfig = {
			...config,
			cargos_configurados: config.cargos_configurados.map(
				(c: CargoConfigurado) =>
					c.cargoID === cargoConfiguradoID
						? {
								...c,
								pode_adicionar: c.pode_adicionar.filter(
									(cp: string) => cp !== cargoPermitidoID
								),
							}
						: c
			),
		};
		setConfig(newConfig);
		setHasUnsavedChanges(true);
	};
	const addCargoAdmin = () => {
		if (!selectedCargoAdmin) {
			toast({
				title: "Atenção",
				description: "Selecione um cargo primeiro",
				variant: "destructive",
			});
			return;
		}
		if (config.cargos_admin.includes(selectedCargoAdmin)) {
			toast({
				title: "Atenção",
				description: "Este cargo já está configurado como administrador",
				variant: "destructive",
			});
			return;
		}
		const newConfig = {
			...config,
			cargos_admin: [...config.cargos_admin, selectedCargoAdmin],
		};
		setConfig(newConfig);
		setHasUnsavedChanges(true);
		setSelectedCargoAdmin("");
		setOpenCargoAdmin(false);
	};
	const removeCargoAdmin = (cargoID: string) => {
		const newConfig = {
			...config,
			cargos_admin: config.cargos_admin.filter((id: string) => id !== cargoID),
		};
		setConfig(newConfig);
		setHasUnsavedChanges(true);
	};
	const opcaoDoCargo = (cargo: Role): CargoOpcao => ({
		id: cargo.id,
		nome: cargo.nome || cargo.name || "",
		cor: cargo.hexColor || cargo.color || "#99aab5",
	});
	const getRoleById = (id: string) => roles.find((r: Role) => r.id === id);
	const availableRolesProtegidos = roles
		.filter(
			(role: Role) =>
				!role.managed &&
				role.name !== "@everyone" &&
				!config.cargos_protegidos.includes(role.id)
		)
		.sort((a: Role, b: Role) => (b.position || 0) - (a.position || 0));
	const availableRolesConfigurados = roles
		.filter(
			(role: Role) =>
				!role.managed &&
				role.name !== "@everyone" &&
				!config.cargos_configurados.find((c) => c.cargoID === role.id)
		)
		.sort((a: Role, b: Role) => (b.position || 0) - (a.position || 0));
	const qtdPunicao = config.punicao_cargos.cargos.length;
	const resumoPunicao =
		config.punicao_cargos.modo === "selecionados"
			? qtdPunicao === 0
				? "não tira nenhum cargo (escolha os cargos abaixo)"
				: `remove ${qtdPunicao} ${qtdPunicao === 1 ? "cargo escolhido" : "cargos escolhidos"} de quem tentou adicionar`
			: qtdPunicao === 0
				? "remove TODOS os cargos de quem tentou adicionar"
				: `remove todos os cargos de quem tentou adicionar, exceto ${qtdPunicao} ${qtdPunicao === 1 ? "escolhido" : "escolhidos"}`;
	const cargosProtegidosSemConfig = config.cargos_protegidos.filter(
		(cargoID) => !config.cargos_configurados.find((c) => c.cargoID === cargoID)
	);
	if (loading) {
		return (
			<div className="space-y-6 p-4 md:p-6">
				<PageHeader
					eyebrow="Proteção"
					title="Proteção de Cargos"
					description="Escolha quem pode dar cada cargo."
					icon={Shield}
				/>
				<Carregando />
			</div>
		);
	}
	return (
		<div className={cn("space-y-6 p-4 md:p-6", hasUnsavedChanges && "pb-24")}>
			<PageHeader
				eyebrow="Proteção"
				title="Proteção de Cargos"
				description="Escolha quem pode dar cada cargo."
				icon={Shield}
				actions={<StatusPill active={config.ativo} activeLabel="Proteção ativa" inactiveLabel="Proteção inativa" />}
			/>
			<UnsavedChangesAlert
				show={hasUnsavedChanges}
				onSave={handleSave}
				onDiscard={handleDiscard}
				loading={saving}
			/>
			<GlassPanel
				title="Configurações gerais"
				description="Liga a proteção e define o que acontece com quem burla."
				icon={Settings}
			>
				<div className="space-y-3">
					<SettingRow label="Ativar proteção" description="Ninguém dá um cargo protegido sem permissão.">
						<Switch
							checked={config.ativo}
							onCheckedChange={(checked) => updateConfig({ ativo: checked })}
						/>
					</SettingRow>
					<div className="flex items-center justify-between gap-4 border border-forte bg-background p-4">
						<div className="min-w-0 space-y-1">
							<Label className="flex flex-wrap items-center gap-2 text-sm font-medium">
								Remover cargos do autor
								<Etiqueta className="border-forte px-1.5 py-0 text-foreground">Punição</Etiqueta>
							</Label>
							<p className="text-sm leading-relaxed text-muted-foreground">
								{config.remover_cargos_autor && config.avisos.ativo
									? `Avisa por DM primeiro; se passar de ${config.avisos.maximo} ${config.avisos.maximo === 1 ? "aviso" : "avisos"}, ${resumoPunicao}`
									: `Ao violar, ${resumoPunicao}`}
							</p>
						</div>
						<Switch
							checked={config.remover_cargos_autor}
							onCheckedChange={(checked) =>
								updateConfig({ remover_cargos_autor: checked })
							}
						/>
					</div>
					{config.remover_cargos_autor && (
						<Campo
							caixa
							label="Quais cargos o autor perde"
							ajuda="Cargos gerenciados por integração e acima do bot nunca são removidos."
						>
							<Opcoes
								opcoes={MODOS_PUNICAO}
								valor={config.punicao_cargos.modo}
								onChange={(modo) => updatePunicao({ modo })}
							/>
							<div className="space-y-2 pt-2">
								<Label>
									{config.punicao_cargos.modo === "selecionados"
										? "Cargos que o autor perde"
										: "Cargos que o autor mantém"}
								</Label>
								<RolePicker
									cargos={cargosPunicao}
									selecionados={config.punicao_cargos.cargos}
									onChange={(cargos) => updatePunicao({ cargos })}
									paraDar={false}
									placeholder={
										config.punicao_cargos.modo === "selecionados"
											? "Escolher cargos que serão removidos"
											: "Escolher cargos que ficam"
									}
								/>
								{qtdPunicao > 0 && (
									<div className="flex flex-wrap gap-1.5">
										{config.punicao_cargos.cargos.map((id) => (
											<RoleChip
												key={id}
												cargo={cargosPunicao.find((c) => c.id === id)}
												onRemove={() =>
													updatePunicao({
														cargos: config.punicao_cargos.cargos.filter((c) => c !== id),
													})
												}
											/>
										))}
									</div>
								)}
								{config.punicao_cargos.modo === "selecionados" && qtdPunicao === 0 && (
									<p className="border-l-2 border-forte pl-3 text-xs">
										Nenhum cargo escolhido: a punição não vai tirar nada.
									</p>
								)}
							</div>
						</Campo>
					)}
					{config.remover_cargos_autor && (
						<div className="space-y-4 border border-border bg-background p-4">
							<div className="flex items-center justify-between gap-4">
								<div className="min-w-0 space-y-0.5">
									<Label className="text-sm font-medium">Avisar por DM antes de punir</Label>
									<p className="text-sm leading-relaxed text-muted-foreground">
										Quem der um cargo sem permissão recebe um aviso na DM. Só perde os cargos ao passar do limite.
									</p>
								</div>
								<Switch
									checked={config.avisos.ativo}
									onCheckedChange={(checked) => updateAvisos({ ativo: checked })}
								/>
							</div>
							{config.avisos.ativo && (
								<div className="grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
									<div className="space-y-2">
										<Label htmlFor="avisos-maximo">Avisos antes da punição</Label>
										<NumberInput
											id="avisos-maximo"
											min={1}
											max={20}
											step={1}
											value={config.avisos.maximo}
											onChange={(e) => updateAvisos({ maximo: Number(e.target.value) || 0 })}
											onBlur={() =>
												updateAvisos({ maximo: Math.min(20, Math.max(1, config.avisos.maximo || 1)) })
											}
										/>
										<p className="text-xs text-muted-foreground">
											Com {config.avisos.maximo || 1}, o {(config.avisos.maximo || 1) + 1}º erro tira os cargos.
										</p>
									</div>
									<div className="space-y-2 sm:col-span-2">
										<Label>Zerar avisos depois de</Label>
										<SeletorTempo
											minutos={config.avisos.expira_minutos}
											onChange={(m) => updateAvisos({ expira_minutos: m })}
										/>
										<p className="text-xs text-muted-foreground">
											{config.avisos.expira_minutos
												? `Os avisos voltam a zero se a pessoa ficar ${duracao(config.avisos.expira_minutos)} sem novos erros.`
												: "Os avisos nunca zeram sozinhos."}
										</p>
									</div>
								</div>
							)}
						</div>
					)}
					<Campo caixa label="Canal de logs" ajuda="Para onde vão os avisos deste sistema.">
						<Popover open={openCanalLogs} onOpenChange={setOpenCanalLogs}>
							<PopoverTrigger asChild>
								<Button
									variant="outline"
									role="combobox"
									aria-expanded={openCanalLogs}
									className="w-full justify-between"
								>
									{config.canal_logs ? (
										<span className="flex min-w-0 items-center gap-2">
											<span className="font-mono text-muted-foreground">#</span>
											<span className="truncate">
												{
													channels.find(
														(canal) => canal.id === config.canal_logs
													)?.nome
												}
											</span>
										</span>
									) : (
										"Selecione um canal..."
									)}
									<ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
								</Button>
							</PopoverTrigger>
							<PopoverContent className="w-[--radix-popover-trigger-width] max-h-[300px] p-0">
								<Command>
									<CommandInput placeholder="Buscar canal..." />
									<CommandEmpty>
										{loading
											? "Carregando canais..."
											: "Nenhum canal encontrado."}
									</CommandEmpty>
									<CommandList>
										<CommandGroup>
											{channels.map((canal) => (
												<CommandItem
													key={canal.id}
													value={`${canal.nome}-${canal.id}`}
													onSelect={() => {
														updateConfig({ canal_logs: canal.id });
														setOpenCanalLogs(false);
													}}
												>
													<Check
														className={cn(
															"mr-2 h-4 w-4",
															config.canal_logs === canal.id
																? "opacity-100"
																: "opacity-0"
														)}
													/>
													<div className="flex items-center gap-2">
														<span className="text-muted-foreground">#</span>
														<span>{canal.nome}</span>
													</div>
												</CommandItem>
											))}
										</CommandGroup>
									</CommandList>
								</Command>
							</PopoverContent>
						</Popover>
					</Campo>
				</div>
			</GlassPanel>
			<GlassPanel
				title="Cargos administrativos"
				description="Cargos que podem dar qualquer cargo do servidor"
				icon={Shield}
			>
				<div className="space-y-4">
					<Alert className="border-forte">
						<AlertCircle className="h-4 w-4" />
						<AlertDescription>
							Quem tem um destes cargos dá qualquer cargo do servidor, sem
							restrição. Escolha com cuidado.
						</AlertDescription>
					</Alert>
					<div className="flex flex-col gap-2 sm:flex-row">
						<div className="min-w-0 flex-1">
							<Popover open={openCargoAdmin} onOpenChange={setOpenCargoAdmin}>
								<PopoverTrigger asChild>
									<Button
										variant="outline"
										role="combobox"
										aria-expanded={openCargoAdmin}
										className="w-full justify-between"
									>
										{selectedCargoAdmin ? (
											<span className="flex min-w-0 items-center gap-2">
												<span
													className="h-3 w-3 shrink-0"
													style={{
														backgroundColor:
															getRoleById(selectedCargoAdmin)?.hexColor ||
															getRoleById(selectedCargoAdmin)?.color ||
															"#99aab5",
													}}
												/>
												<span className="truncate">
													@
													{getRoleById(selectedCargoAdmin)?.name ||
														getRoleById(selectedCargoAdmin)?.nome}
												</span>
											</span>
										) : (
											"Selecione um cargo..."
										)}
										<ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
									</Button>
								</PopoverTrigger>
								<PopoverContent className="w-[--radix-popover-trigger-width] min-w-[280px] p-0" align="start">
									<Command>
										<CommandInput placeholder="Pesquisar cargo..." />
										<CommandEmpty>Nenhum cargo encontrado.</CommandEmpty>
										<CommandList>
											<CommandGroup>
												{roles
													.filter(
														(role: Role) =>
															!role.managed &&
															role.name !== "@everyone" &&
															!config.cargos_admin.includes(role.id)
													)
													.sort(
														(a: Role, b: Role) =>
															(b.position || 0) - (a.position || 0)
													)
													.map((role: Role) => (
														<CommandItem
															key={role.id}
															value={role.name || role.nome}
															onSelect={() => {
																setSelectedCargoAdmin(role.id);
																setOpenCargoAdmin(false);
															}}
														>
															<Check
																className={cn(
																	"mr-2 h-4 w-4",
																	selectedCargoAdmin === role.id
																		? "opacity-100"
																		: "opacity-0"
																)}
															/>
															<div
																className="w-3 h-3 mr-2"
																style={{
																	backgroundColor:
																		role.hexColor || role.color || "#99aab5",
																}}
															/>
															{role.name || role.nome}
														</CommandItem>
													))}
											</CommandGroup>
										</CommandList>
									</Command>
								</PopoverContent>
							</Popover>
						</div>
						<Button onClick={addCargoAdmin}>
							<Plus className="h-4 w-4 mr-2" />
							Adicionar
						</Button>
					</div>
					{config.cargos_admin.length > 0 ? (
						<div className="flex flex-wrap gap-1.5">
							{config.cargos_admin.map((cargoID: string) => {
								const cargo = getRoleById(cargoID);
								if (!cargo) return null;
								return (
									<RoleChip
										key={cargoID}
										cargo={opcaoDoCargo(cargo)}
										onRemove={() => removeCargoAdmin(cargoID)}
									/>
								);
							})}
						</div>
					) : (
						<p className="text-sm text-muted-foreground">
							Nenhum cargo administrativo. Adicione os cargos que terão permissão total.
						</p>
					)}
				</div>
			</GlassPanel>
			<GlassPanel
				title="Usuários e bots isentos"
				description="Podem dar cargos protegidos sem serem barrados nem punidos."
				icon={Bot}
			>
				<div className="space-y-4">
					<p className="text-sm leading-relaxed text-muted-foreground">
						Útil para bots que dão cargos sozinhos (verificação, loja, níveis). Dá para
						colar o ID de um bot que ainda não está no servidor.
					</p>
					<UserPicker
						buscarUrl="/api/protecaocargos/usuarios"
						selecionados={config.isentos}
						conhecidos={isentosInfo}
						onChange={(ids, marcados) => {
							setIsentosInfo(marcados);
							updateConfig({ isentos: ids });
						}}
						placeholder="Adicionar usuário ou bot"
					/>
					{config.isentos.length > 0 && (
						<div className="flex flex-wrap gap-1.5">
							{config.isentos.map((id) => (
								<UserChip
									key={id}
									usuario={
										isentosInfo.find((u) => u.id === id) || {
											id,
											nome: id,
											avatar: null,
											bot: false,
											noServidor: false,
										}
									}
									onRemove={() => {
										setIsentosInfo((atual) => atual.filter((u) => u.id !== id));
										updateConfig({ isentos: config.isentos.filter((u) => u !== id) });
									}}
								/>
							))}
						</div>
					)}
				</div>
			</GlassPanel>
			<GlassPanel
				title="Cargos protegidos"
				description="Cargos que ninguém dá sem permissão."
				icon={Plus}
			>
				<div className="space-y-4">
					<Alert className="border-forte">
						<AlertCircle className="h-4 w-4" />
						<AlertDescription>
							Sem uma configuração de permissões,
							<strong> ninguém consegue dar estes cargos</strong> (só quem tem
							um cargo administrativo).
						</AlertDescription>
					</Alert>
					<div className="flex flex-col gap-2 sm:flex-row">
						<div className="min-w-0 flex-1">
							<Popover
								open={openCargoProtegidoSelect}
								onOpenChange={setOpenCargoProtegidoSelect}
							>
								<PopoverTrigger asChild>
									<Button
										variant="outline"
										role="combobox"
										aria-expanded={openCargoProtegidoSelect}
										className="w-full justify-between"
									>
										{selectedCargoProtegido ? (
											<span className="flex min-w-0 items-center gap-2">
												<span
													className="h-3 w-3 shrink-0"
													style={{
														backgroundColor:
															getRoleById(selectedCargoProtegido)?.hexColor ||
															getRoleById(selectedCargoProtegido)?.color ||
															"#99aab5",
													}}
												/>
												<span className="truncate">
													@
													{getRoleById(selectedCargoProtegido)?.name ||
														getRoleById(selectedCargoProtegido)?.nome}
												</span>
											</span>
										) : (
											"Selecione um cargo..."
										)}
										<ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
									</Button>
								</PopoverTrigger>
								<PopoverContent className="w-[--radix-popover-trigger-width] min-w-[280px] p-0" align="start">
									<Command>
										<CommandInput placeholder="Pesquisar cargo..." />
										<CommandEmpty>Nenhum cargo encontrado.</CommandEmpty>
										<CommandList>
											<CommandGroup>
												{availableRolesProtegidos.map((role) => (
													<CommandItem
														key={role.id}
														value={role.name || role.nome}
														onSelect={() => {
															setSelectedCargoProtegido(role.id);
															setOpenCargoProtegidoSelect(false);
														}}
													>
														<Check
															className={cn(
																"mr-2 h-4 w-4",
																selectedCargoProtegido === role.id
																	? "opacity-100"
																	: "opacity-0"
															)}
														/>
														<div
															className="w-3 h-3 mr-2"
															style={{
																backgroundColor:
																	role.hexColor || role.color || "#99aab5",
															}}
														/>
														{role.name || role.nome}
													</CommandItem>
												))}
											</CommandGroup>
										</CommandList>
									</Command>
								</PopoverContent>
							</Popover>
						</div>
						<Button onClick={addCargoProtegido}>
							<Plus className="h-4 w-4 mr-2" />
							Adicionar
						</Button>
					</div>
					{availableRolesProtegidos.length === 0 && (
						<Alert>
							<AlertCircle className="h-4 w-4" />
							<AlertTitle>Todos os cargos estão protegidos</AlertTitle>
							<AlertDescription>
								Você já adicionou todos os cargos disponíveis à proteção
							</AlertDescription>
						</Alert>
					)}
					{config.cargos_protegidos.length > 0 && (
						<div className="space-y-2">
							<Label className="flex items-center gap-2 text-sm font-medium">
								Já protegidos
								<span className="numero border border-border px-1.5 text-xs text-muted-foreground">{config.cargos_protegidos.length}</span>
							</Label>
							<div className="flex flex-wrap gap-1.5">
								{config.cargos_protegidos.map((cargoID: string) => {
									const cargo = getRoleById(cargoID);
									if (!cargo) return null;
									const temConfig = config.cargos_configurados.find(
										(c) => c.cargoID === cargoID
									);
									return (
										<RoleChip
											key={cargoID}
											cargo={{
												...opcaoDoCargo(cargo),
												nome: `${cargo.nome || cargo.name}${temConfig ? "" : " (sem configuração)"}`,
											}}
											className={cn(!temConfig && "border-dashed border-forte")}
											onRemove={() => removeCargoProtegido(cargoID)}
										/>
									);
								})}
							</div>
						</div>
					)}
				</div>
			</GlassPanel>
			<GlassPanel
				title="Adicionar configuração de permissões"
				description="Escolha um cargo e diga quem pode dar ele."
				icon={Settings}
			>
				<div className="space-y-4">
					<Alert className="border-forte">
						<AlertCircle className="h-4 w-4" />
						<AlertDescription>
							Isto só cria a <strong>configuração de permissões</strong>. Para
							proteger o cargo, adicione ele também em Cargos protegidos.
						</AlertDescription>
					</Alert>
					<div className="flex flex-col gap-2 sm:flex-row">
						<div className="min-w-0 flex-1">
							<Popover
								open={openCargoConfiguradoSelect}
								onOpenChange={setOpenCargoConfiguradoSelect}
							>
								<PopoverTrigger asChild>
									<Button
										variant="outline"
										role="combobox"
										aria-expanded={openCargoConfiguradoSelect}
										className="w-full justify-between"
									>
										{selectedCargoConfigurado ? (
											<span className="flex min-w-0 items-center gap-2">
												<span
													className="h-3 w-3 shrink-0"
													style={{
														backgroundColor:
															getRoleById(selectedCargoConfigurado)?.hexColor ||
															getRoleById(selectedCargoConfigurado)?.color ||
															"#99aab5",
													}}
												/>
												<span className="truncate">
													@
													{getRoleById(selectedCargoConfigurado)?.name ||
														getRoleById(selectedCargoConfigurado)?.nome}
												</span>
											</span>
										) : (
											"Selecione um cargo..."
										)}
										<ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
									</Button>
								</PopoverTrigger>
								<PopoverContent className="w-[--radix-popover-trigger-width] min-w-[280px] p-0" align="start">
									<Command>
										<CommandInput placeholder="Pesquisar cargo..." />
										<CommandEmpty>Nenhum cargo encontrado.</CommandEmpty>
										<CommandList>
											<CommandGroup>
												{availableRolesConfigurados.map((role) => (
													<CommandItem
														key={role.id}
														value={role.name || role.nome}
														onSelect={() => {
															setSelectedCargoConfigurado(role.id);
														}}
													>
														<Check
															className={cn(
																"mr-2 h-4 w-4",
																selectedCargoConfigurado === role.id
																	? "opacity-100"
																	: "opacity-0"
															)}
														/>
														<div
															className="w-3 h-3 mr-2"
															style={{
																backgroundColor:
																	role.hexColor || role.color || "#99aab5",
															}}
														/>
														{role.name || role.nome}
													</CommandItem>
												))}
											</CommandGroup>
										</CommandList>
									</Command>
								</PopoverContent>
							</Popover>
						</div>
						<Button
							onClick={() => {
								if (selectedCargoConfigurado) {
									addCargoConfigurado(selectedCargoConfigurado);
									setSelectedCargoConfigurado("");
									setOpenCargoConfiguradoSelect(false);
									toast({
										title: "Sucesso",
										description:
											"Configuração adicionada! Para ativar a proteção, adicione o cargo também em Cargos protegidos.",
									});
								}
							}}
						>
							<Plus className="h-4 w-4 mr-2" />
							Adicionar configuração
						</Button>
					</div>
				</div>
			</GlassPanel>
			{cargosProtegidosSemConfig.length > 0 && (
				<GlassPanel
					title="Protegidos sem configuração"
					description="Clique em um cargo para escolher quem pode dar ele."
					icon={AlertCircle}
				>
					<div className="space-y-4">
						<Alert className="border-forte">
							<AlertCircle className="h-4 w-4" />
							<AlertDescription>
								Estes cargos <strong>não podem ser dados por ninguém</strong>, só
								por quem tem um cargo administrativo.
							</AlertDescription>
						</Alert>
						<div className="flex flex-wrap gap-1.5">
							{cargosProtegidosSemConfig.map((cargoID: string) => {
								const cargo = getRoleById(cargoID);
								if (!cargo) return null;
								return (
									<button
										key={cargoID}
										type="button"
										className="inline-flex max-w-full items-center gap-2 border border-dashed border-forte px-2 py-1 text-sm transition-colors hover:bg-accent"
										onClick={() => addCargoConfigurado(cargoID)}
									>
										<span
											className="h-2.5 w-2.5 shrink-0"
											style={{
												backgroundColor:
													cargo.hexColor || cargo.color || "#99aab5",
											}}
										/>
										<span className="truncate">{cargo.nome || cargo.name}</span>
										<Plus className="h-3.5 w-3.5 shrink-0" />
									</button>
								);
							})}
						</div>
					</div>
				</GlassPanel>
			)}
			{config.cargos_configurados.length > 0 && (
				<GlassPanel
					title="Quem pode dar cada cargo"
					description="Só os cargos escolhidos conseguem dar o cargo protegido."
					icon={Settings}
					bodyClassName="p-0"
				>
					<div className="divide-y divide-border">
						{config.cargos_configurados.map((cargoConfig: CargoConfigurado) => {
							const cargo = getRoleById(cargoConfig.cargoID);
							if (!cargo) return null;
							return (
								<div key={cargoConfig.cargoID} className="space-y-4 p-5">
										<div className="flex items-center justify-between gap-3">
											<h4 className="flex min-w-0 items-center gap-2 font-bold tracking-tight">
												<span
													className="h-3.5 w-3.5 shrink-0"
													style={{
														backgroundColor:
															cargo.hexColor || cargo.color || "#99aab5",
													}}
												/>
												<span className="truncate">{cargo.nome || cargo.name}</span>
											</h4>
											<Button
												variant="ghost"
												size="sm"
												className="text-muted-foreground hover:text-destructive"
												onClick={() =>
													removeCargoConfigurado(cargoConfig.cargoID)
												}
												title="Remover configuração (o cargo permanecerá protegido)"
												aria-label="Remover configuração"
											>
												<Trash2 className="h-4 w-4" />
											</Button>
										</div>
											<Popover
												open={
													openPermitidosSelect[cargoConfig.cargoID] || false
												}
												onOpenChange={(open) => {
													setOpenPermitidosSelect((prev) => ({
														...prev,
														[cargoConfig.cargoID]: open,
													}));
													if (!open) {
														setSelectedPermitidos((prev) => ({
															...prev,
															[cargoConfig.cargoID]: [],
														}));
													}
												}}
											>
												<PopoverTrigger asChild>
													<Button
														variant="outline"
														role="combobox"
														className="w-full justify-between text-sm"
													>
														<span>
															{selectedPermitidos[cargoConfig.cargoID]?.length >
															0
																? `${selectedPermitidos[cargoConfig.cargoID].length} cargo(s) selecionado(s)`
																: "Adicionar cargos permitidos..."}
														</span>
														<ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
													</Button>
												</PopoverTrigger>
												<PopoverContent className="w-[--radix-popover-trigger-width] min-w-[280px] p-0" align="start">
													<Command>
														<CommandInput placeholder="Pesquisar cargo..." />
														<CommandEmpty>
															Nenhum cargo encontrado.
														</CommandEmpty>
														<CommandList>
															<CommandGroup>
																{roles
																	.filter(
																		(r: Role) =>
																			!r.managed &&
																			r.name !== "@everyone" &&
																			!cargoConfig.pode_adicionar.includes(r.id)
																	)
																	.sort(
																		(a: Role, b: Role) =>
																			(b.position || 0) - (a.position || 0)
																	)
																	.map((role: Role) => {
																		const isSelected = (
																			selectedPermitidos[cargoConfig.cargoID] ||
																			[]
																		).includes(role.id);
																		return (
																			<CommandItem
																				key={role.id}
																				value={role.name || role.nome}
																				onSelect={() => {
																					const current =
																						selectedPermitidos[
																							cargoConfig.cargoID
																						] || [];
																					const newSelected = isSelected
																						? current.filter(
																								(id) => id !== role.id
																							)
																						: [...current, role.id];
																					setSelectedPermitidos((prev) => ({
																						...prev,
																						[cargoConfig.cargoID]: newSelected,
																					}));
																				}}
																			>
																				<Check
																					className={cn(
																						"mr-2 h-4 w-4",
																						isSelected
																							? "opacity-100"
																							: "opacity-0"
																					)}
																				/>
																				<div className="flex items-center gap-2 flex-1">
																					<div
																						className="w-3 h-3"
																						style={{
																							backgroundColor:
																								role.hexColor ||
																								role.color ||
																								"#99aab5",
																						}}
																					/>
																					<span>@{role.name || role.nome}</span>
																				</div>
																			</CommandItem>
																		);
																	})}
															</CommandGroup>
														</CommandList>
														{(selectedPermitidos[cargoConfig.cargoID]?.length ||
															0) > 0 && (
															<div className="border-t p-2">
																<Button
																	size="sm"
																	className="w-full"
																	onClick={() => {
																		const selecionados =
																			selectedPermitidos[cargoConfig.cargoID] ||
																			[];
																		addMultipleCargoPermitido(
																			cargoConfig.cargoID,
																			selecionados
																		);
																		setOpenPermitidosSelect((prev) => ({
																			...prev,
																			[cargoConfig.cargoID]: false,
																		}));
																		setSelectedPermitidos((prev) => ({
																			...prev,
																			[cargoConfig.cargoID]: [],
																		}));
																	}}
																>
																	<Plus className="h-4 w-4 mr-2" />
																	Adicionar{" "}
																	{
																		selectedPermitidos[cargoConfig.cargoID]
																			.length
																	}{" "}
																	cargo(s)
																</Button>
															</div>
														)}
													</Command>
												</PopoverContent>
											</Popover>
										{cargoConfig.pode_adicionar.length > 0 ? (
											<div className="flex flex-wrap gap-1.5">
												{cargoConfig.pode_adicionar.map(
													(cargoPermitidoID: string) => {
														const cargoPermitido =
															getRoleById(cargoPermitidoID);
														if (!cargoPermitido) return null;
														return (
															<RoleChip
																key={cargoPermitidoID}
																cargo={opcaoDoCargo(cargoPermitido)}
																onRemove={() =>
																	removeCargoPermitido(
																		cargoConfig.cargoID,
																		cargoPermitidoID
																	)
																}
															/>
														);
													}
												)}
											</div>
										) : (
											<p className="border-l-2 border-forte pl-3 text-sm text-muted-foreground">
												Nenhum cargo permitido ainda. Adicione os cargos que poderão dar este.
											</p>
										)}
								</div>
							);
						})}
					</div>
				</GlassPanel>
			)}
		</div>
	);
}
