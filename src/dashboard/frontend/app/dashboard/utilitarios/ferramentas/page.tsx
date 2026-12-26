"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Eraser, Info, Loader2, Plus, Settings, Shield, Trash2, UserPlus, X, Zap } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { UnsavedChangesAlert } from "@/components/UnsavedChangesAlert";
import { Abas, Campo, Carregando, FotoUsuario, GlassPanel, SettingRow, StatTile } from "@/components/dash-ui";
import { CampoNumero } from "@/components/CampoNumero";
import { Comando } from "@/components/marca/Rotulo";
import { ChannelPicker, RoleChip, RolePicker, type CanalOpcao, type CargoOpcao } from "@/components/seletores";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

interface Cargo {
	id: string;
	nome: string;
	name: string;
	hexColor: string;
	color: string;
	managed: boolean;
	position: number;
}

interface ConfigClear {
	ativo: boolean;
	usarPrefix: boolean;
	frasesCustomizadas: string[];
	apagarMensagem: boolean;
}

interface ConfigNuke {
	ativo: boolean;
	cargosPermitidos: string[];
}

interface ConfigLimpar {
	ativo: boolean;
	usuariosPermitidos: string[];
	cargosPermitidos: string[];
	permitirGerenciarMensagens: boolean;
	ignorarFixadas: boolean;
	limiteMaximo: number;
	canalLogs: string | null;
}

interface UsuarioInfo {
	nome: string;
	username?: string | null;
	avatar?: string | null;
}

const LIMPAR_PADRAO: ConfigLimpar = {
	ativo: true,
	usuariosPermitidos: [],
	cargosPermitidos: [],
	permitirGerenciarMensagens: false,
	ignorarFixadas: true,
	limiteMaximo: 500,
	canalLogs: null,
};

const SUBCOMANDOS_CLEAR: [string, string][] = [
	["tudo", "qualquer mensagem"],
	["usuario", "de um usuário"],
	["bots", "de bots e webhooks"],
	["humanos", "de humanos"],
	["embeds", "com embeds"],
	["imagens", "com imagens"],
	["anexos", "com arquivos"],
	["links", "com links"],
	["convites", "com convites"],
	["mencoes", "com menções"],
	["texto", "só texto"],
	["figurinhas", "com figurinhas"],
	["contem", "que contêm um texto"],
	["nao-contem", "que não contêm um texto"],
	["comeca-com", "que começam com"],
	["termina-com", "que terminam com"],
	["apos", "depois de uma mensagem"],
	["entre", "entre duas mensagens"],
	["reacoes", "remove reações"],
];

