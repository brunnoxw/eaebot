"use client";
import { confirmar } from "@/components/Confirmar";
import React, { useState, useEffect } from "react";
import { PageHeader } from "@/components/PageHeader";
import { UnsavedChangesAlert } from "@/components/UnsavedChangesAlert";
import { Abas, Campo, EmptyState, FotoUsuario, GlassPanel, Section, SettingRow, StatTile, StatusPill } from "@/components/dash-ui";
import { CampoNumero } from "@/components/CampoNumero";
import { ChannelPicker, RoleChip, RolePicker, type CanalOpcao, type CargoOpcao } from "@/components/seletores";
import { Switch } from "@/components/ui/switch";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
	Star,
	Diamond,
	Users,
	Settings,
	Plus,
	Trash2,
	Edit3,
	Crown,
	Check,
	Activity,
	Sparkles,
	Phone,
	Shield,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { AdicionarVipDialog, BotoesVip } from "./AcoesVip";

interface CargoDiscord {
	id: string;
	name: string;
	color: string;
	position: number;
	icon: string | null;
	unicode_emoji: string | null;
	managed: boolean;
	mentionable: boolean;
	hoist: boolean;
	configurable: boolean;
}

interface CanalDiscord {
	id: string;
	nome: string;
	tipo: string;
}

interface TipoVip {
	_id?: string;
	nome: string;
	categoria: string;
	cargoSeparador: string;
	diasPadrao: number;
	atribuirCargo: boolean;
	cargoVip: string;
	status: "Ativo" | "Inativo";
	icone?: string;
	cor?: string;
	ordem: number;
}

interface UsuarioVip {
	_id: string;
	userID: string;
	username: string;
	avatar: string;
	tipoVip: string;
	dataInicio: string;
	dataFim: string;
	ativo: boolean;
	renovacoes: number;
	call?: {
		id: string | null;
		nome: string | null;
	};
	cargo?: {
		id: string | null;
		nome: string | null;
		emoji: string | null;
	};
}

interface VipConfiguracoes {
	ativo: boolean;
	canalLogs: string;
	notificarExpiracao: boolean;
	diasAvisoExpiracao: number;
	removerCargoExpirado: boolean;
	mensagemBoasVindas: string;
	mensagemExpiracao: string;
	cargosAutorizados: string[];
}

interface NovoVipForm {
	nome: string;
	categoria: string;
	cargoSeparador: string;
	diasPadrao: string;
	atribuirCargo: boolean;
	cargoVip: string;
}

const TIPO_CANAL: Record<string, number> = {
	texto: 0,
	voz: 2,
	categoria: 4,
	anuncio: 5,
	thread_anuncio: 10,
	thread_publico: 11,
	thread_privado: 12,
	palco: 13,
	forum: 15,
};

const ABAS: { id: "configuracoes" | "tipos" | "usuarios"; label: string; icone: typeof Settings }[] = [
	{ id: "configuracoes", label: "Configurações", icone: Settings },
	{ id: "tipos", label: "Tipos VIP", icone: Star },
	{ id: "usuarios", label: "Usuários VIP", icone: Users },
];

function hexDoCargo(cargo: any): string {
	const direto = cargo?.hexColor || (typeof cargo?.color === "string" ? cargo.color : "") || (typeof cargo?.cor === "string" ? cargo.cor : "");
	if (typeof direto === "string" && direto.startsWith("#") && direto.toLowerCase() !== "#000000") return direto;
	const n = typeof cargo?.cor === "number" ? cargo.cor : typeof cargo?.color === "number" ? cargo.color : 0;
	if (!n) return "#99aab5";
	return `#${n.toString(16).padStart(6, "0")}`;
}

