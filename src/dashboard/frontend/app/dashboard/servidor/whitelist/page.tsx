"use client";
import { useState, useEffect } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Campo, GlassPanel, SettingRow, StatTile, StatusPill } from "@/components/dash-ui";
import { UnsavedChangesAlert } from "@/components/UnsavedChangesAlert";
import { ChannelPicker, RoleChip, RolePicker } from "@/components/seletores";
import { Switch } from "@/components/ui/switch";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import {
	Shield,
	Clock,
	UserCheck,
	Settings,
	Plus,
	CheckCircle
} from "lucide-react";
import { api } from "@/lib/api";
import { PainelMensagensVerificacao } from "./PainelMensagensVerificacao";
import { useMensagens } from "./useMensagens";
import { useToast } from "@/hooks/use-toast";
const discordColors = {
	primary: { bg: "#5865f2", text: "Azul (Primary)" },
	secondary: { bg: "#4f545c", text: "Cinza (Secondary)" },
	success: { bg: "#57f287", text: "Verde (Success)" },
	danger: { bg: "#ed4245", text: "Vermelho (Danger)" },
} as const;
interface WhitelistConfig {
	ativo: boolean;
	canalVerificacao: string;
	canalAprovacao: string;
	canalLogs: string;
	somenteUsuarioMarcado: boolean;
	codigosAtivo: boolean;
	dmAprovado: boolean;
	dmNegado: boolean;
	tipoPermissao: string;
}
interface WhitelistMensagem {
	titulo: string;
	descricao: string;
	cor: string;
	rodape: string;
	thumbnail: string;
	image: string;
	corBotaoVerificar: keyof typeof discordColors;
	corBotaoCodigo: keyof typeof discordColors;
}
interface WhitelistCargos {
	aprovadores: string[];
	membros: string[];
	permitidos: string[];
	codigos: string[];
}
interface Canal {
	id: string;
	nome: string;
	tipo: string;
}
interface Cargo {
	id: string;
	name: string;
	nome: string;
	hexColor: string;
	color: string;
	managed: boolean;
	position: number;
}
interface PedidoPendente {
	userID: string;
	username: string;
	avatar: string;
	status: string;
	dataInicio: string;
	usuarioMarcado?: string;
}
interface WhitelistStats {
	pedidosPendentes: number;
	verificadosHoje: number;
	taxaAprovacao: number;
	sistemaAtivo: boolean;
}
export default function WhitelistPage() {
	const { toast } = useToast();
	const mensagens = useMensagens();
	const [, setBotInfo] = useState({
		username: "",
		avatar: "",
		embedColor: "#FFFFFF",
	});
	const [serverInfo, setServerInfo] = useState({
		icon: "",
		name: "",
	});
	const [isLoading, setIsLoading] = useState(true);
	const [config, setConfig] = useState<WhitelistConfig>({
		ativo: false,
		canalVerificacao: "",
		canalAprovacao: "",
		canalLogs: "",
		somenteUsuarioMarcado: false,
		codigosAtivo: false,
		dmAprovado: true,
		dmNegado: true,
		tipoPermissao: "allow-except",
	});
	const [originalConfig, setOriginalConfig] = useState<WhitelistConfig>({
		ativo: false,
		canalVerificacao: "",
		canalAprovacao: "",
		canalLogs: "",
		somenteUsuarioMarcado: false,
		codigosAtivo: false,
		dmAprovado: true,
		dmNegado: true,
		tipoPermissao: "allow-except",
	});
	const [mensagem, setMensagem] = useState<WhitelistMensagem>({
		titulo: "Sistema de Verificação",
		descricao:
			"Bem-vindo ao servidor! Para acessar todos os canais, clique no botão abaixo para iniciar sua verificação.",
		cor: "#FFFFFF",
		rodape: "Sistema de Verificação • Clique no botão abaixo",
		thumbnail: "",
		image: "",
		corBotaoVerificar: "primary",
		corBotaoCodigo: "secondary",
	});
	const [originalMensagem, setOriginalMensagem] = useState<WhitelistMensagem>({
		titulo: "Sistema de Verificação",
		descricao:
			"Bem-vindo ao servidor! Para acessar todos os canais, clique no botão abaixo para iniciar sua verificação.",
		cor: "#FFFFFF",
		rodape: "Sistema de Verificação • Clique no botão abaixo",
		thumbnail: "",
		image: "",
		corBotaoVerificar: "primary",
		corBotaoCodigo: "secondary",
	});
	const [cargos, setCargos] = useState<WhitelistCargos>({
		aprovadores: [],
		membros: [],
		permitidos: [],
		codigos: [],
	});
	const [originalCargos, setOriginalCargos] = useState<WhitelistCargos>({
		aprovadores: [],
		membros: [],
		permitidos: [],
		codigos: [],
	});
	const [stats, setStats] = useState<WhitelistStats>({
		pedidosPendentes: 0,
		verificadosHoje: 0,
		taxaAprovacao: 0,
		sistemaAtivo: false,
	});
	const [canaisDisponiveis, setCanaisDisponiveis] = useState<Canal[]>([]);
	const [cargosDisponiveis, setCargosDisponiveis] = useState<Cargo[]>([]);
	const [saving, setSaving] = useState(false);
	const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
	const [cargoAprovadorSelecionado, setCargoAprovadorSelecionado] =
		useState("");
	const [cargoMembroSelecionado, setCargoMembroSelecionado] = useState("");
	const [cargoPermitidoSelecionado, setCargoPermitidoSelecionado] =
		useState("");
	const [cargoCodigoSelecionado, setCargoCodigoSelecionado] = useState("");
	useEffect(() => {
		fetchData();
	}, []);
	const fetchData = async () => {
		try {
			setIsLoading(true);
			const configResponse = await api.get("/api/whitelist/config");
			if (configResponse.success && configResponse.data) {
				const {
					configuracoes,
					cargos: cargosData,
					mensagem: mensagemData,
				} = configResponse.data;
				if (configuracoes) {
					setConfig(configuracoes);
					setOriginalConfig(configuracoes);
				}
				if (cargosData) {
					setCargos(cargosData);
					setOriginalCargos(cargosData);
				}
				if (mensagemData) {
					const mensagemCompleta = {
						titulo: "Sistema de Verificação",
						descricao:
							"Bem-vindo ao servidor! Para acessar todos os canais, clique no botão abaixo para iniciar sua verificação.",
						cor: "#FFFFFF",
						rodape: "Sistema de Verificação • Clique no botão abaixo",
						thumbnail: "",
						image: "",
						corBotaoVerificar: "primary",
						corBotaoCodigo: "secondary",
						...mensagemData,
					};
					setMensagem(mensagemCompleta);
					setOriginalMensagem(mensagemCompleta);
				}
			}
			if (!configResponse.data?.mensagem) {
				const mensagemResponse = await api.get("/api/whitelist/mensagem");
				if (mensagemResponse.success && mensagemResponse.data) {
					const mensagemCompleta = {
						titulo: "Sistema de Verificação",
						descricao:
							"Bem-vindo ao servidor! Para acessar todos os canais, clique no botão abaixo para iniciar sua verificação.",
						cor: "#FFFFFF",
						rodape: "Sistema de Verificação • Clique no botão abaixo",
						thumbnail: "",
						image: "",
						corBotaoVerificar: "primary",
						corBotaoCodigo: "secondary",
						...mensagemResponse.data,
					};
					setMensagem(mensagemCompleta);
					setOriginalMensagem(mensagemCompleta);
				}
			}
			const botResponse = await api.get("/api/bot/info");
			if (botResponse.success && botResponse.data) {
				console.log("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", botResponse);
				setBotInfo(botResponse.data);
			}

			const serverResponse = await api.get("/api/server/info");
			if (serverResponse.success && serverResponse.data) {
				setServerInfo({
					icon: serverResponse.data.iconURL || "",
					name: serverResponse.data.name || "",
				});
			}

			const canaisResponse = await api.get("/api/server/channels");
			if (canaisResponse.sucesso || canaisResponse.success) {
				const canaisData = canaisResponse.canais || canaisResponse.data || [];
				const canaisFormatados = canaisData
					.filter((canal: any) => canal.tipo === "texto")
					.map((canal: any) => ({
						id: canal.id,
						nome: canal.nome,
						tipo: canal.tipo,
					}));
				setCanaisDisponiveis(canaisFormatados);
			}
			const cargosResponse = await api.get("/api/server/roles");
			if (cargosResponse.success || cargosResponse.sucesso) {
				const cargosData =
					cargosResponse.roles ||
					cargosResponse.cargos ||
					cargosResponse.data ||
					[];
				setCargosDisponiveis(cargosData);
			}
			const pedidosResponse = await api.get("/api/whitelist/pedidos");
			if (pedidosResponse.success && pedidosResponse.data) {
			}
			const pedidosPendentesCount = pedidosResponse.success
				? pedidosResponse.data.length
				: 0;
			setStats({
				pedidosPendentes: pedidosPendentesCount,
				verificadosHoje: pedidosResponse.estatisticas?.verificadosHoje ?? 0,
				taxaAprovacao: pedidosResponse.estatisticas?.taxaAprovacao ?? 0,
				sistemaAtivo: config.ativo,
			});
		} catch (error) {
			console.error("Erro ao carregar dados:", error);
			toast({
				title: "Erro",
				description: "Erro ao carregar dados da verificação",
				variant: "destructive",
			});
		} finally {
			setIsLoading(false);
		}
	};
	useEffect(() => {
		const hasConfigChanges =
			JSON.stringify(config) !== JSON.stringify(originalConfig);
		const hasMensagemChanges =
			JSON.stringify(mensagem) !== JSON.stringify(originalMensagem);
		const hasCargosChanges =
			JSON.stringify(cargos) !== JSON.stringify(originalCargos);
		const hasChanges =
			hasConfigChanges || hasMensagemChanges || hasCargosChanges;
		setHasUnsavedChanges(hasChanges);
	}, [
		config,
		originalConfig,
		mensagem,
		originalMensagem,
		cargos,
		originalCargos,
	]);
	const salvarTudo = async () => {
		setSaving(true);
		try {
			if (hasUnsavedChanges) {
				const r = await api.post("/api/whitelist/config", { configuracoes: config, mensagem, cargos });
				if (!r.success) throw new Error(r.message);
				setOriginalConfig({ ...config });
				setOriginalMensagem({ ...mensagem });
				setOriginalCargos({ ...cargos });
				if (r.message?.startsWith("Salvo, mas")) toast({ title: "Atenção", description: r.message, variant: "destructive" });
			}
			if (mensagens.alterado) await mensagens.salvar();
		} finally {
			setSaving(false);
		}
	};
	const avisarErro = (titulo: string, e: any) => toast({ title: titulo, description: e?.message || "Tente de novo.", variant: "destructive" });
	const handleSave = async () => {
		try {
			await salvarTudo();
		} catch (e) {
			avisarErro("Erro ao salvar", e);
			throw e;
		}
	};
	const enviarPainel = async () => {
		try {
			if (temAlteracoes) await salvarTudo();
			const r = await api.post("/api/whitelist/send-message", { canalId: config.canalVerificacao });
			if (!r?.success) throw new Error(r?.message);
			toast({ title: "Painel enviado no canal!" });
		} catch (e) {
			avisarErro("Não foi possível enviar o painel", e);
		}
	};
	const temAlteracoes = hasUnsavedChanges || mensagens.alterado;
	const nomeCanal = (id: string) => canaisDisponiveis.find((c) => c.id === id)?.nome;
	const handleReset = () => {
		mensagens.descartar();
		setConfig({ ...originalConfig });
		setMensagem({ ...originalMensagem });
		setCargos({ ...originalCargos });
	};
	const adicionarCargo = (tipo: keyof WhitelistCargos, cargoId: string) => {
		const cargo = cargosDisponiveis.find((c) => c.id === cargoId);
		if (cargo && !cargos[tipo].includes(cargoId)) {
			setCargos((prev) => ({
				...prev,
				[tipo]: [...prev[tipo], cargoId],
			}));
		}
	};
	const removerCargo = (tipo: keyof WhitelistCargos, cargoId: string) => {
		setCargos((prev) => ({
			...prev,
			[tipo]: prev[tipo].filter((id) => id !== cargoId),
		}));
	};
	const getCargo = (cargoId: string) => {
		return cargosDisponiveis.find((c) => c.id === cargoId);
	};
	return (
		<div className={temAlteracoes ? "space-y-6 p-4 pb-24 md:p-6 md:pb-24" : "space-y-6 p-4 md:p-6"}>
			<PageHeader
				eyebrow="Membros"
				title="Sistema de Verificação"
				description="Verifique os novos membros antes de liberar os cargos deles."
				icon={Shield}
				actions={<StatusPill active={config.ativo} activeLabel="Sistema ativo" />}
			/>
			<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
				<StatTile icon={Clock} label="Membros pendentes" value={stats.pedidosPendentes} tone="amber" />
				<StatTile icon={UserCheck} label="Verificados hoje" value={stats.verificadosHoje} />
				<StatTile icon={Shield} label="Taxa de aprovação" value={stats.taxaAprovacao ? `${stats.taxaAprovacao}%` : "-"} />
				<StatTile
					icon={Settings}
					label="Status"
					value={
						<span className={config.ativo ? "text-base" : "text-base text-muted-foreground"}>
							{config.ativo ? "Online" : "Offline"}
						</span>
					}
				/>
			</div>
			<SettingRow className="bg-card" label="Ativar a verificação" description="Liga a verificação de quem entra no servidor.">
				<Switch
					checked={config.ativo}
					onCheckedChange={(checked) =>
						setConfig({ ...config, ativo: checked })
					}
				/>
			</SettingRow>
			<GlassPanel
				title="Canais"
				description="Onde cada parte da verificação acontece."
			>
				<div className="grid grid-cols-1 gap-5 md:grid-cols-3">
					<Campo label="Canal de verificação" ajuda="Onde a mensagem de verificação é enviada.">
						<ChannelPicker
							canais={canaisDisponiveis.map((canal) => ({
								id: canal.id,
								nome: canal.nome,
								tipo: 0,
							}))}
							selecionados={config.canalVerificacao ? [config.canalVerificacao] : []}
							onChange={(ids) =>
								setConfig({ ...config, canalVerificacao: ids[0] || "" })
							}
							multiplo={false}
							placeholder={isLoading ? "Carregando canais..." : "Selecione um canal..."}
						/>
					</Campo>
					<Campo label="Canal de aprovação" ajuda="Onde a equipe aprova ou nega os pedidos.">
						<ChannelPicker
							canais={[
								{ id: "disabled", nome: "Desativado" },
								...canaisDisponiveis.map((canal) => ({
									id: canal.id,
									nome: canal.nome,
									tipo: 0,
								})),
							]}
							selecionados={[config.canalAprovacao || "disabled"]}
							onChange={(ids) =>
								setConfig({ ...config, canalAprovacao: ids[0] || "disabled" })
							}
							multiplo={false}
							placeholder="Desativado"
						/>
					</Campo>
					<Campo label="Canal de logs" ajuda="Registro das verificações e das ações do sistema.">
						<ChannelPicker
							canais={[
								{ id: "disabled", nome: "Desativado" },
								...canaisDisponiveis.map((canal) => ({
									id: canal.id,
									nome: canal.nome,
									tipo: 0,
								})),
							]}
							selecionados={[config.canalLogs || "disabled"]}
							onChange={(ids) =>
								setConfig({ ...config, canalLogs: ids[0] || "disabled" })
							}
							multiplo={false}
							placeholder="Desativado"
						/>
					</Campo>
				</div>
			</GlassPanel>
			<GlassPanel
				title="Aprovação"
				description="Quem pode aprovar ou negar um pedido."
			>
				<div className="space-y-4">
					<SettingRow
						label="Só o usuário marcado pode verificar"
						description={
							config.somenteUsuarioMarcado
								? "Apenas quem foi marcado no pedido aprova ou nega."
								: "Qualquer membro com os cargos definidos abaixo aprova ou nega."
						}
					>
						<Switch
							checked={config.somenteUsuarioMarcado}
							onCheckedChange={(checked) =>
								setConfig({ ...config, somenteUsuarioMarcado: checked })
							}
						/>
					</SettingRow>
					{!config.somenteUsuarioMarcado && (
						<Campo caixa label="Cargos que aprovam ou negam" ajuda="Vazio, todos os membros podem aprovar e negar.">
							<div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
								<RolePicker
									cargos={cargosDisponiveis
										.filter((cargo) => !cargo.managed && cargo.name !== "@everyone")
										.sort((a, b) => b.position - a.position)
										.map((cargo) => ({
											id: cargo.id,
											nome: cargo.name || cargo.nome,
											cor: cargo.hexColor || cargo.color || "#99aab5",
										}))}
									selecionados={cargoAprovadorSelecionado ? [cargoAprovadorSelecionado] : []}
									onChange={(ids) => setCargoAprovadorSelecionado(ids[0] || "")}
									multiplo={false}
									paraDar={false}
									placeholder={isLoading ? "Carregando cargos..." : "Selecione um cargo..."}
								/>
								<Button className="sm:h-11"
									onClick={() => {
										if (cargoAprovadorSelecionado) {
											const cargo = cargosDisponiveis.find(
												(c) => c.id === cargoAprovadorSelecionado
											);
											if (cargo) {
												adicionarCargo(
													"aprovadores",
													cargoAprovadorSelecionado
												);
												setCargoAprovadorSelecionado("");
											}
										}
									}}
									disabled={!cargoAprovadorSelecionado}
								>
									<Plus className="h-4 w-4 mr-2" />
									Adicionar
								</Button>
							</div>
							<div className="flex flex-wrap gap-1.5">
								{cargos.aprovadores.map((cargoId) => {
									const cargo = getCargo(cargoId);
									return cargo ? (
										<RoleChip
											key={cargoId}
											cargo={{
												id: cargoId,
												nome: cargo.name || cargo.nome,
												cor: cargo.hexColor || cargo.color || "#99aab5",
											}}
											onRemove={() => removerCargo("aprovadores", cargoId)}
										/>
									) : null;
								})}
								{cargos.aprovadores.length === 0 && (
									<p className="text-sm text-muted-foreground">
										Todos os membros podem aprovar e negar.
									</p>
								)}
							</div>
						</Campo>
					)}
					<div className="flex items-start gap-3 border border-forte bg-background p-4 text-sm">
						{config.somenteUsuarioMarcado ? (
							<Shield className="mt-0.5 h-4 w-4 shrink-0" />
						) : (
							<UserCheck className="mt-0.5 h-4 w-4 shrink-0" />
						)}
						<div className="min-w-0">
							<p className="font-semibold">
								{config.somenteUsuarioMarcado ? "Aprovação específica" : "Aprovação por cargo"}
							</p>
							<p className="mt-1 text-xs leading-relaxed text-muted-foreground">
								{config.somenteUsuarioMarcado
									? "Ao pedir a verificação, a pessoa marca alguém. Só quem foi marcado aprova ou nega o pedido."
									: "Qualquer membro com um dos cargos acima aprova ou nega os pedidos de verificação."}
							</p>
						</div>
					</div>
				</div>
			</GlassPanel>
			<GlassPanel
				title="Quem pode pedir a verificação"
				description="Quais cargos conseguem pedir a verificação."
			>
				<div className="space-y-4">
					<Campo label="Tipo de permissão">
						<Select
							value={config.tipoPermissao}
							onValueChange={(value) =>
								setConfig({ ...config, tipoPermissao: value })
							}
						>
							<SelectTrigger>
								<SelectValue placeholder="Permitir todos, exceto" />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="allow-except">
									Permitir todos, exceto
								</SelectItem>
								<SelectItem value="allow-only">Permitir apenas</SelectItem>
								<SelectItem value="allow-all">Permitir todos</SelectItem>
							</SelectContent>
						</Select>
					</Campo>
					<div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
						<RolePicker
							cargos={cargosDisponiveis
								.filter((cargo) => !cargo.managed && cargo.name !== "@everyone")
								.sort((a, b) => b.position - a.position)
								.map((cargo) => ({
									id: cargo.id,
									nome: cargo.name || cargo.nome,
									cor: cargo.hexColor || cargo.color || "#99aab5",
								}))}
							selecionados={cargoPermitidoSelecionado ? [cargoPermitidoSelecionado] : []}
							onChange={(ids) => setCargoPermitidoSelecionado(ids[0] || "")}
							multiplo={false}
							paraDar={false}
							placeholder={isLoading ? "Carregando cargos..." : "Selecione um cargo..."}
						/>
						<Button className="sm:h-11"
							onClick={() => {
								if (cargoPermitidoSelecionado) {
									const cargo = cargosDisponiveis.find(
										(c) => c.id === cargoPermitidoSelecionado
									);
									if (cargo) {
										adicionarCargo("permitidos", cargoPermitidoSelecionado);
										setCargoPermitidoSelecionado("");
									}
								}
							}}
							disabled={!cargoPermitidoSelecionado}
						>
							<Plus className="h-4 w-4 mr-2" />
							Adicionar
						</Button>
					</div>
					<div className="flex flex-wrap gap-1.5">
						{cargos.permitidos.map((cargoId) => {
							const cargo = getCargo(cargoId);
							return cargo ? (
								<RoleChip
									key={cargoId}
									cargo={{
										id: cargoId,
										nome: cargo.name || cargo.nome,
										cor: cargo.hexColor || cargo.color || "#99aab5",
									}}
									onRemove={() => removerCargo("permitidos", cargoId)}
								/>
							) : null;
						})}
					</div>
				</div>
			</GlassPanel>
			<GlassPanel
				title="Cargos de membro verificado"
				description="Dados a quem for aprovado."
			>
				<div className="space-y-4">
					<div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
						<RolePicker
							cargos={cargosDisponiveis
								.filter((cargo) => !cargo.managed && cargo.name !== "@everyone")
								.sort((a, b) => b.position - a.position)
								.map((cargo) => ({
									id: cargo.id,
									nome: cargo.name || cargo.nome,
									cor: cargo.hexColor || cargo.color || "#99aab5",
								}))}
							selecionados={cargoMembroSelecionado ? [cargoMembroSelecionado] : []}
							onChange={(ids) => setCargoMembroSelecionado(ids[0] || "")}
							multiplo={false}
							placeholder={isLoading ? "Carregando cargos..." : "Selecione um cargo..."}
						/>
						<Button className="sm:h-11"
							onClick={() => {
								if (cargoMembroSelecionado) {
									const cargo = cargosDisponiveis.find(
										(c) => c.id === cargoMembroSelecionado
									);
									if (cargo) {
										adicionarCargo("membros", cargoMembroSelecionado);
										setCargoMembroSelecionado("");
									}
								}
							}}
							disabled={!cargoMembroSelecionado}
						>
							<Plus className="h-4 w-4 mr-2" />
							Adicionar
						</Button>
					</div>
					<div className="flex flex-wrap gap-1.5">
						{cargos.membros.map((cargoId) => {
							const cargo = getCargo(cargoId);
							return cargo ? (
								<RoleChip
									key={cargoId}
									cargo={{
										id: cargoId,
										nome: cargo.name || cargo.nome,
										cor: cargo.hexColor || cargo.color || "#99aab5",
									}}
									onRemove={() => removerCargo("membros", cargoId)}
								/>
							) : null;
						})}
					</div>
				</div>
			</GlassPanel>
			<GlassPanel
				title="Tipo de verificação"
				description="Como os membros são verificados."
			>
				<SettingRow label="Verificação por usuário" description="Alguém da equipe aprova cada pedido.">
					<CheckCircle className="h-5 w-5" />
				</SettingRow>
			</GlassPanel>
			<GlassPanel
				title="Códigos"
				description="Um código verifica uma pessoa sem passar pela aprovação."
			>
				<div className="space-y-4">
					<SettingRow
						label="Ativar códigos"
						description="Quem tem um destes cargos usa o botão de código do painel para gerar um código. Cada código verifica uma pessoa e vale 24 horas."
					>
						<Switch
							checked={config.codigosAtivo}
							onCheckedChange={(checked) =>
								setConfig({ ...config, codigosAtivo: checked })
							}
						/>
					</SettingRow>
					{config.codigosAtivo && (
						<div className="space-y-4">
							<div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
								<RolePicker
									cargos={cargosDisponiveis
										.filter((cargo) => !cargo.managed && cargo.name !== "@everyone")
										.sort((a, b) => b.position - a.position)
										.map((cargo) => ({
											id: cargo.id,
											nome: cargo.name || cargo.nome,
											cor: cargo.hexColor || cargo.color || "#99aab5",
										}))}
									selecionados={cargoCodigoSelecionado ? [cargoCodigoSelecionado] : []}
									onChange={(ids) => setCargoCodigoSelecionado(ids[0] || "")}
									multiplo={false}
									paraDar={false}
									placeholder={isLoading ? "Carregando cargos..." : "Cargos que podem criar código"}
								/>
								<Button className="sm:h-11"
									onClick={() => {
										if (cargoCodigoSelecionado) {
											const cargo = cargosDisponiveis.find(
												(c) => c.id === cargoCodigoSelecionado
											);
											if (cargo) {
												adicionarCargo("codigos", cargoCodigoSelecionado);
												setCargoCodigoSelecionado("");
											}
										}
									}}
									disabled={!cargoCodigoSelecionado}
								>
									<Plus className="h-4 w-4 mr-2" />
									Adicionar
								</Button>
							</div>
							<div className="flex flex-wrap gap-1.5">
								{cargos.codigos.map((cargoId) => {
									const cargo = getCargo(cargoId);
									return cargo ? (
										<RoleChip
											key={cargoId}
											cargo={{
												id: cargoId,
												nome: cargo.name || cargo.nome,
												cor: cargo.hexColor || cargo.color || "#99aab5",
											}}
											onRemove={() => removerCargo("codigos", cargoId)}
										/>
									) : null;
								})}
							</div>
						</div>
					)}
				</div>
			</GlassPanel>
			<PainelMensagensVerificacao
				dados={mensagens.dados}
				erro={mensagens.erro}
				onRecarregar={mensagens.carregar}
				valores={mensagens.valores}
				onMudar={mensagens.mudar}
				canais={{ painel: nomeCanal(config.canalVerificacao), ficha: nomeCanal(config.canalAprovacao) }}
				dms={{ dm_aprovado: config.dmAprovado, dm_negado: config.dmNegado }}
				onDm={(chave, ligada) => setConfig({ ...config, [chave === "dm_aprovado" ? "dmAprovado" : "dmNegado"]: ligada })}
				pendente={temAlteracoes}
				onEnviar={enviarPainel}
			/>
			<UnsavedChangesAlert
				show={temAlteracoes}
				onSave={handleSave}
				onDiscard={handleReset}
				loading={saving}
			/>
		</div>
	);
}