export default function FerramentasPage() {
	const [aba, setAba] = useState<"clear" | "purge" | "nuke">("clear");
	const [isLoading, setIsLoading] = useState(true);
	const [saving, setSaving] = useState(false);
	const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
	const [cargosDisponiveis, setCargosDisponiveis] = useState<Cargo[]>([]);
	const { toast } = useToast();

	const [clearConfig, setClearConfig] = useState<ConfigClear>({
		ativo: false,
		usarPrefix: true,
		frasesCustomizadas: [],
		apagarMensagem: false,
	});

	const [nukeConfig, setNukeConfig] = useState<ConfigNuke>({
		ativo: false,
		cargosPermitidos: [],
	});

	const [originalClearConfig, setOriginalClearConfig] = useState<ConfigClear>({
		ativo: false,
		usarPrefix: true,
		frasesCustomizadas: [],
		apagarMensagem: false,
	});

	const [originalNukeConfig, setOriginalNukeConfig] = useState<ConfigNuke>({
		ativo: false,
		cargosPermitidos: [],
	});
	const [limparConfig, setLimparConfig] = useState<ConfigLimpar>(LIMPAR_PADRAO);
	const [originalLimparConfig, setOriginalLimparConfig] =
		useState<ConfigLimpar>(LIMPAR_PADRAO);
	const [limparCargos, setLimparCargos] = useState<CargoOpcao[]>([]);
	const [limparCanais, setLimparCanais] = useState<CanalOpcao[]>([]);
	const [usuariosInfo, setUsuariosInfo] = useState<Record<string, UsuarioInfo>>(
		{}
	);
	const [novoUsuarioId, setNovoUsuarioId] = useState("");
	const [buscandoUsuario, setBuscandoUsuario] = useState(false);

	const [novaFrase, setNovaFrase] = useState("");

	useEffect(() => {
		fetchData();
	}, []);
	const fetchData = async () => {
		try {
			setIsLoading(true);

			const cargosResponse = await api.get("/api/server/roles");
			if (cargosResponse.success || cargosResponse.sucesso) {
				const cargosData =
					cargosResponse.roles ||
					cargosResponse.cargos ||
					cargosResponse.data ||
					[];
				setCargosDisponiveis(cargosData);
			}
			const response = await api.get(`/api/ferramentas/config`);
			const { clear, nuke } = response;
			const clearData = {
				ativo: clear.ativo || false,
				usarPrefix: clear.usarPrefix ?? true,
				frasesCustomizadas: clear.frasesCustomizadas || [],
				apagarMensagem: clear.apagarMensagem || false,
			};

			const nukeData = {
				ativo: nuke.ativo || false,
				cargosPermitidos: nuke.cargosPermitidos || [],
			};

			setClearConfig(clearData);
			setOriginalClearConfig(clearData);
			setNukeConfig(nukeData);
			setOriginalNukeConfig(nukeData);

			try {
				const limpar = await api.get(`/api/ferramentas/limpar`);
				const c = limpar.config || {};
				const limparData: ConfigLimpar = {
					ativo: c.ativo ?? true,
					usuariosPermitidos: c.usuariosPermitidos || [],
					cargosPermitidos: c.cargosPermitidos || [],
					permitirGerenciarMensagens: !!c.permitirGerenciarMensagens,
					ignorarFixadas: c.ignorarFixadas ?? true,
					limiteMaximo: c.limiteMaximo || 500,
					canalLogs: c.canalLogs || null,
				};
				setLimparConfig(limparData);
				setOriginalLimparConfig(limparData);
				setLimparCargos(limpar.cargos || []);
				setLimparCanais(limpar.canais || []);
				const info: Record<string, UsuarioInfo> = {};
				for (const u of c.usuarios || []) info[u.id] = u;
				setUsuariosInfo(info);
			} catch (error) {
				console.error("Erro ao carregar config do /clear:", error);
			}
		} catch (error) {
			console.error("Erro ao carregar configurações:", error);
			toast({
				title: "Erro",
				description: "Falha ao carregar configurações",
				variant: "destructive",
			});
		} finally {
			setIsLoading(false);
		}
	};
	useEffect(() => {
		const hasClearChanges =
			JSON.stringify(clearConfig) !== JSON.stringify(originalClearConfig);
		const hasNukeChanges =
			JSON.stringify(nukeConfig) !== JSON.stringify(originalNukeConfig);
		const hasLimparChanges =
			JSON.stringify(limparConfig) !== JSON.stringify(originalLimparConfig);
		const hasChanges = hasClearChanges || hasNukeChanges || hasLimparChanges;

		setHasUnsavedChanges(hasChanges);
	}, [
		clearConfig,
		originalClearConfig,
		nukeConfig,
		originalNukeConfig,
		limparConfig,
		originalLimparConfig,
	]);
	const handleSave = async () => {
		setSaving(true);
		try {
			await api.put(
				`/api/ferramentas/clear`,
				clearConfig
			);

			await api.put(`/api/ferramentas/nuke`, {
				ativo: nukeConfig.ativo,
				autoNuke: {
					ativo: false,
					tempoNuke: 30,
					canaisAutoNuke: [],
				},
				verificarCategoria: false,
				categoriasNukesPermitidos: [],
				usuariosPermitidos: [],
				cargosPermitidos: nukeConfig.cargosPermitidos,
			});

			if (
				JSON.stringify(limparConfig) !== JSON.stringify(originalLimparConfig)
			) {
				const limparResponse = await api.put(
					`/api/ferramentas/limpar`,
					limparConfig
				);
				const salvo = limparResponse?.config;
				if (salvo) {
					const limparData: ConfigLimpar = {
						ativo: salvo.ativo,
						usuariosPermitidos: salvo.usuariosPermitidos || [],
						cargosPermitidos: salvo.cargosPermitidos || [],
						permitirGerenciarMensagens: !!salvo.permitirGerenciarMensagens,
						ignorarFixadas: salvo.ignorarFixadas ?? true,
						limiteMaximo: salvo.limiteMaximo || 500,
						canalLogs: salvo.canalLogs || null,
					};
					setLimparConfig(limparData);
					setOriginalLimparConfig(limparData);
				} else {
					setOriginalLimparConfig({ ...limparConfig });
				}
			}

			setOriginalClearConfig({ ...clearConfig });
			setOriginalNukeConfig({ ...nukeConfig });
			setHasUnsavedChanges(false);

			toast({
				title: "Sucesso",
				description: "Configurações salvas com sucesso!",
			});
		} catch (error) {
			console.error("Erro ao salvar:", error);
			toast({
				title: "Erro",
				description: "Falha ao salvar configurações",
				variant: "destructive",
			});
		} finally {
			setSaving(false);
		}
	};
	const handleReset = () => {
		setClearConfig({ ...originalClearConfig });
		setNukeConfig({ ...originalNukeConfig });
		setLimparConfig({ ...originalLimparConfig });
	};

	const adicionarUsuarioLimpar = async () => {
		const id = novoUsuarioId.trim();
		if (!/^\d{17,20}$/.test(id)) {
			toast({
				title: "ID inválido",
				description: "Cole o ID numérico do usuário do Discord.",
				variant: "destructive",
			});
			return;
		}
		if (limparConfig.usuariosPermitidos.includes(id)) {
			setNovoUsuarioId("");
			return;
		}
		setBuscandoUsuario(true);
		try {
			const result = await api.get(`/api/user/search/${id}`);
			if (!result?.success || !result.user) {
				toast({
					title: "Usuário não encontrado",
					description: result?.message || "Confira o ID e tente de novo.",
					variant: "destructive",
				});
				return;
			}
			setUsuariosInfo((prev) => ({
				...prev,
				[id]: {
					nome: result.user.global_name || result.user.username,
					username: result.user.username,
					avatar: result.user.avatar,
				},
			}));
			setLimparConfig((prev) => ({
				...prev,
				usuariosPermitidos: [...prev.usuariosPermitidos, id],
			}));
			setNovoUsuarioId("");
		} catch {
			toast({
				title: "Erro",
				description: "Falha ao buscar o usuário.",
				variant: "destructive",
			});
		} finally {
			setBuscandoUsuario(false);
		}
	};

	const removerUsuarioLimpar = (id: string) =>
		setLimparConfig((prev) => ({
			...prev,
			usuariosPermitidos: prev.usuariosPermitidos.filter((u) => u !== id),
		}));

	const adicionarCargo = (cargoId: string) => {
		if (!nukeConfig.cargosPermitidos.includes(cargoId)) {
			setNukeConfig((prev) => ({
				...prev,
				cargosPermitidos: [...prev.cargosPermitidos, cargoId],
			}));
		}
	};

	const removerCargo = (cargoId: string) => {
		setNukeConfig((prev) => ({
			...prev,
			cargosPermitidos: prev.cargosPermitidos.filter((id) => id !== cargoId),
		}));
	};

	const getCargo = (cargoId: string) => {
		return cargosDisponiveis.find((c) => c.id === cargoId);
	};

	const adicionarFrase = () => {
		if (
			novaFrase.trim() &&
			!clearConfig.frasesCustomizadas.includes(novaFrase.trim())
		) {
			setClearConfig((prev) => ({
				...prev,
				frasesCustomizadas: [...prev.frasesCustomizadas, novaFrase.trim()],
			}));
			setNovaFrase("");
		}
	};

	const removerFrase = (frase: string) => {
		setClearConfig((prev) => ({
			...prev,
			frasesCustomizadas: prev.frasesCustomizadas.filter((f) => f !== frase),
		}));
	};

	if (isLoading) {
		return (
			<div className="space-y-6 p-4 md:p-6">
				<PageHeader
					eyebrow="Moderação"
					title="Ferramentas de Moderação"
					description="Configure comandos de moderação como Clear, /clear e Nuke."
					icon={Settings}
				/>
				<Carregando />
			</div>
		);
	}

	return (
		<div className={cn("space-y-6 p-4 md:p-6", hasUnsavedChanges && "pb-24")}>
			<PageHeader
				eyebrow="Moderação"
				title="Ferramentas de Moderação"
				description="Configure comandos de moderação como Clear, /clear e Nuke."
				icon={Settings}
			/>
			<UnsavedChangesAlert show={hasUnsavedChanges} onSave={handleSave} onDiscard={handleReset} loading={saving} />
			<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
				<StatTile icon={Trash2} label="Comando Clear" value={clearConfig.ativo ? "Ativo" : "Desativado"} tone={clearConfig.ativo ? "primary" : "muted"} />
				<StatTile icon={Zap} label="Comando Nuke" value={nukeConfig.ativo ? "Ativo" : "Desativado"} tone={nukeConfig.ativo ? "primary" : "muted"} />
				<StatTile icon={Shield} label="Cargos autorizados" value={nukeConfig.cargosPermitidos.length} />
				<StatTile icon={AlertTriangle} label="Segurança" value="Atenção" tone="amber" />
			</div>
			<Abas
				className="grid-cols-1"
				valor={aba}
				onChange={setAba}
				abas={[
					{ id: "clear", label: "Clear rápido", icone: Trash2, ativo: clearConfig.ativo },
					{ id: "purge", label: "/clear", icone: Eraser, ativo: limparConfig.ativo },
					{ id: "nuke", label: "Nuke", icone: Zap, ativo: nukeConfig.ativo },
				]}
			/>

			{aba === "purge" && (
				<GlassPanel title="Comando /clear" description="Limpeza de mensagens com filtros." icon={Eraser} bodyClassName="space-y-6">
					<SettingRow label="Ativar /clear" description="Só quem estiver liberado abaixo consegue usar. Donos do bot e o dono do servidor sempre podem.">
						<Switch aria-label="Ativar /clear" checked={limparConfig.ativo} onCheckedChange={(ativo) => setLimparConfig({ ...limparConfig, ativo })} />
					</SettingRow>

					<Campo label="Subcomandos" ajuda="Mensagens com mais de 14 dias não podem ser apagadas em massa pelo Discord e são ignoradas.">
						<ul className="grid gap-px border border-border bg-border sm:grid-cols-2 xl:grid-cols-3">
							{SUBCOMANDOS_CLEAR.map(([nome, desc]) => (
								<li key={nome} className="flex flex-wrap items-center justify-between gap-2 bg-background px-3 py-2 text-xs last:sm:col-span-2 last:xl:col-span-3">
									<Comando>/clear {nome}</Comando>
									<span className="text-muted-foreground">{desc}</span>
								</li>
							))}
						</ul>
					</Campo>

					<Campo label="Cargos permitidos" ajuda="Quem tem qualquer um destes cargos pode usar o /clear.">
						<RolePicker
							cargos={limparCargos}
							selecionados={limparConfig.cargosPermitidos}
							onChange={(ids) => setLimparConfig({ ...limparConfig, cargosPermitidos: ids })}
							paraDar={false}
							placeholder="Adicionar cargo permitido..."
						/>
						{limparConfig.cargosPermitidos.length > 0 && (
							<div className="flex flex-wrap gap-1.5">
								{limparConfig.cargosPermitidos.map((id) => (
									<RoleChip
										key={id}
										cargo={limparCargos.find((c) => c.id === id)}
										onRemove={() => setLimparConfig({ ...limparConfig, cargosPermitidos: limparConfig.cargosPermitidos.filter((c) => c !== id) })}
									/>
								))}
							</div>
						)}
					</Campo>

					<Campo label="Usuários permitidos" ajuda="Libere pessoas específicas pelo ID do Discord.">
						<div className="flex flex-col gap-2 sm:flex-row">
							<Input
								className="font-mono"
								placeholder="123456789012345678"
								aria-label="ID do usuário"
								value={novoUsuarioId}
								inputMode="numeric"
								onChange={(e) => setNovoUsuarioId(e.target.value.replace(/\D/g, ""))}
								onKeyDown={(e) => {
									if (e.key === "Enter") adicionarUsuarioLimpar();
								}}
							/>
							<Button onClick={adicionarUsuarioLimpar} disabled={!novoUsuarioId.trim() || buscandoUsuario} className="shrink-0">
								{buscandoUsuario ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <UserPlus className="mr-2 h-4 w-4" />}
								Adicionar
							</Button>
						</div>
						{limparConfig.usuariosPermitidos.length > 0 && (
							<div className="divide-y divide-border border border-border bg-background">
								{limparConfig.usuariosPermitidos.map((id) => {
									const u = usuariosInfo[id];
									return (
										<div key={id} className="flex items-center gap-3 px-3 py-2 text-sm">
											<FotoUsuario src={u?.avatar} />
											<div className="min-w-0 flex-1">
												<p className="truncate font-medium">
													{u?.nome || id}
													{u?.username && <span className="ml-1.5 text-xs text-muted-foreground">@{u.username}</span>}
												</p>
												{u?.nome && <p className="truncate font-mono text-xs text-muted-foreground">{id}</p>}
											</div>
											<Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={() => removerUsuarioLimpar(id)} aria-label={`Remover ${u?.nome || id}`}>
												<X className="h-4 w-4" />
											</Button>
										</div>
									);
								})}
							</div>
						)}
					</Campo>

					<div className="divide-y divide-border border border-border bg-background">
						<SettingRow className="border-0" label="Liberar quem tem Gerenciar Mensagens" description="Além da lista acima, quem tem essa permissão no canal também pode usar.">
							<Switch
								aria-label="Liberar quem tem Gerenciar Mensagens"
								checked={limparConfig.permitirGerenciarMensagens}
								onCheckedChange={(permitirGerenciarMensagens) => setLimparConfig({ ...limparConfig, permitirGerenciarMensagens })}
							/>
						</SettingRow>
						<SettingRow className="border-0" label="Proteger mensagens fixadas" description="Mensagens fixadas nunca são apagadas pelo /clear.">
							<Switch aria-label="Proteger mensagens fixadas" checked={limparConfig.ignorarFixadas} onCheckedChange={(ignorarFixadas) => setLimparConfig({ ...limparConfig, ignorarFixadas })} />
						</SettingRow>
						<SettingRow className="border-0" label="Limite por uso" description="Máximo de mensagens apagadas de uma vez (1 a 1000).">
							<CampoNumero className="w-32" rotulo="Limite por uso" min={1} max={1000} valor={limparConfig.limiteMaximo} onChange={(limiteMaximo) => setLimparConfig({ ...limparConfig, limiteMaximo })} />
						</SettingRow>
					</div>

					<Campo label="Canal de logs" ajuda="Opcional. Registra quem usou o /clear, onde, o filtro e quantas mensagens saíram.">
						<div className="flex items-center gap-2">
							<ChannelPicker
								canais={limparCanais}
								selecionados={limparConfig.canalLogs ? [limparConfig.canalLogs] : []}
								onChange={(ids) => setLimparConfig({ ...limparConfig, canalLogs: ids[0] || null })}
								multiplo={false}
								placeholder="Sem canal de logs"
							/>
							{limparConfig.canalLogs && (
								<Button variant="ghost" size="icon" className="shrink-0" onClick={() => setLimparConfig({ ...limparConfig, canalLogs: null })} aria-label="Remover canal de logs">
									<X className="h-4 w-4" />
								</Button>
							)}
						</div>
					</Campo>
				</GlassPanel>
			)}

			{aba === "clear" && (
				<GlassPanel title="Comando Clear" description="Cada pessoa limpa as próprias mensagens." icon={Trash2} bodyClassName="space-y-6">
					<div className="divide-y divide-border border border-border bg-background">
						<SettingRow className="border-0" label="Ativar comando" description="Quem usar apaga as próprias últimas 200 mensagens.">
							<Switch aria-label="Ativar Clear" checked={clearConfig.ativo} onCheckedChange={(ativo) => setClearConfig({ ...clearConfig, ativo })} />
						</SettingRow>
						<SettingRow className="border-0" label="Usar o prefixo cl" description="O comando roda ao digitar apenas cl.">
							<Switch aria-label="Usar o prefixo cl" checked={clearConfig.usarPrefix} onCheckedChange={(usarPrefix) => setClearConfig({ ...clearConfig, usarPrefix })} />
						</SettingRow>
						<SettingRow className="border-0" label="Apagar a mensagem do comando" description="Remove a mensagem de quem usou depois de executar.">
							<Switch aria-label="Apagar a mensagem do comando" checked={clearConfig.apagarMensagem} onCheckedChange={(apagarMensagem) => setClearConfig({ ...clearConfig, apagarMensagem })} />
						</SettingRow>
					</div>

					<Campo label="Frases personalizadas" ajuda="Palavras ou frases que ativam o comando.">
						<div className="flex flex-col gap-2 sm:flex-row">
							<Input
								placeholder="Digite uma frase..."
								aria-label="Nova frase"
								value={novaFrase}
								onChange={(e) => setNovaFrase(e.target.value)}
								onKeyDown={(e) => {
									if (e.key === "Enter") adicionarFrase();
								}}
							/>
							<Button onClick={adicionarFrase} disabled={!novaFrase.trim()} className="shrink-0">
								<Plus className="mr-2 h-4 w-4" />
								Adicionar
							</Button>
						</div>
						{clearConfig.frasesCustomizadas.length > 0 && (
							<div className="flex flex-wrap gap-1.5">
								{clearConfig.frasesCustomizadas.map((frase) => (
									<button key={frase} type="button" aria-label={`Remover ${frase}`} onClick={() => removerFrase(frase)} className="max-w-full">
										<Badge variant="secondary" className="max-w-full gap-1.5 normal-case tracking-normal hover:border-forte hover:text-foreground">
											<span className="truncate">{frase}</span>
											<X className="h-3 w-3 shrink-0" />
										</Badge>
									</button>
								))}
							</div>
						)}
					</Campo>

					<div className="flex items-start gap-3 border border-forte p-4">
						<Info className="mt-0.5 h-4 w-4 shrink-0" />
						<div className="space-y-1">
							<p className="text-sm font-medium">Disponível em todos os canais</p>
							<p className="text-sm text-muted-foreground">Qualquer pessoa pode usar em qualquer canal do servidor. Use as permissões de cargos para controlar o acesso.</p>
						</div>
					</div>
				</GlassPanel>
			)}

			{aba === "nuke" && (
				<GlassPanel title="Comando Nuke" description="Recria o canal removendo todas as mensagens." icon={Zap} bodyClassName="space-y-6">
					<SettingRow label="Ativar comando" description="Permite recriar canais apagando todas as mensagens.">
						<Switch aria-label="Ativar Nuke" checked={nukeConfig.ativo} onCheckedChange={(ativo) => setNukeConfig({ ...nukeConfig, ativo })} />
					</SettingRow>

					<div className="flex items-start gap-3 border border-destructive p-4">
						<AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
						<div className="space-y-1">
							<p className="text-sm font-medium text-destructive">Comando perigoso</p>
							<p className="text-sm text-muted-foreground">O canal é apagado e recriado com as mesmas configurações. Todas as mensagens somem para sempre.</p>
						</div>
					</div>

					<Campo label="Cargos permitidos" ajuda="Só estes cargos podem usar o Nuke.">
						<RolePicker
							cargos={cargosDisponiveis
								.filter((cargo) => !cargo.managed && cargo.name !== "@everyone")
								.map((cargo) => ({
									id: cargo.id,
									nome: cargo.name || cargo.nome,
									cor: cargo.hexColor || cargo.color || "#99aab5",
								}))}
							selecionados={[]}
							onChange={(ids) => {
								if (ids[0]) adicionarCargo(ids[0]);
							}}
							multiplo={false}
							excluir={nukeConfig.cargosPermitidos}
							paraDar={false}
							placeholder="Adicionar cargo permitido..."
						/>
						{nukeConfig.cargosPermitidos.length > 0 && (
							<div className="flex flex-wrap gap-1.5">
								{nukeConfig.cargosPermitidos.map((cargoId) => {
									const cargo = getCargo(cargoId);
									return cargo ? (
										<RoleChip
											key={cargoId}
											cargo={{
												id: cargo.id,
												nome: cargo.name || cargo.nome,
												cor: cargo.hexColor || cargo.color || "#99aab5",
											}}
											onRemove={() => removerCargo(cargoId)}
										/>
									) : null;
								})}
							</div>
						)}
					</Campo>
				</GlassPanel>
			)}
		</div>
	);
}
