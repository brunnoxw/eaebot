"use client";
import { confirmar } from "@/components/Confirmar";
import React from "react";
import { PageHeader } from "@/components/PageHeader";
import { UnsavedChangesAlert } from "@/components/UnsavedChangesAlert";
import { Campo, Carregando, EmptyState, FotoUsuario, GlassPanel, Opcoes, SettingRow, StatTile } from "@/components/dash-ui";
import { ChannelPicker, RoleChip, RolePicker } from "@/components/seletores";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import {
	Instagram,
	Heart,
	TrendingUp, Trash2,
	AlertCircle,
	FileText,
	Plus,
	Shield,
	User as UserIcon,
	Search,
	Loader2,
	Copy,
	X,
	ChevronDown,
	ChevronRight,
	ExternalLink,
	Image,
	Video,
	RefreshCw,
	Settings,
	Wrench,
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { PainelMensagens } from "@/components/v2/PainelMensagens";
import type { MensagemDef, V2 } from "@/lib/types-v2";
import { Input } from "@/components/ui/input";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import { Comando } from "@/components/marca/Rotulo";
import { ControlesPagina, type Paginacao } from "@/components/Paginacao";
function PostCard({
	post,
	index,
	onRemove,
}: {
	post: PostData;
	index: number;
	onRemove: () => void;
}) {
	const [mediaUrl, setMediaUrl] = useState<string | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(false);
	const [isModalOpen, setIsModalOpen] = useState(false);
	const [isHovered, setIsHovered] = useState(false);
	const videoRef = useRef<HTMLVideoElement>(null);
	const modalVideoRef = useRef<HTMLVideoElement>(null);
	const { toast } = useToast();
	useEffect(() => {
		const fetchMediaUrl = async () => {
			try {
				setLoading(true);
				const response = await api.get(
					`/api/influencers/posts/${post.postID}/media`
				);
				if (response.sucesso && response.mediaUrl) {
					setMediaUrl(response.mediaUrl);
				} else {
					setError(true);
				}
			} catch (error) {
				console.error("Erro ao carregar mídia:", error);
				setError(true);
			} finally {
				setLoading(false);
			}
		};
		fetchMediaUrl();
	}, [post.postID]);
	useEffect(() => {
		if (videoRef.current && post.mediaType === "video") {
			if (isHovered) {
				videoRef.current.play().catch(() => {});
			} else {
				videoRef.current.pause();
				videoRef.current.currentTime = 0;
			}
		}
	}, [isHovered, post.mediaType]);
	const handleMouseEnter = () => {
		setIsHovered(true);
	};
	const handleMouseLeave = () => {
		setIsHovered(false);
	};
	return (
		<Card className="overflow-hidden bg-card">
			<div className="relative aspect-square bg-muted overflow-hidden">
				{loading ? (
					<div className="w-full h-full flex items-center justify-center">
						<div className="text-center space-y-2">
							<Loader2 className="h-6 w-6 animate-spin text-muted-foreground mx-auto" />
							<p className="text-xs text-muted-foreground">Carregando...</p>
						</div>
					</div>
				) : error ? (
					<div className="w-full h-full flex items-center justify-center">
						<div className="text-center space-y-2">
							<AlertCircle className="h-6 w-6 text-destructive mx-auto" />
							<p className="text-xs text-muted-foreground">Erro ao carregar</p>
						</div>
					</div>
				) : mediaUrl ? (
					<Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
						<DialogTrigger asChild>
							<div
								className="relative w-full h-full cursor-pointer group"
								onMouseEnter={handleMouseEnter}
								onMouseLeave={handleMouseLeave}
							>
								{post.mediaType === "video" ? (
									<video
										ref={videoRef}
										src={mediaUrl}
										className="w-full h-full object-cover"
										preload="metadata"
										muted
										loop
										onClick={(e) => e.preventDefault()}
										onError={() => setError(true)}
									>
										Seu navegador não suporta vídeo HTML5.
									</video>
								) : (
									<img
										src={mediaUrl}
										alt="Post"
										className="w-full h-full object-cover"
										onError={() => setError(true)}
									/>
								)}
								<div className="absolute inset-0 flex items-center justify-center">
									<div className="opacity-0 group-hover:opacity-100 border border-forte bg-background p-2 transition-opacity duration-200">
										<Search className="h-6 w-6 text-foreground" />
									</div>
								</div>
								<div className="absolute top-2 left-2 pointer-events-none">
									<Badge
										variant={
											post.mediaType === "video" ? "default" : "secondary"
										}
										className="gap-1"
									>
										{post.mediaType === "video" ? (
											<>
												<Video className="h-3 w-3" />
												Vídeo
											</>
										) : (
											<>
												<Image className="h-3 w-3" />
												Imagem
											</>
										)}
									</Badge>
								</div>
								<div className="absolute top-2 right-2 pointer-events-none">
									<Badge
										variant="outline"
										className="bg-background"
									>
										<Heart
											className="mr-1 h-3 w-3"
											fill="currentColor"
										/>
										{post.curtidas || 0}
									</Badge>
								</div>
							</div>
						</DialogTrigger>
						<DialogContent className="max-w-4xl w-full max-h-[90vh] p-0 overflow-hidden">
							<DialogHeader className="p-6 pb-2">
								<DialogTitle className="flex items-center gap-2">
									{post.mediaType === "video" ? (
										<Video className="h-5 w-5" />
									) : (
										<Image className="h-5 w-5" />
									)}
									Post #{index + 1} -{" "}
									{post.mediaType === "video" ? "Vídeo" : "Imagem"}
								</DialogTitle>
								<p className="text-sm text-muted-foreground">
									{new Date(post.createdAt).toLocaleDateString("pt-BR", {
										day: "2-digit",
										month: "long",
										year: "numeric",
										hour: "2-digit",
										minute: "2-digit",
									})}{" "}
									• {post.curtidas || 0} curtidas
								</p>
							</DialogHeader>
							<div className="flex items-center justify-center p-6 pt-2">
								{post.mediaType === "video" ? (
									<video
										ref={modalVideoRef}
										src={mediaUrl}
										className="max-w-full max-h-[70vh] w-auto h-auto"
										controls
										autoPlay
										playsInline
										onError={() => setError(true)}
									>
										Seu navegador não suporta vídeo HTML5.
									</video>
								) : (
									<img
										src={mediaUrl}
										alt="Post em tela cheia"
										className="max-w-full max-h-[70vh] w-auto h-auto object-contain"
										onError={() => setError(true)}
									/>
								)}
							</div>
						</DialogContent>
					</Dialog>
				) : (
					<div className="w-full h-full flex items-center justify-center">
						<div className="text-center space-y-2">
							{post.mediaType === "video" ? (
								<Video className="h-6 w-6 text-muted-foreground mx-auto" />
							) : (
								<Image className="h-6 w-6 text-muted-foreground mx-auto" />
							)}
							<p className="text-xs text-muted-foreground">
								Mídia indisponível
							</p>
						</div>
					</div>
				)}
			</div>
			<CardContent className="p-4 space-y-3">
				<div className="flex items-center justify-between">
					<div>
						<h4 className="text-sm font-semibold">Post <span className="font-mono">#{index + 1}</span></h4>
						<p className="font-mono text-[11px] text-muted-foreground">
							{new Date(post.createdAt).toLocaleDateString("pt-BR", {
								day: "2-digit",
								month: "short",
								year: "numeric",
								hour: "2-digit",
								minute: "2-digit",
							})}
						</p>
					</div>
				</div>
				<div className="flex items-center justify-between gap-2 border border-border bg-background px-3 py-1.5">
					<div className="flex min-w-0 items-center gap-2">
						<span className="rotulo text-muted-foreground">ID</span>
						<code className="truncate font-mono text-xs">{post.postID}</code>
					</div>
					<Button
						variant="ghost"
						size="icon"
						onClick={() => {
							navigator.clipboard.writeText(post.postID);
							toast({ title: "ID copiado!", duration: 1500 });
						}}
						className="h-8 w-8 shrink-0"
						aria-label="Copiar ID do post"
					>
						<Copy className="h-3 w-3" />
					</Button>
				</div>
				<div className="flex gap-2">
					{post.postMsgID && (
						<Button
							variant="outline"
							size="sm"
							onClick={() => {
								navigator.clipboard.writeText(post.postMsgID);
								toast({
									title: "ID da mensagem copiado!",
									description: "Use para encontrar no Discord",
									duration: 2000,
								});
							}}
							className="flex-1"
						>
							<ExternalLink className="h-3 w-3 mr-2" />
							Discord
						</Button>
					)}
					<TooltipProvider>
						<Tooltip>
							<TooltipTrigger asChild>
								<Button
									variant="outline"
									size="sm"
									onClick={onRemove}
									aria-label="Remover post"
									className="border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground"
								>
									<Trash2 className="h-3 w-3" />
								</Button>
							</TooltipTrigger>
							<TooltipContent>
								<p>Remover post</p>
							</TooltipContent>
						</Tooltip>
					</TooltipProvider>
				</div>
			</CardContent>
		</Card>
	);
}
interface InfluencerConfig {
	mensagem_post?: V2[] | null;
	canal_influencers: string | null;
	cargos_permissao: string[];
	permissoes: {
		tipo_permissao: "cargo" | "usuario";
		cargos_autorizados: string[];
		usuarios_autorizados: string[];
	};
}
interface InfluencerData {
	id: string;
	userID: string;
	username: string;
	displayName: string;
	tag: string;
	avatar: string;
	instagram: string | null;
	tiktok: string | null;
	curtidas: number;
	totalCurtidas: number;
	totalPosts: number;
	dadoPor: string;
	data: string;
	status: string;
	mediaType?: string;
	postID?: string;
	posts?: PostData[];
}
interface PostData {
	postID: string;
	postMsgID: string;
	mediaUrl: string;
	mediaType: "image" | "video";
	curtidas: number;
	createdAt: string;
	createdBy: string;
}
interface Stats {
	influencersAtivos: number;
	totalCurtidas: number;
	totalPosts: number;
	maisCurtido: {
		username: string;
		curtidas: number;
	} | null;
}
interface Channel {
	id: string;
	nome: string;
	tipo: string;
}
interface Role {
	id: string;
	name: string;
	nome: string;
	hexColor?: string;
	color?: string;
	managed?: boolean;
	position?: number;
}
interface UsuarioBuscado {
	id: string;
	username: string;
	global_name?: string;
	avatar: string;
	exists: boolean;
}
interface UsuarioAutorizado {
	id: string;
	username: string;
	global_name?: string;
	avatar: string;
	displayName: string;
}
export default function InfluencersPage() {
	const [config, setConfig] = useState<InfluencerConfig>({
		canal_influencers: null,
		cargos_permissao: [],
		permissoes: {
			tipo_permissao: "cargo",
			cargos_autorizados: [],
			usuarios_autorizados: [],
		},
	});
	const [originalConfig, setOriginalConfig] = useState<InfluencerConfig>({
		canal_influencers: null,
		cargos_permissao: [],
		permissoes: {
			tipo_permissao: "cargo",
			cargos_autorizados: [],
			usuarios_autorizados: [],
		},
	});
	const [def, setDef] = useState<MensagemDef | null>(null);
	const [stats, setStats] = useState<Stats>({
		influencersAtivos: 0,
		totalCurtidas: 0,
		totalPosts: 0,
		maisCurtido: null,
	});
	const [influencers, setInfluencers] = useState<InfluencerData[]>([]);
	const [channels, setChannels] = useState<Channel[]>([]);
	const [roles, setRoles] = useState<Role[]>([]);
	const [loading, setLoading] = useState(true);
	const [isLoading, setIsLoading] = useState(true);
	const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
	const [saving, setSaving] = useState(false);
	const [cargoAutorizadoSelecionado, setCargoAutorizadoSelecionado] =
		useState("");
	const [usuarioId, setUsuarioId] = useState("");
	const [usuarioBuscado, setUsuarioBuscado] = useState<UsuarioBuscado | null>(
		null
	);
	const [buscandoUsuario, setBuscandoUsuario] = useState(false);
	const [erroUsuario, setErroUsuario] = useState("");
	const [usuariosAutorizados, setUsuariosAutorizados] = useState<
		UsuarioAutorizado[]
	>([]);
	const [carregandoUsuarios, setCarregandoUsuarios] = useState(false);
	const [expandedInfluencers, setExpandedInfluencers] = useState<Set<string>>(
		new Set()
	);
	const [currentPage, setCurrentPage] = useState(1);
	const [paginacao, setPaginacao] = useState<Paginacao | null>(null);
	const [itemsPerPage, setItemsPerPage] = useState(20);
	const { toast } = useToast();
	useEffect(() => {
		loadData();
	}, []);
	useEffect(() => {
		loadInfluencers(currentPage);
	}, [currentPage]);

	const loadInfluencers = async (page: number = 1) => {
		try {
			setLoading(true);
			const influencersResponse = await api.get(
				`/api/influencers/list?pagina=${page}&limite=${itemsPerPage}`
			);
			if (influencersResponse.sucesso) {
				setInfluencers(influencersResponse.influencers || []);
				if (influencersResponse.paginacao) {
					setCurrentPage(influencersResponse.paginacao.pagina_atual);
					setPaginacao(influencersResponse.paginacao);
					setItemsPerPage(influencersResponse.paginacao.items_por_pagina);
				}
			}
		} catch (error) {
			console.error("Erro ao carregar influencers:", error);
			toast({
				title: "Erro",
				description: "Erro ao carregar influencers",
				variant: "destructive",
			});
		} finally {
			setLoading(false);
		}
	};
	useEffect(() => {
		if (
			config.permissoes.tipo_permissao === "usuario" &&
			config.permissoes.usuarios_autorizados.length > 0
		) {
			carregarUsuariosAutorizados();
		}
	}, [
		config.permissoes.usuarios_autorizados,
		config.permissoes.tipo_permissao,
	]);
	const loadData = async () => {
		try {
			setIsLoading(true);
			try {
				await api.post("/api/influencers/cleanup", {});
			} catch (error) {
				console.warn("Aviso: Erro ao executar limpeza automática:", error);
			}
			const configResponse = await api.get("/api/influencers/config");
			if (configResponse.sucesso) {
				const configData = configResponse.config || {
					canal_influencers: null,
					cargos_permissao: [],
					permissoes: {
						tipo_permissao: "cargo",
						cargos_autorizados: [],
						usuarios_autorizados: [],
					},
				};
				setConfig(configData);
				setOriginalConfig(configData);
				setDef(configResponse.mensagem || null);
				setStats(
					configResponse.stats || {
						influencersAtivos: 0,
						totalCurtidas: 0,
						totalPosts: 0,
						maisCurtido: null,
					}
				);
			}
			const influencersResponse = await api.get("/api/influencers/list");
			if (influencersResponse.sucesso) {
				setInfluencers(influencersResponse.influencers || []);
			}
			const channelsResponse = await api.get("/api/server/channels");
			if (channelsResponse.sucesso || channelsResponse.success) {
				const canaisData =
					channelsResponse.canais || channelsResponse.data || [];
				const canaisFormatados = canaisData
					.filter((canal: any) => canal.tipo === "texto")
					.map((canal: any) => ({
						id: canal.id,
						nome: canal.nome,
						tipo: canal.tipo,
					}));
				setChannels(canaisFormatados);
			}
			const rolesResponse = await api.get("/api/server/roles");
			if (rolesResponse.success || rolesResponse.sucesso) {
				const cargosData =
					rolesResponse.roles ||
					rolesResponse.cargos ||
					rolesResponse.data ||
					[];
				setRoles(cargosData);
			}
		} catch (error) {
			console.error("Erro ao carregar dados:", error);
			toast({
				title: "Erro",
				description: "Erro ao carregar configurações",
				variant: "destructive",
			});
		} finally {
			setIsLoading(false);
			setLoading(false);
		}
	};
	const carregarUsuariosAutorizados = async () => {
		if (config.permissoes.usuarios_autorizados.length === 0) {
			setUsuariosAutorizados([]);
			return;
		}
		setCarregandoUsuarios(true);
		const usuariosCarregados: UsuarioAutorizado[] = [];
		for (const userId of config.permissoes.usuarios_autorizados) {
			try {
				const result = await api.get(`/api/user/search/${userId}`);
				if (result.success && result.user) {
					usuariosCarregados.push({
						id: result.user.id,
						username: result.user.username,
						global_name: result.user.global_name,
						avatar: result.user.avatar,
						displayName: result.user.global_name || result.user.username,
					});
				}
			} catch (error) {
				console.error(`Erro ao carregar usuário ${userId}:`, error);
			}
		}
		setUsuariosAutorizados(usuariosCarregados);
		setCarregandoUsuarios(false);
	};
	useEffect(() => {
		const hasChanges =
			JSON.stringify(config) !== JSON.stringify(originalConfig);
		setHasUnsavedChanges(hasChanges);
	}, [config, originalConfig]);
	const handleConfigChange = (key: string, value: any) => {
		setConfig((prev) => {
			const newConfig = { ...prev };
			(newConfig as any)[key] = value;
			return newConfig;
		});
	};
	const handleSave = async () => {
		setSaving(true);
		try {
			const response = await api.put("/api/influencers/config", config);
			if (response.sucesso) {
				setOriginalConfig({ ...config });
				toast({
					title: "Sucesso",
					description: response.mensagem || "Configurações salvas com sucesso!",
				});
			} else {
				toast({
					title: "Erro",
					description: response.erro || "Erro ao salvar configurações",
					variant: "destructive",
				});
			}
		} catch (error) {
			console.error("Erro ao salvar:", error);
			toast({
				title: "Erro",
				description: "Erro de conexão ao salvar",
				variant: "destructive",
			});
		} finally {
			setSaving(false);
		}
	};
	const handleReset = () => {
		setConfig({ ...originalConfig });
	};
	const getCargo = (cargoId: string) => {
		return roles.find((c) => c.id === cargoId);
	};
	const buscarUsuario = async (userId: string) => {
		if (!userId.trim()) {
			setUsuarioBuscado(null);
			setErroUsuario("");
			return;
		}
		setBuscandoUsuario(true);
		setErroUsuario("");
		try {
			const result = await api.get(`/api/user/search/${userId}`);
			if (result.success) {
				setUsuarioBuscado(result.user);
			} else {
				setErroUsuario(result.message);
				setUsuarioBuscado(null);
			}
		} catch (error) {
			setErroUsuario("Erro ao buscar usuário");
			setUsuarioBuscado(null);
		} finally {
			setBuscandoUsuario(false);
		}
	};
	useEffect(() => {
		const timer = setTimeout(() => {
			if (config.permissoes.tipo_permissao === "usuario") {
				buscarUsuario(usuarioId);
			}
		}, 500);
		return () => clearTimeout(timer);
	}, [usuarioId, config.permissoes.tipo_permissao]);
	const adicionarCargoAutorizado = (cargoId: string) => {
		const cargo = roles.find((c) => c.id === cargoId);
		if (cargo && !config.permissoes.cargos_autorizados.includes(cargoId)) {
			handleConfigChange("permissoes", {
				...config.permissoes,
				cargos_autorizados: [...config.permissoes.cargos_autorizados, cargoId],
			});
		}
	};
	const removerCargoAutorizado = (cargoId: string) => {
		handleConfigChange("permissoes", {
			...config.permissoes,
			cargos_autorizados: config.permissoes.cargos_autorizados.filter(
				(id) => id !== cargoId
			),
		});
	};
	const adicionarUsuarioAutorizado = () => {
		if (
			usuarioBuscado &&
			!config.permissoes.usuarios_autorizados.includes(usuarioBuscado.id)
		) {
			handleConfigChange("permissoes", {
				...config.permissoes,
				usuarios_autorizados: [
					...config.permissoes.usuarios_autorizados,
					usuarioBuscado.id,
				],
			});
			const novoUsuario: UsuarioAutorizado = {
				id: usuarioBuscado.id,
				username: usuarioBuscado.username,
				global_name: usuarioBuscado.global_name,
				avatar: usuarioBuscado.avatar,
				displayName: usuarioBuscado.global_name || usuarioBuscado.username,
			};
			setUsuariosAutorizados((prev) => [...prev, novoUsuario]);
			setUsuarioId("");
			setUsuarioBuscado(null);
		}
	};
	const removerUsuarioAutorizado = (userId: string) => {
		handleConfigChange("permissoes", {
			...config.permissoes,
			usuarios_autorizados: config.permissoes.usuarios_autorizados.filter(
				(id) => id !== userId
			),
		});
		setUsuariosAutorizados((prev) => prev.filter((user) => user.id !== userId));
	};
	const handleRemoveInfluencer = async (id: string) => {
		if (!(await confirmar({ titulo: "Remover este influencer?", descricao: "Ele sai da lista e perde o acesso de influencer.", acao: "Remover", perigo: true }))) return;
		try {
			const response = await api.delete(`/api/influencers/${id}`);
			if (response.sucesso) {
				setInfluencers((prev) => prev.filter((inf) => inf.id !== id));
				toast({
					title: "Sucesso",
					description: response.mensagem || "Influencer removido com sucesso!",
				});
			} else {
				throw new Error(response.erro);
			}
		} catch (error) {
			console.error("Erro ao remover influencer:", error);
			toast({
				title: "Erro",
				description: "Erro ao remover influencer",
				variant: "destructive",
			});
		}
	};
	const handleRemovePost = async (influencerId: string, postId: string) => {
		if (!(await confirmar({ titulo: "Apagar este post?", descricao: "Não dá para desfazer.", acao: "Apagar", perigo: true }))) return;
		try {
			const response = await api.delete(
				`/api/influencers/${influencerId}/posts/${postId}`
			);
			if (response.sucesso) {
				setInfluencers((prev) =>
					prev.map((inf) => {
						if (inf.id === influencerId) {
							const updatedPosts =
								inf.posts?.filter((p) => p.postID !== postId) || [];
							return {
								...inf,
								posts: updatedPosts,
								totalPosts: Math.max(0, (inf.totalPosts || 0) - 1),
							};
						}
						return inf;
					})
				);
				toast({
					title: "Sucesso",
					description: response.mensagem || "Post removido com sucesso!",
				});
			} else {
				throw new Error(response.erro);
			}
		} catch (error) {
			console.error("Erro ao remover post:", error);
			toast({
				title: "Erro",
				description: "Erro ao remover post",
				variant: "destructive",
			});
		}
	};
	const toggleInfluencerExpansion = (influencerId: string) => {
		setExpandedInfluencers((prev) => {
			const newSet = new Set(prev);
			if (newSet.has(influencerId)) {
				newSet.delete(influencerId);
			} else {
				newSet.add(influencerId);
			}
			return newSet;
		});
	};
	const executarLimpeza = async () => {
		try {
			setIsLoading(true);
			const response = await api.post("/api/influencers/cleanup", {});
			if (response.sucesso) {
				toast({
					title: "Limpeza concluída",
					description: response.mensagem || "Limpeza executada com sucesso!",
				});
				await loadData();
			} else {
				toast({
					title: "Erro",
					description: response.erro || "Erro ao executar limpeza",
					variant: "destructive",
				});
			}
		} catch (error) {
			console.error("Erro na limpeza:", error);
			toast({
				title: "Erro",
				description: "Erro ao executar limpeza de posts órfãos",
				variant: "destructive",
			});
		} finally {
			setIsLoading(false);
		}
	};
	const recalcularTotais = async () => {
		try {
			setIsLoading(true);
			const response = await api.post("/api/influencers/recalculate", {});
			if (response.sucesso) {
				toast({
					title: "Recálculo concluído",
					description: response.mensagem || "Totais recalculados com sucesso!",
				});
				await loadData();
			} else {
				toast({
					title: "Erro",
					description: response.erro || "Erro ao recalcular totais",
					variant: "destructive",
				});
			}
		} catch (error) {
			console.error("Erro no recálculo:", error);
			toast({
				title: "Erro",
				description: "Erro ao recalcular totais",
				variant: "destructive",
			});
		} finally {
			setIsLoading(false);
		}
	};
	const corrigirValoresNegativos = async () => {
		try {
			setIsLoading(true);
			const response = await api.post("/api/influencers/fix-negative", {});
			if (response.sucesso) {
				toast({
					title: "Correção concluída",
					description:
						response.mensagem || "Valores negativos corrigidos com sucesso!",
				});
				await loadData();
			} else {
				toast({
					title: "Erro",
					description: response.erro || "Erro ao corrigir valores negativos",
					variant: "destructive",
				});
			}
		} catch (error) {
			console.error("Erro na correção:", error);
			toast({
				title: "Erro",
				description: "Erro ao corrigir valores negativos",
				variant: "destructive",
			});
		} finally {
			setIsLoading(false);
		}
	};
	if (loading || isLoading) {
		return (
			<div className="space-y-6 p-4 md:p-6">
				<PageHeader
					eyebrow="Comunidade"
					title="Sistema de Influencers"
					description="Configure o sistema de influencers do servidor."
					icon={Instagram}
				/>
				<Carregando />
			</div>
		);
	}
	return (
		<div className={cn("space-y-6 p-4 md:p-6", hasUnsavedChanges && "pb-24")}>
			<PageHeader
				eyebrow="Comunidade"
				title="Sistema de Influencers"
				description="Configure o sistema de influencers do servidor."
				icon={Instagram}
			/>
			<UnsavedChangesAlert show={hasUnsavedChanges} onSave={handleSave} onDiscard={handleReset} loading={saving} />
			<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
				<StatTile icon={Instagram} label="Influencers ativos" value={stats.influencersAtivos} />
				<StatTile icon={Heart} label="Total de curtidas" value={stats.totalCurtidas} />
				<StatTile icon={FileText} label="Total de posts" value={stats.totalPosts} />
				<StatTile
					icon={TrendingUp}
					label={`Mais curtido · ${stats.maisCurtido?.curtidas || 0} curtidas`}
					value={stats.maisCurtido?.username || "N/A"}
					tone="muted"
				/>
			</div>
			<GlassPanel
				title="Canal dos posts"
				description="Onde os posts de influencers são enviados."
				icon={Settings}
			>
				<ChannelPicker
					canais={channels.map((canal) => ({ id: canal.id, nome: canal.nome, tipo: 0 }))}
					selecionados={config.canal_influencers ? [config.canal_influencers] : []}
					onChange={(ids) => handleConfigChange("canal_influencers", ids[0] || null)}
					multiplo={false}
					placeholder="Selecione um canal..."
				/>
			</GlassPanel>
			{def && (
				<PainelMensagens
					titulo="Mensagem do post"
					descricao="Como o post aparece no canal."
					defs={{ influencer: def }}
					grupos={[{ titulo: "Post", chaves: ["influencer"] }]}
					valores={{ influencer: config.mensagem_post ?? null }}
					onChange={(_, valor) => handleConfigChange("mensagem_post", valor)}
				/>
			)}
			<GlassPanel
				title="Quem pode adicionar"
				description="Quem pode usar o comando /addinfluencer."
				icon={Shield}
			>
				<div className="space-y-6">
					<Opcoes
						valor={config.permissoes.tipo_permissao}
						onChange={(tipo_permissao) => handleConfigChange("permissoes", { ...config.permissoes, tipo_permissao })}
						opcoes={[
							{ id: "cargo", titulo: "Por cargo", descricao: "Quem tem um dos cargos escolhidos.", icone: Shield },
							{ id: "usuario", titulo: "Por usuário", descricao: "Só as pessoas da lista.", icone: UserIcon },
						]}
					/>
					{config.permissoes.tipo_permissao === "cargo" && (
						<Campo label="Cargos autorizados">
							<div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
								<RolePicker
									cargos={roles
										.filter((cargo) => !cargo.managed && (cargo.name || cargo.nome) !== "@everyone")
										.sort((a, b) => (b.position || 0) - (a.position || 0))
										.map((cargo) => ({
											id: cargo.id,
											nome: cargo.name || cargo.nome,
											cor: cargo.hexColor || cargo.color || "#99aab5",
										}))}
									selecionados={cargoAutorizadoSelecionado ? [cargoAutorizadoSelecionado] : []}
									onChange={(ids) => setCargoAutorizadoSelecionado(ids[0] || "")}
									multiplo={false}
									paraDar={false}
									placeholder={isLoading ? "Carregando cargos..." : "Selecione um cargo..."}
								/>
								<Button
									onClick={() => {
										if (cargoAutorizadoSelecionado) {
											adicionarCargoAutorizado(cargoAutorizadoSelecionado);
											setCargoAutorizadoSelecionado("");
										}
									}}
									disabled={!cargoAutorizadoSelecionado}
								>
									<Plus className="h-4 w-4 mr-2" />
									Adicionar
								</Button>
							</div>
							<div className="flex flex-wrap gap-2">
								{config.permissoes.cargos_autorizados.map((cargoId) => {
									const cargo = getCargo(cargoId);
									return cargo ? (
										<RoleChip
											key={cargoId}
											cargo={{
												id: cargoId,
												nome: cargo.name || cargo.nome,
												cor: cargo.hexColor || cargo.color || "#99aab5",
											}}
											onRemove={() => removerCargoAutorizado(cargoId)}
										/>
									) : null;
								})}
								{config.permissoes.cargos_autorizados.length === 0 && (
									<p className="text-sm text-muted-foreground">
										Nenhum cargo autorizado
									</p>
								)}
							</div>
						</Campo>
					)}
					{config.permissoes.tipo_permissao === "usuario" && (
						<Campo label="Usuários autorizados" ajuda="Cole o ID do Discord da pessoa.">
							<div className="relative">
								<Input
									placeholder="123456789012345678"
									aria-label="ID do usuário"
									value={usuarioId}
									onChange={(e) => setUsuarioId(e.target.value)}
									className="pr-10 font-mono"
								/>
								{buscandoUsuario && <Loader2 className="absolute right-3 top-3 h-4 w-4 animate-spin" />}
							</div>
							{erroUsuario && <p className="border border-destructive p-3 text-sm text-destructive">{erroUsuario}</p>}
							{usuarioBuscado && (
								<div className="flex flex-wrap items-center gap-3 border border-forte p-3">
									<FotoUsuario src={usuarioBuscado.avatar} className="h-10 w-10" />
									<div className="min-w-0 flex-1 basis-40">
										<p className="truncate text-sm font-semibold">
											{usuarioBuscado.global_name || usuarioBuscado.username}
											<span className="ml-1.5 text-xs font-normal text-muted-foreground">@{usuarioBuscado.username}</span>
										</p>
										<div className="flex items-center gap-1">
											<code className="truncate font-mono text-xs text-muted-foreground">{usuarioBuscado.id}</code>
											<Button
												variant="ghost"
												size="icon"
												onClick={() => {
													navigator.clipboard.writeText(usuarioBuscado.id);
													toast({ title: "ID copiado!", duration: 1500 });
												}}
												className="h-7 w-7 shrink-0"
												aria-label="Copiar ID"
											>
												<Copy className="h-3 w-3" />
											</Button>
										</div>
									</div>
									<Button onClick={adicionarUsuarioAutorizado} disabled={config.permissoes.usuarios_autorizados.includes(usuarioBuscado.id)} size="sm">
										<Plus className="mr-2 h-4 w-4" />
										{config.permissoes.usuarios_autorizados.includes(usuarioBuscado.id) ? "Já adicionado" : "Adicionar"}
									</Button>
								</div>
							)}
							{carregandoUsuarios && (
								<p className="flex items-center gap-2 text-sm text-muted-foreground">
									<Loader2 className="h-4 w-4 animate-spin" /> Carregando usuários...
								</p>
							)}
							{!carregandoUsuarios && usuariosAutorizados.length > 0 && (
								<div className="divide-y divide-border border border-border bg-background">
									{usuariosAutorizados.map((usuario) => (
										<div key={usuario.id} className="flex items-center gap-3 px-3 py-2.5">
											<FotoUsuario src={usuario.avatar} />
											<div className="min-w-0 flex-1">
												<p className="truncate text-sm font-medium">
													{usuario.displayName}
													<span className="ml-1.5 text-xs text-muted-foreground">@{usuario.username}</span>
												</p>
												<p className="truncate font-mono text-xs text-muted-foreground">{usuario.id}</p>
											</div>
											<Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={() => removerUsuarioAutorizado(usuario.id)} aria-label={`Remover ${usuario.displayName}`}>
												<X className="h-4 w-4" />
											</Button>
										</div>
									))}
								</div>
							)}
							{!carregandoUsuarios && config.permissoes.usuarios_autorizados.length > 0 && usuariosAutorizados.length === 0 && (
								<p className="text-sm text-destructive">Erro ao carregar dados dos usuários</p>
							)}
							{config.permissoes.usuarios_autorizados.length === 0 && <p className="text-sm text-muted-foreground">Nenhum usuário autorizado</p>}
						</Campo>
					)}
				</div>
			</GlassPanel>
			<GlassPanel title="Manutenção" description="Ferramentas para corrigir contagens e posts." icon={Wrench} bodyClassName="divide-y divide-border p-0">
				<SettingRow className="border-0 bg-transparent px-5" label="Limpar posts órfãos" description="Remove posts sem mensagem no Discord.">
					<Button size="sm" variant="outline" onClick={executarLimpeza} disabled={isLoading}>
						{isLoading ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Trash2 className="mr-1.5 h-4 w-4" />} Limpar
					</Button>
				</SettingRow>
				<SettingRow className="border-0 bg-transparent px-5" label="Recalcular totais" description="Conta de novo as curtidas e os posts.">
					<Button size="sm" variant="outline" onClick={recalcularTotais} disabled={isLoading}>
						{isLoading ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-1.5 h-4 w-4" />} Recalcular
					</Button>
				</SettingRow>
				<SettingRow className="border-0 bg-transparent px-5" label="Corrigir valores negativos" description="Zera contagens abaixo de zero.">
					<Button size="sm" variant="outline" onClick={corrigirValoresNegativos} disabled={isLoading}>
						{isLoading ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Wrench className="mr-1.5 h-4 w-4" />} Corrigir
					</Button>
				</SettingRow>
			</GlassPanel>
			<GlassPanel
				title="Influencers verificados"
				description="Abra uma linha para ver os posts."
				icon={Instagram}
				bodyClassName={influencers.length ? "p-0" : undefined}
			>
				{influencers.length === 0 ? (
					<EmptyState icon={Instagram} title="Nenhum influencer encontrado" description="Use o comando /addinfluencer para adicionar influencers." />
				) : (
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead className="w-8">
									<span className="sr-only">Abrir</span>
								</TableHead>
								<TableHead>Usuário</TableHead>
								<TableHead>Instagram</TableHead>
								<TableHead>TikTok</TableHead>
								<TableHead>Curtidas</TableHead>
								<TableHead>Posts</TableHead>
								<TableHead>Verificado por</TableHead>
								<TableHead>Data</TableHead>
								<TableHead>Status</TableHead>
								<TableHead className="text-right">Ações</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{influencers.map((influencer) => (
								<React.Fragment key={influencer.userID}>
									<TableRow>
										<TableCell>
											<Button
												variant="ghost"
												size="icon"
												onClick={() =>
													toggleInfluencerExpansion(influencer.userID)
												}
												className="h-8 w-8"
												aria-label={expandedInfluencers.has(influencer.userID) ? "Fechar posts" : "Abrir posts"}
											>
												{expandedInfluencers.has(influencer.userID) ? (
													<ChevronDown className="h-4 w-4" />
												) : (
													<ChevronRight className="h-4 w-4" />
												)}
											</Button>
										</TableCell>
										<TableCell className="font-medium">
											<div className="flex items-center gap-3">
												<img
														src={influencer.avatar}
														alt={influencer.displayName}
														className="h-10 w-10 shrink-0 rounded-foto object-cover"
														onError={(e) => {
															const target = e.target as HTMLImageElement;
															target.src = `https://cdn.discordapp.com/embed/avatars/${
																parseInt(influencer.userID) % 5
															}.png`;
														}}
													/>
												<div className="flex-1 min-w-0">
													<div className="font-semibold text-foreground truncate">
														{influencer.displayName}
													</div>
													<div className="text-xs text-muted-foreground truncate">
														@{influencer.username}
													</div>
													<div className="text-xs text-muted-foreground font-mono">
														{influencer.userID}
													</div>
												</div>
											</div>
										</TableCell>
										<TableCell>
											{influencer.instagram ? (
												<a
													href={`https://instagram.com/${influencer.instagram}`}
													target="_blank"
													rel="noopener noreferrer"
													className="flex items-center gap-1.5 underline-offset-4 hover:underline"
												>
													<svg
														className="h-4 w-4 shrink-0 text-muted-foreground"
														viewBox="0 0 24 24"
														fill="currentColor"
													>
														<path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
													</svg>
													<span className="truncate">
														@{influencer.instagram}
													</span>
												</a>
											) : (
												<span className="text-muted-foreground">-</span>
											)}
										</TableCell>
										<TableCell>
											{influencer.tiktok ? (
												<a
													href={`https://tiktok.com/@${influencer.tiktok}`}
													target="_blank"
													rel="noopener noreferrer"
													className="flex items-center gap-1.5 underline-offset-4 hover:underline"
												>
													<svg
														className="h-4 w-4 shrink-0 text-muted-foreground"
														viewBox="0 0 24 24"
														fill="currentColor"
													>
														<path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
													</svg>
													<span className="truncate">
														@{influencer.tiktok}
													</span>
												</a>
											) : (
												<span className="text-muted-foreground">-</span>
											)}
										</TableCell>
										<TableCell>
											<span className="font-mono">{influencer.totalCurtidas || influencer.curtidas || 0}</span>
										</TableCell>
										<TableCell className="font-mono">{influencer.totalPosts || 0}</TableCell>
										<TableCell className="text-xs">
											{influencer.dadoPor}
										</TableCell>
										<TableCell className="whitespace-nowrap font-mono text-xs text-muted-foreground">{influencer.data}</TableCell>
										<TableCell>
											<Badge
												variant={
													influencer.status === "Ativo"
														? "default"
														: "secondary"
												}
											>
												{influencer.status}
											</Badge>
										</TableCell>
										<TableCell className="text-right">
											<div className="flex items-center gap-1 justify-end">
												<TooltipProvider>
													<Tooltip>
														<TooltipTrigger asChild>
															<Button
																variant="ghost"
																size="icon"
																onClick={() =>
																	toggleInfluencerExpansion(influencer.userID)
																}
																className="h-8 w-8"
																aria-label="Ver posts"
															>
																<FileText className="h-4 w-4" />
															</Button>
														</TooltipTrigger>
														<TooltipContent>
															<p>Ver posts</p>
														</TooltipContent>
													</Tooltip>
												</TooltipProvider>
												<TooltipProvider>
													<Tooltip>
														<TooltipTrigger asChild>
															<Button
																variant="ghost"
																size="icon"
																onClick={() =>
																	handleRemoveInfluencer(influencer.userID)
																}
																className="h-8 w-8 text-destructive hover:text-destructive"
																aria-label="Remover influencer"
															>
																<Trash2 className="h-4 w-4" />
															</Button>
														</TooltipTrigger>
														<TooltipContent>
															<p>Remover influencer</p>
														</TooltipContent>
													</Tooltip>
												</TooltipProvider>
											</div>
										</TableCell>
									</TableRow>
									{expandedInfluencers.has(influencer.userID) &&
										influencer.posts &&
										influencer.posts.length > 0 && (
											<TableRow>
												<TableCell colSpan={10} className="p-0">
													<div className="bg-background">
														<div className="space-y-4 p-5">
															<div className="flex items-center justify-between">
																<div className="flex items-center gap-3">
																	<div className="flex h-9 w-9 items-center justify-center border border-border">
																		<FileText className="h-4 w-4" />
																	</div>
																	<div>
																		<h4 className="font-bold tracking-tight">
																			Posts do Influencer
																		</h4>
																		<p className="text-sm text-muted-foreground">
																			{influencer.posts.length}{" "}
																			{influencer.posts.length === 1
																				? "post"
																				: "posts"}{" "}
																			•{" "}
																			{influencer.posts.reduce(
																				(acc, p) => acc + (p.curtidas || 0),
																				0
																			)}{" "}
																			curtidas totais
																		</p>
																	</div>
																</div>
															</div>
															<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
																{influencer.posts.map((post, index) => (
																	<PostCard
																		key={post.postID}
																		post={post}
																		index={index}
																		onRemove={() =>
																			handleRemovePost(
																				influencer.userID,
																				post.postID
																			)
																		}
																	/>
																))}
															</div>
														</div>
													</div>
												</TableCell>
											</TableRow>
										)}
									{expandedInfluencers.has(influencer.userID) &&
										(!influencer.posts || influencer.posts.length === 0) && (
											<TableRow>
												<TableCell colSpan={10} className="p-0">
													<div className="space-y-2 bg-background p-8 text-center">
														<p className="font-bold">Nenhum post encontrado</p>
														<p className="text-sm text-muted-foreground">
															Este influencer ainda não tem posts. Use <Comando>/addinfluencer</Comando> para adicionar o primeiro.
														</p>
													</div>
												</TableCell>
											</TableRow>
										)}
								</React.Fragment>
							))}
						</TableBody>
					</Table>
				)}
				<ControlesPagina paginacao={paginacao} pagina={currentPage} setPagina={setCurrentPage} />
			</GlassPanel>
		</div>
	);
}