function FormularioTipo({
	valores,
	onChange,
	cargos,
	excluirSeparador,
	categorias,
}: {
	valores: NovoVipForm;
	onChange: (p: Partial<NovoVipForm>) => void;
	cargos: CargoOpcao[];
	excluirSeparador: string[];
	categorias: CanalOpcao[];
}) {
	const separador = cargos.find((c) => c.id === valores.cargoSeparador);
	const cargoVip = cargos.find((c) => c.id === valores.cargoVip);
	return (
		<div className="grid gap-4">
			<Campo label="Nome do tipo *">
				<Input value={valores.nome} maxLength={80} placeholder="Ex: VIP Gold, VIP Premium..." onChange={(e) => onChange({ nome: e.target.value })} />
			</Campo>
			<Campo label="Categoria do Discord *" ajuda="Onde as calls VIP dos membros são criadas.">
				<ChannelPicker
					canais={categorias}
					multiplo={false}
					selecionados={valores.categoria ? [valores.categoria] : []}
					onChange={(ids) => onChange({ categoria: ids[0] || "" })}
					placeholder="Selecione uma categoria"
				/>
			</Campo>
			<Campo label="Cargo separador *" ajuda="Cargo usado como separador visual na hierarquia.">
				<RolePicker
					cargos={cargos}
					paraDar={false}
					multiplo={false}
					excluir={excluirSeparador}
					selecionados={valores.cargoSeparador ? [valores.cargoSeparador] : []}
					onChange={(ids) => onChange({ cargoSeparador: ids[0] || "" })}
					placeholder="Selecione um cargo"
				/>
				{separador && <RoleChip cargo={separador} onRemove={() => onChange({ cargoSeparador: "" })} />}
			</Campo>
			<Campo label="Duração padrão (dias)">
				<CampoNumero sufixo="dias" min={1} max={3650} className="max-w-[11rem]" valor={Number(valores.diasPadrao) || 30} onChange={(n) => onChange({ diasPadrao: String(n) })} />
			</Campo>
			<SettingRow label="Atribuir cargo VIP" description="Dar um cargo específico para este tipo.">
				<Switch checked={valores.atribuirCargo} onCheckedChange={(checked) => onChange({ atribuirCargo: checked, cargoVip: checked ? valores.cargoVip : "" })} />
			</SettingRow>
			{valores.atribuirCargo && (
				<Campo label="Cargo VIP">
					<RolePicker
						cargos={cargos}
						paraDar
						multiplo={false}
						selecionados={valores.cargoVip ? [valores.cargoVip] : []}
						onChange={(ids) => onChange({ cargoVip: ids[0] || "" })}
						placeholder="Selecione um cargo"
					/>
					{cargoVip && <RoleChip cargo={cargoVip} onRemove={() => onChange({ cargoVip: "" })} />}
				</Campo>
			)}
		</div>
	);
}

export default function VipPage() {
	const { toast } = useToast();

	const [configuracoes, setConfiguracoes] = useState<VipConfiguracoes>({
		ativo: false,
		canalLogs: "",
		notificarExpiracao: true,
		diasAvisoExpiracao: 3,
		removerCargoExpirado: true,
		mensagemBoasVindas: "Parabéns! Você agora é um membro VIP!",
		mensagemExpiracao: "Seu VIP expirou. Obrigado por ter sido um membro VIP!",
		cargosAutorizados: [],
	});

	const [originalConfiguracoes, setOriginalConfiguracoes] =
		useState<VipConfiguracoes>({
			ativo: false,
			canalLogs: "",
			notificarExpiracao: true,
			diasAvisoExpiracao: 3,
			removerCargoExpirado: true,
			mensagemBoasVindas: "Parabéns! Você agora é um membro VIP!",
			mensagemExpiracao:
				"Seu VIP expirou. Obrigado por ter sido um membro VIP!",
			cargosAutorizados: [],
		});

	const [tiposVip, setTiposVip] = useState<TipoVip[]>([]);
	const [usuariosVip, setUsuariosVip] = useState<UsuarioVip[]>([]);
	const [cargos, setCargos] = useState<CargoDiscord[]>([]);
	const [canais, setCanais] = useState<CanalDiscord[]>([]);
	const [loading, setLoading] = useState(false);
	const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
	const [abaAtiva, setAbaAtiva] = useState<
		"configuracoes" | "tipos" | "usuarios"
	>("configuracoes");

	const [dialogoNovoTipo, setDialogoNovoTipo] = useState(false);
	const [dialogoEditarTipo, setDialogoEditarTipo] = useState(false);
	const [tipoEditando, setTipoEditando] = useState<TipoVip | null>(null);

	const [novoTipoForm, setNovoTipoForm] = useState<NovoVipForm>({
		nome: "",
		categoria: "",
		cargoSeparador: "",
		diasPadrao: "30",
		atribuirCargo: false,
		cargoVip: "",
	});

	const carregarDados = async () => {
		setLoading(true);
		try {
			const [configRes, tiposRes, usuariosRes, cargosRes, canaisRes] =
				await Promise.all([
					api.get("/api/vips/config"),
					api.get("/api/vips/tipos"),
					api.get("/api/vips/usuarios"),
					api.get("/api/server/roles"),
					api.get("/api/server/channels"),
				]);

			if (configRes.success) {
				const configData = {
					...configRes.data,
					cargosAutorizados: configRes.data?.cargosAutorizados || [],
				};
				setConfiguracoes(configData);
				setOriginalConfiguracoes(configData);
			}

			if (tiposRes.success) {
				setTiposVip(tiposRes.data || []);
			}

			if (usuariosRes.success) {
				setUsuariosVip(usuariosRes.data || []);
			}

			if (cargosRes.success || cargosRes.sucesso) {
				const cargosData = cargosRes.roles || cargosRes.cargos || cargosRes.data || [];
				setCargos(
					(cargosData as any[]).map((c) => ({
						id: c.id,
						name: c.name || c.nome || "Cargo",
						color: hexDoCargo(c),
						position: c.position ?? 0,
						icon: c.icon ?? null,
						unicode_emoji: c.unicode_emoji || c.unicodeEmoji || null,
						managed: !!c.managed,
						mentionable: !!c.mentionable,
						hoist: !!c.hoist,
						configurable: c.configurable !== false,
					})),
				);
			}

			if (canaisRes.success || canaisRes.sucesso) {
				const canaisData = canaisRes.canais || canaisRes.data || [];
				setCanais(canaisData);
			}
		} catch (error) {
			console.error("Erro ao carregar dados:", error);
			toast({
				title: "Erro",
				description: "Erro ao carregar dados do VIP",
				variant: "destructive",
			});
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		const mudancas =
			JSON.stringify(configuracoes) !== JSON.stringify(originalConfiguracoes);
		setHasUnsavedChanges(mudancas);
	}, [configuracoes, originalConfiguracoes]);

	useEffect(() => {
		carregarDados();
	}, []);

	const salvarConfiguracoes = async () => {
		setLoading(true);
		try {
			const response = await api.post("/api/vips/config", { configuracoes });
			if (response.success) {
				setOriginalConfiguracoes(configuracoes);
				setHasUnsavedChanges(false);
				toast({
					title: "Sucesso",
					description: "Configurações do VIP salvas com sucesso!",
				});
			} else {
				toast({
					title: "Erro",
					description: response.error || "Erro ao salvar configurações",
					variant: "destructive",
				});
			}
		} catch (error) {
			console.error("Erro ao salvar configurações:", error);
			toast({
				title: "Erro",
				description: "Erro ao salvar configurações",
				variant: "destructive",
			});
		} finally {
			setLoading(false);
		}
	};

	const criarTipoVip = async () => {
		if (
			!novoTipoForm.nome ||
			!novoTipoForm.categoria ||
			!novoTipoForm.cargoSeparador
		) {
			toast({
				title: "Erro",
				description: "Preencha todos os campos obrigatórios",
				variant: "destructive",
			});
			return;
		}

		try {
			const novoTipo: Omit<TipoVip, "_id"> = {
				nome: novoTipoForm.nome,
				categoria: novoTipoForm.categoria,
				cargoSeparador: novoTipoForm.cargoSeparador,
				diasPadrao: parseInt(novoTipoForm.diasPadrao),
				atribuirCargo: novoTipoForm.atribuirCargo,
				cargoVip: novoTipoForm.cargoVip,
				status: "Ativo",
				ordem: tiposVip.length + 1,
			};

			const response = await api.post("/api/vips/tipos", { tipoVip: novoTipo });
			if (response.success) {
				setTiposVip(response.data || []);
				setDialogoNovoTipo(false);
				setNovoTipoForm({
					nome: "",
					categoria: "",
					cargoSeparador: "",
					diasPadrao: "30",
					atribuirCargo: false,
					cargoVip: "",
				});
				toast({
					title: "Sucesso",
					description: "Tipo VIP criado com sucesso!",
				});
			}
		} catch (error) {
			console.error("Erro ao criar tipo VIP:", error);
			toast({
				title: "Erro",
				description: "Erro ao criar tipo VIP",
				variant: "destructive",
			});
		}
	};

	const editarTipoVip = async () => {
		if (
			!tipoEditando ||
			!tipoEditando.nome ||
			!tipoEditando.categoria ||
			!tipoEditando.cargoSeparador
		) {
			toast({
				title: "Erro",
				description: "Preencha todos os campos obrigatórios",
				variant: "destructive",
			});
			return;
		}

		try {
			const response = await api.post("/api/vips/tipos", {
				tipoVip: tipoEditando,
				editando: true,
			});
			if (response.success) {
				setTiposVip(response.data || []);
				setDialogoEditarTipo(false);
				setTipoEditando(null);
				toast({
					title: "Sucesso",
					description: "Tipo VIP editado com sucesso!",
				});
			}
		} catch (error) {
			console.error("Erro ao editar tipo VIP:", error);
			toast({
				title: "Erro",
				description: "Erro ao editar tipo VIP",
				variant: "destructive",
			});
		}
	};

	const excluirTipoVip = async (id: string) => {
		if (!(await confirmar({ titulo: "Excluir este tipo de VIP?", descricao: "Não dá para desfazer.", acao: "Excluir", perigo: true }))) return;
		try {
			const response = await api.delete(`/api/vips/tipos/${id}`);
			if (response.success) {
				setTiposVip(tiposVip.filter((tipo) => tipo._id !== id));
				toast({
					title: "Sucesso",
					description: "Tipo VIP excluído com sucesso!",
				});
			}
		} catch (error) {
			console.error("Erro ao excluir tipo VIP:", error);
			toast({
				title: "Erro",
				description: "Erro ao excluir tipo VIP",
				variant: "destructive",
			});
		}
	};

	const alternarStatusTipo = async (
		id: string,
		novoStatus: "Ativo" | "Inativo"
	) => {
		try {
			const response = await api.put(`/api/vips/tipos/${id}`, {
				status: novoStatus,
			});
			if (response.success) {
				setTiposVip(
					tiposVip.map((tipo) =>
						tipo._id === id ? { ...tipo, status: novoStatus } : tipo
					)
				);
				toast({
					title: "Sucesso",
					description: `Tipo VIP ${novoStatus === "Ativo" ? "ativado" : "desativado"} com sucesso!`,
				});
			}
		} catch (error) {
			console.error("Erro ao alterar status:", error);
			toast({
				title: "Erro",
				description: "Erro ao alterar status do tipo VIP",
				variant: "destructive",
			});
		}
	};

	const obterNomeCategoria = (categoriaId: string) => {
		const categoria = canais.find(
			(c) => c.id === categoriaId && c.tipo === "categoria"
		);
		return categoria ? categoria.nome : categoriaId;
	};

	const formatarData = (data: string) => {
		return new Date(data).toLocaleDateString("pt-BR");
	};

	const calcularDiasRestantes = (dataFim: string) => {
		const agora = new Date();
		const fim = new Date(dataFim);
		const diffTime = fim.getTime() - agora.getTime();
		const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
		return diffDays;
	};
	const criarCallVip = async (userID: string) => {
		try {
			const response = await api.post(`/api/vips/usuarios/${userID}/call`, {});
			if (response.success) {
				await carregarDados();
				toast({
					title: "Sucesso",
					description: "Call VIP criada com sucesso!",
				});
			} else {
				toast({
					title: "Erro",
					description: response.error || "Erro ao criar call VIP",
					variant: "destructive",
				});
			}
		} catch (error) {
			console.error("Erro ao criar call VIP:", error);
			toast({
				title: "Erro",
				description: "Erro ao criar call VIP",
				variant: "destructive",
			});
		}
	};

	const criarCargoVip = async (userID: string) => {
		try {
			const response = await api.post(`/api/vips/usuarios/${userID}/role`, {});
			if (response.success) {
				await carregarDados();
				toast({
					title: "Sucesso",
					description: "Cargo VIP criado com sucesso!",
				});
			} else {
				toast({
					title: "Erro",
					description: response.error || "Erro ao criar cargo VIP",
					variant: "destructive",
				});
			}
		} catch (error) {
			console.error("Erro ao criar cargo VIP:", error);
			toast({
				title: "Erro",
				description: "Erro ao criar cargo VIP",
				variant: "destructive",
			});
		}
	};

	const deletarCallVip = async (userID: string) => {
		if (!(await confirmar({ titulo: "Apagar a call deste VIP?", descricao: "O canal some do Discord.", acao: "Apagar", perigo: true }))) return;
		try {
			const response = await api.delete(`/api/vips/usuarios/${userID}/call`);
			if (response.success) {
				await carregarDados();
				toast({
					title: "Sucesso",
					description: "Call VIP deletada com sucesso!",
				});
			} else {
				toast({
					title: "Erro",
					description: response.error || "Erro ao deletar call VIP",
					variant: "destructive",
				});
			}
		} catch (error) {
			console.error("Erro ao deletar call VIP:", error);
			toast({
				title: "Erro",
				description: "Erro ao deletar call VIP",
				variant: "destructive",
			});
		}
	};

	const deletarCargoVip = async (userID: string) => {
		if (!(await confirmar({ titulo: "Apagar o cargo deste VIP?", descricao: "O cargo some do Discord.", acao: "Apagar", perigo: true }))) return;
		try {
			const response = await api.delete(`/api/vips/usuarios/${userID}/role`);
			if (response.success) {
				await carregarDados();
				toast({
					title: "Sucesso",
					description: "Cargo VIP deletado com sucesso!",
				});
			} else {
				toast({
					title: "Erro",
					description: response.error || "Erro ao deletar cargo VIP",
					variant: "destructive",
				});
			}
		} catch (error) {
			console.error("Erro ao deletar cargo VIP:", error);
			toast({
				title: "Erro",
				description: "Erro ao deletar cargo VIP",
				variant: "destructive",
			});
		}
	};

	const cargosOpcao: CargoOpcao[] = cargos
		.filter((c) => c.name !== "@everyone")
		.map((c) => ({ id: c.id, nome: c.name, cor: c.color || "#99aab5" }));
	const idsManaged = cargos.filter((c) => c.managed).map((c) => c.id);
	const canaisOpcao: CanalOpcao[] = canais.map((c) => ({
		id: c.id,
		nome: c.nome,
		tipo: TIPO_CANAL[c.tipo] ?? 0,
	}));
	const canaisTexto = canaisOpcao.filter((c) => c.tipo === 0 || c.tipo === 5);
	const categorias = canaisOpcao.filter((c) => c.tipo === 4);
	const cargoPorId = new Map(cargosOpcao.map((c) => [c.id, c]));

	return (
		<div className={cn("relative space-y-6 p-4 md:p-6", hasUnsavedChanges && "pb-24")}>
			<PageHeader
				eyebrow="Comunidade"
				title="Sistema VIP"
				description="Tipos de VIP, membros ativos e quem pode conceder o benefício."
				icon={Crown}
				actions={<StatusPill active={configuracoes.ativo} activeLabel="Sistema ativo" inactiveLabel="Sistema desligado" />}
			/>
			<UnsavedChangesAlert
				onSave={salvarConfiguracoes}
				onDiscard={() => setConfiguracoes(originalConfiguracoes)}
				loading={loading}
				show={hasUnsavedChanges}
			/>

			<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
				<StatTile icon={Users} label="Total de VIPs" value={usuariosVip.length} />
				<StatTile icon={Sparkles} label="VIPs ativos" value={usuariosVip.filter((u) => u.ativo).length} />
				<StatTile icon={Diamond} label="Tipos ativos" value={tiposVip.filter((t) => t.status === "Ativo").length} />
				<StatTile icon={Activity} label="Sistema" value={configuracoes.ativo ? "Ativo" : "Inativo"} tone={configuracoes.ativo ? "primary" : "muted"} />
			</div>

			<Abas
				className="grid-cols-1"
				valor={abaAtiva}
				onChange={setAbaAtiva}
				abas={ABAS.map((a) => (a.id === "configuracoes" ? { ...a, ativo: configuracoes.ativo } : a))}
			/>

			{abaAtiva === "configuracoes" && (
				<div className="grid gap-6 lg:grid-cols-2">
					<Section label="Sistema">
						<GlassPanel title="Funcionamento" description="Comportamento básico do VIP." icon={Settings} bodyClassName="space-y-3">
							<SettingRow label="Sistema VIP ativo" description="Liga ou desliga a concessão e a expiração.">
								<Switch checked={configuracoes.ativo} onCheckedChange={(checked) => setConfiguracoes((prev) => ({ ...prev, ativo: checked }))} />
							</SettingRow>
							<Campo label="Canal de logs" ajuda="Onde o bot registra concessões, renovações e expirações.">
								<ChannelPicker
									canais={canaisTexto}
									multiplo={false}
									selecionados={configuracoes.canalLogs ? [configuracoes.canalLogs] : []}
									onChange={(ids) => setConfiguracoes((prev) => ({ ...prev, canalLogs: ids[0] || "" }))}
									placeholder="Selecione um canal"
								/>
							</Campo>
							<SettingRow label="Avisar antes de expirar" description="Envia uma mensagem quando o VIP está perto do fim.">
								<Switch
									checked={configuracoes.notificarExpiracao}
									onCheckedChange={(checked) => setConfiguracoes((prev) => ({ ...prev, notificarExpiracao: checked }))}
								/>
							</SettingRow>
							{configuracoes.notificarExpiracao && (
								<SettingRow label="Dias de aviso" description="Quantos dias antes da expiração o aviso sai.">
									<CampoNumero
										valor={configuracoes.diasAvisoExpiracao}
										min={1}
										max={30}
										className="w-20"
										onChange={(v) => setConfiguracoes((prev) => ({ ...prev, diasAvisoExpiracao: v }))}
									/>
								</SettingRow>
							)}
							<SettingRow label="Remover cargo ao expirar" description="Tira o cargo VIP automaticamente quando o prazo acaba.">
								<Switch
									checked={configuracoes.removerCargoExpirado}
									onCheckedChange={(checked) => setConfiguracoes((prev) => ({ ...prev, removerCargoExpirado: checked }))}
								/>
							</SettingRow>
						</GlassPanel>
					</Section>

					<Section label="Permissões">
						<GlassPanel title="Cargos autorizados" description="Quem pode dar VIP para outras pessoas." icon={Shield} bodyClassName="space-y-3">
							<Campo label="Cargos que podem conceder VIP" ajuda="Membros com estes cargos usam os comandos de VIP.">
								<RolePicker
									cargos={cargosOpcao}
									paraDar={false}
									selecionados={configuracoes.cargosAutorizados || []}
									onChange={(ids) => setConfiguracoes((prev) => ({ ...prev, cargosAutorizados: ids }))}
									placeholder="Adicionar cargo"
								/>
								<div className="flex flex-wrap gap-1.5">
									{(configuracoes.cargosAutorizados || []).map((id) => (
										<RoleChip
											key={id}
											cargo={cargoPorId.get(id) || { id, nome: "Cargo apagado", cor: "#99aab5" }}
											onRemove={() =>
												setConfiguracoes((prev) => ({
													...prev,
													cargosAutorizados: (prev.cargosAutorizados || []).filter((x) => x !== id),
												}))
											}
										/>
									))}
								</div>
							</Campo>
						</GlassPanel>
					</Section>
				</div>
			)}

			{abaAtiva === "tipos" && (
				<Section label="Tipos VIP">
					<GlassPanel
						title="Tipos configurados"
						description={`${tiposVip.length} tipo(s)`}
						icon={Star}
						action={
							<Dialog open={dialogoNovoTipo} onOpenChange={setDialogoNovoTipo}>
								<DialogTrigger asChild>
									<Button className="gap-2">
										<Plus className="h-4 w-4" />
										Novo tipo
									</Button>
								</DialogTrigger>
								<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[525px]">
									<DialogHeader>
										<DialogTitle>Criar tipo VIP</DialogTitle>
										<DialogDescription>Categoria, separador e duração deste benefício.</DialogDescription>
									</DialogHeader>
									<FormularioTipo
										valores={novoTipoForm}
										onChange={(p) => setNovoTipoForm((prev) => ({ ...prev, ...p }))}
										cargos={cargosOpcao}
										excluirSeparador={idsManaged}
										categorias={categorias}
									/>
									<DialogFooter>
										<Button variant="outline" onClick={() => setDialogoNovoTipo(false)}>
											Cancelar
										</Button>
										<Button onClick={criarTipoVip}>
											<Plus className="mr-2 h-4 w-4" />
											Criar tipo
										</Button>
									</DialogFooter>
								</DialogContent>
							</Dialog>
						}
						bodyClassName={tiposVip.length ? "divide-y divide-border p-0" : undefined}
					>
						{tiposVip.length === 0 ? (
							<EmptyState icon={Star} title="Nenhum tipo VIP" description="Crie um tipo para oferecer benefícios e calls exclusivas." />
						) : (
							tiposVip.map((tipo) => {
								const cargo = tipo.cargoVip ? cargoPorId.get(tipo.cargoVip) : undefined;
								return (
									<div key={tipo._id} className="flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-center">
										<div className="min-w-0 flex-1">
											<div className="flex flex-wrap items-center gap-2">
												<Diamond className="h-4 w-4 text-muted-foreground" />
												<p className="font-medium">{tipo.nome}</p>
												<StatusPill active={tipo.status === "Ativo"} />
											</div>
											<p className="mt-1 text-xs text-muted-foreground">
												{obterNomeCategoria(tipo.categoria)} · <span className="font-mono">{tipo.diasPadrao}</span> dias
												{tipo.atribuirCargo && cargo ? ` · cargo ${cargo.nome}` : " · sem cargo"}
											</p>
										</div>
										<div className="gap-1.5">
											<Button
												variant="ghost"
												size="sm"
												onClick={() => alternarStatusTipo(tipo._id!, tipo.status === "Ativo" ? "Inativo" : "Ativo")}
											>
												{tipo.status === "Ativo" ? "Desativar" : "Ativar"}
											</Button>
											<Button
												variant="ghost"
												size="icon"
												onClick={() => {
													setTipoEditando(tipo);
													setDialogoEditarTipo(true);
												}}
												aria-label="Editar tipo"
											>
												<Edit3 className="h-4 w-4" />
											</Button>
											<Button
												variant="ghost"
												size="icon"
												onClick={() => excluirTipoVip(tipo._id!)}
												className="text-destructive hover:text-destructive"
												aria-label="Excluir tipo"
											>
												<Trash2 className="h-4 w-4" />
											</Button>
										</div>
									</div>
								);
							})
						)}
					</GlassPanel>

					<Dialog open={dialogoEditarTipo} onOpenChange={setDialogoEditarTipo}>
						<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[525px]">
							<DialogHeader>
								<DialogTitle>Editar tipo VIP</DialogTitle>
								<DialogDescription>Altere categoria, separador, duração e cargo.</DialogDescription>
							</DialogHeader>
							{tipoEditando && (
								<FormularioTipo
									valores={{
										nome: tipoEditando.nome,
										categoria: tipoEditando.categoria,
										cargoSeparador: tipoEditando.cargoSeparador,
										diasPadrao: String(tipoEditando.diasPadrao ?? 30),
										atribuirCargo: tipoEditando.atribuirCargo,
										cargoVip: tipoEditando.cargoVip || "",
									}}
									onChange={(p) =>
										setTipoEditando((prev) => {
											if (!prev) return null;
											return {
												...prev,
												...(p.nome !== undefined ? { nome: p.nome } : {}),
												...(p.categoria !== undefined ? { categoria: p.categoria } : {}),
												...(p.cargoSeparador !== undefined ? { cargoSeparador: p.cargoSeparador } : {}),
												...(p.atribuirCargo !== undefined ? { atribuirCargo: p.atribuirCargo } : {}),
												...(p.cargoVip !== undefined ? { cargoVip: p.cargoVip } : {}),
												...(p.diasPadrao !== undefined ? { diasPadrao: parseInt(p.diasPadrao, 10) || prev.diasPadrao } : {}),
											};
										})
									}
									cargos={cargosOpcao}
									excluirSeparador={idsManaged}
									categorias={categorias}
								/>
							)}
							<DialogFooter>
								<Button variant="outline" onClick={() => setDialogoEditarTipo(false)}>
									Cancelar
								</Button>
								<Button onClick={editarTipoVip}>
									<Check className="mr-2 h-4 w-4" />
									Salvar
								</Button>
							</DialogFooter>
						</DialogContent>
					</Dialog>
				</Section>
			)}

			{abaAtiva === "usuarios" && (
				<Section label="Membros">
					<GlassPanel
						title="Usuários VIP"
						description={`${usuariosVip.length} membro(s)`}
						icon={Users}
						action={<AdicionarVipDialog tipos={tiposVip as any} onPronto={carregarDados} />}
						bodyClassName={usuariosVip.length ? "divide-y divide-border p-0" : undefined}
					>
						{usuariosVip.length === 0 ? (
							<EmptyState icon={Users} title="Nenhum usuário VIP" description="Conceda um VIP para começar a acompanhar prazos, calls e cargos." />
						) : (
							usuariosVip.map((usuario) => {
								const diasRestantes = calcularDiasRestantes(usuario.dataFim);
								const tipoVip = tiposVip.find((t) => t._id === usuario.tipoVip || t.nome === usuario.tipoVip);
								return (
									<div key={usuario._id} className="px-5 py-4">
										<div className="flex flex-wrap items-start gap-3">
											<FotoUsuario src={usuario.avatar} className="h-10 w-10" />
											<div className="min-w-0 flex-1 basis-40">
												<p className="truncate font-medium">{usuario.username}</p>
												<p className="mt-0.5 text-xs text-muted-foreground">
													{tipoVip?.nome || "Tipo não encontrado"} · <span className="font-mono">{formatarData(usuario.dataInicio)}</span> até <span className="font-mono">{formatarData(usuario.dataFim)}</span> · <span className="font-mono">{usuario.renovacoes}</span> renovação(ões)
												</p>
											</div>
											{usuario.ativo ? (
												diasRestantes > 0 ? (
													<Badge variant="outline">{diasRestantes} dia(s)</Badge>
												) : (
													<Badge variant="destructive">Expirado há {Math.abs(diasRestantes)} dia(s)</Badge>
												)
											) : (
												<Badge variant="secondary">Inativo</Badge>
											)}
										</div>
										<div className="mt-3 flex flex-wrap items-center gap-2">
											{usuario.ativo && <BotoesVip userID={usuario.userID} diasPadrao={tipoVip?.diasPadrao || 30} onPronto={carregarDados} />}
											{!usuario.call?.id ? (
												<Button variant="outline" size="sm" onClick={() => criarCallVip(usuario.userID)} className="gap-1.5">
													<Phone className="h-3.5 w-3.5" />
													Criar call
												</Button>
											) : (
												<Button variant="ghost" size="sm" onClick={() => deletarCallVip(usuario.userID)} className="gap-1.5 text-destructive hover:text-destructive">
													<Trash2 className="h-3.5 w-3.5" />
													Apagar call
												</Button>
											)}
											{!usuario.cargo?.id ? (
												<Button variant="outline" size="sm" onClick={() => criarCargoVip(usuario.userID)} className="gap-1.5">
													<Shield className="h-3.5 w-3.5" />
													Criar cargo
												</Button>
											) : (
												<Button variant="ghost" size="sm" onClick={() => deletarCargoVip(usuario.userID)} className="gap-1.5 text-destructive hover:text-destructive">
													<Trash2 className="h-3.5 w-3.5" />
													Apagar cargo
												</Button>
											)}
										</div>
									</div>
								);
							})
						)}
					</GlassPanel>
				</Section>
			)}
		</div>
	);
}
