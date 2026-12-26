"use client";
import { confirmar } from "@/components/Confirmar";
import { PageHeader } from "@/components/PageHeader";
import { UnsavedChangesAlert } from "@/components/UnsavedChangesAlert";
import { Campo, Carregando, EmptyState, GlassPanel, SettingRow, StatTile } from "@/components/dash-ui";
import { ChannelPicker, RoleChip, RolePicker } from "@/components/seletores";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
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
	Search,
	Loader2,
	Copy,
	ChevronDown,
	ChevronRight,
	ExternalLink,
	Image,
	Video,
	MessageCircle, Users,
	Camera, Clock,
	Edit,
	RefreshCw,
	Settings,
	Wrench,
	X
} from "lucide-react";
import { useState, useEffect, useRef, Fragment } from "react";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { PainelMensagens } from "@/components/v2/PainelMensagens";
import { CampoNumero } from "@/components/CampoNumero";
import type { MensagemDef, V2 } from "@/lib/types-v2";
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
function PostCard({
	post,
	index,
	onRemove,
	onViewComments,
}: {
	post: PostData;
	index: number;
	onRemove: () => void;
	onViewComments: () => void;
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
					`/api/instagram/posts/${post.postID}/media`
				);
				if (response.sucesso && response.mediaUrl) {
					setMediaUrl(response.mediaUrl);
					if (response.updated) {
						toast({
							title: "URL da mídia atualizada",
							description:
								"A URL da mídia foi recuperada do Discord e atualizada",
						});
					}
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
								onMouseEnter={() => setIsHovered(true)}
								onMouseLeave={() => setIsHovered(false)}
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
									/>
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
								<div className="absolute top-2 right-2 flex flex-col gap-1 pointer-events-none">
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
									<Badge
										variant="outline"
										className="bg-background"
									>
										<MessageCircle className="mr-1 h-3 w-3" />
										{post.totalComentarios || 0}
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
									• {post.curtidas || 0} curtidas • {post.totalComentarios || 0}{" "}
									comentários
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
									/>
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
				) : null}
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
					{post.totalComentarios > 0 && (
						<TooltipProvider>
							<Tooltip>
								<TooltipTrigger asChild>
									<Button
										variant="outline"
										size="sm"
										onClick={onViewComments}
										aria-label="Ver comentários"
									>
										<MessageCircle className="h-3 w-3" />
										<Badge
											variant="secondary"
											className="ml-1.5 px-1"
										>
											{post.totalComentarios}
										</Badge>
									</Button>
								</TooltipTrigger>
								<TooltipContent>
									<p>Ver comentários</p>
								</TooltipContent>
							</Tooltip>
						</TooltipProvider>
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
interface InstagramConfig {
	canalInstagram: string | null;
	cargoNecessario: string | null;
	ativo: boolean;
	limitePostsDia: number;
	aprovarAntes: boolean;
	avisarRecusa: boolean;
	avisarSemCargo: boolean;
	canalAprovacao: string | null;
	cargosAprovadores: string[];
	mensagens: Record<string, V2[] | null>;
}
const GRUPOS_MENSAGENS = [
	{ titulo: "Post", chaves: ["post", "opcoes", "curtidas", "comentarios"] },
	{ titulo: "Redes sociais", chaves: ["sociais", "perfil_instagram", "perfil_tiktok"] },
	{ titulo: "Aprovação", chaves: ["aprovacao", "aprovado", "recusado", "dm_recusado"] },
];
const CONFIG_PADRAO: InstagramConfig = {
	canalInstagram: null,
	cargoNecessario: null,
	ativo: false,
	limitePostsDia: 5,
	aprovarAntes: false,
	avisarRecusa: true,
	avisarSemCargo: true,
	canalAprovacao: null,
	cargosAprovadores: [],
	mensagens: {},
};
interface InstagramUser {
	id: string;
	userID: string;
	username: string;
	displayName: string;
	avatar: string;
	totalCurtidas: number;
	totalPosts: number;
	postsHoje: number;
	isActive: boolean;
	posts: PostData[];
	createdAt: string;
	instagram?: string | null;
	tiktok?: string | null;
}
interface PostData {
	postID: string;
	postMsgID: string;
	mediaUrl: string;
	mediaType: "image" | "video";
	curtidas: number;
	totalComentarios: number;
	createdAt: string;
	createdBy: string;
	caption?: string;
	comentarios?: CommentData[];
}
interface CommentData {
	commentID: string;
	userID: string;
	content: string;
	curtidas: number;
	createdAt: string;
}
interface Stats {
	totalPosts: number;
	totalUsers: number;
	totalCurtidas: number;
	postsHoje: number;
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
export default function InstagramPage() {
	const [config, setConfig] = useState<InstagramConfig>(CONFIG_PADRAO);
	const [originalConfig, setOriginalConfig] =
		useState<InstagramConfig>(CONFIG_PADRAO);
	const [defs, setDefs] = useState<Record<string, MensagemDef> | null>(null);
	const [stats, setStats] = useState<Stats>({
		totalPosts: 0,
		totalUsers: 0,
		totalCurtidas: 0,
		postsHoje: 0,
	});
	const [usuarios, setUsuarios] = useState<InstagramUser[]>([]);
	const [channels, setChannels] = useState<Channel[]>([]);
	const [roles, setRoles] = useState<Role[]>([]);
	const [loading, setLoading] = useState(true);
	const [isLoading, setIsLoading] = useState(true);
	const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
	const [saving, setSaving] = useState(false);
	const [expandedUsers, setExpandedUsers] = useState<Set<string>>(new Set());
	const [editingUser, setEditingUser] = useState<string | null>(null);
	const [editInstagram, setEditInstagram] = useState("");
	const [editTiktok, setEditTiktok] = useState("");
	const [viewingComments, setViewingComments] = useState<string | null>(null);
	const [selectedPostComments, setSelectedPostComments] = useState<any[]>([]);
	const [currentPostInfo, setCurrentPostInfo] = useState<{
		userId: string;
		postId: string;
	} | null>(null);
	const [executandoLimpeza, setExecutandoLimpeza] = useState(false);
	const [recalculandoTotais, setRecalculandoTotais] = useState(false);
	const [corrigindoValores, setCorrigindoValores] = useState(false);
	const [currentPage, setCurrentPage] = useState(1);
	const [totalPages, setTotalPages] = useState(1);
	const [totalUsers, setTotalUsers] = useState(0);
	const { toast } = useToast();

	useEffect(() => {
		loadData();
	}, [currentPage]);

	const loadData = async () => {
		try {
			setIsLoading(true);

			const [
				configResponse,
				statsResponse,
				usersResponse,
				channelsResponse,
				rolesResponse,
			] = await Promise.all([
				api.get("/api/instagram/config"),
				api.get("/api/instagram/stats"),
				api.get(`/api/instagram/users?page=${currentPage}&limit=5`),
				api.get("/api/server/channels"),
				api.get("/api/server/roles"),
			]);

			if (configResponse.sucesso) {
				const configData: InstagramConfig = {
					...CONFIG_PADRAO,
					...(configResponse.config || {}),
					cargosAprovadores: Array.isArray(
						configResponse.config?.cargosAprovadores
					)
						? configResponse.config.cargosAprovadores
						: [],
				};
				setConfig(configData);
				setOriginalConfig(configData);
				setDefs(configResponse.mensagens || null);
			}

			if (statsResponse.sucesso) {
				setStats(
					statsResponse.stats || {
						totalPosts: 0,
						totalUsers: 0,
						totalCurtidas: 0,
						postsHoje: 0,
					}
				);
			}

			if (usersResponse.sucesso) {
				setUsuarios(usersResponse.usuarios || []);
				if (usersResponse.paginacao) {
					setTotalPages(usersResponse.paginacao.total_paginas);
					setTotalUsers(usersResponse.paginacao.total_items);
				}
			}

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
	useEffect(() => {
		const hasChanges =
			JSON.stringify(config) !== JSON.stringify(originalConfig);
		setHasUnsavedChanges(hasChanges);
	}, [config, originalConfig]);
	const handleConfigChange = (key: string, value: any) => {
		setConfig((prev) => ({
			...prev,
			[key]: value,
		}));
	};
	const handleSave = async () => {
		if (config.aprovarAntes && !config.canalAprovacao) {
			toast({
				title: "Canal de aprovação",
				description:
					"Selecione o canal de aprovação para usar o modo Aprovar antes.",
				variant: "destructive",
			});
			return;
		}
		if (
			config.aprovarAntes &&
			config.canalAprovacao === config.canalInstagram
		) {
			toast({
				title: "Canal de aprovação",
				description:
					"O canal de aprovação precisa ser diferente do canal do Instagram.",
				variant: "destructive",
			});
			return;
		}
		setSaving(true);
		try {
			const response = await api.post("/api/instagram/config", config);
			if (response.sucesso) {
				setOriginalConfig({ ...config });
				toast({
					title: "Sucesso",
					description: response.mensagem || "Configurações salvas com sucesso!",
				});
			} else {
				toast({
					title: "Erro",
					description: response.mensagem || "Erro ao salvar configurações",
					variant: "destructive",
				});
			}
		} catch (error) {
			console.error("Erro ao salvar:", error);
			toast({
				title: "Erro",
				description:
					error instanceof Error && error.message
						? error.message
						: "Erro de conexão ao salvar",
				variant: "destructive",
			});
		} finally {
			setSaving(false);
		}
	};
	const handleReset = () => {
		setConfig({ ...originalConfig });
	};
	const handleRemovePost = async (userId: string, postId: string) => {
		if (!(await confirmar({ titulo: "Apagar este post?", descricao: "Não dá para desfazer.", acao: "Apagar", perigo: true }))) return;
		try {
			const response = await api.delete(
				`/api/instagram/users/${userId}/posts/${postId}`
			);
			if (response.sucesso) {
				await loadData();
				toast({
					title: "Sucesso",
					description: response.mensagem || "Post removido com sucesso!",
				});
			} else {
				throw new Error(response.mensagem);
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
	const handleRemoveUser = async (userId: string) => {
		if (!(await confirmar({ titulo: "Remover este usuário do Instagram?", descricao: "Não dá para desfazer.", acao: "Remover", perigo: true }))) return;
		try {
			const response = await api.delete(`/api/instagram/users/${userId}`);
			if (response.sucesso) {
				setUsuarios((prev) => prev.filter((user) => user.id !== userId));
				toast({
					title: "Sucesso",
					description: response.mensagem || "Usuário removido com sucesso!",
				});
			} else {
				throw new Error(response.mensagem);
			}
		} catch (error) {
			console.error("Erro ao remover usuário:", error);
			toast({
				title: "Erro",
				description: "Erro ao remover usuário",
				variant: "destructive",
			});
		}
	};
	const toggleUserExpansion = async (userId: string) => {
		setExpandedUsers((prev) => {
			const newSet = new Set(prev);
			if (newSet.has(userId)) {
				newSet.delete(userId);
			} else {
				newSet.add(userId);
				loadUserPosts(userId);
			}
			return newSet;
		});
	};
	const loadUserPosts = async (userId: string) => {
		try {
			const response = await api.get(
				`/api/instagram/users/${userId}/posts?page=1&limit=12`
			);
			if (response.sucesso) {
				setUsuarios((prev) =>
					prev.map((user) =>
						user.id === userId ? { ...user, posts: response.posts || [] } : user
					)
				);
			}
		} catch (error) {
			console.error("Erro ao carregar posts do usuário:", error);
			toast({
				title: "Erro ao carregar posts",
				description: "Não foi possível carregar os posts do usuário",
				variant: "destructive",
			});
		}
	};
	const handleEditUsernames = (user: InstagramUser) => {
		setEditingUser(user.id);
		setEditInstagram(user.instagram || "");
		setEditTiktok(user.tiktok || "");
	};
	const handleSaveUsernames = async () => {
		if (!editingUser) return;

		try {
			const updateData: {
				instagramUsername?: string | null;
				tiktokUsername?: string | null;
			} = {};

			const instaTrimmed = editInstagram.trim();
			const tiktokTrimmed = editTiktok.trim();

			if (instaTrimmed) {
				updateData.instagramUsername = instaTrimmed;
			} else if (editInstagram !== undefined) {
				updateData.instagramUsername = null;
			}

			if (tiktokTrimmed) {
				updateData.tiktokUsername = tiktokTrimmed;
			} else if (editTiktok !== undefined) {
				updateData.tiktokUsername = null;
			}

			const response = await api.patch(
				`/api/instagram/users/${editingUser}`,
				updateData
			);
			if (response.sucesso) {
				setUsuarios((prev) =>
					prev.map((user) =>
						user.id === editingUser
							? {
									...user,
									instagram: editInstagram.trim() || null,
									tiktok: editTiktok.trim() || null,
								}
							: user
					)
				);
				setEditingUser(null);
				toast({
					title: "Sucesso",
					description: "Redes sociais atualizadas com sucesso!",
				});
			} else {
				throw new Error(response.mensagem);
			}
		} catch (error) {
			console.error("Erro ao atualizar redes sociais:", error);
			toast({
				title: "Erro",
				description: "Erro ao atualizar redes sociais",
				variant: "destructive",
			});
		}
	};
	const handleViewComments = (post: PostData, userId: string) => {
		setSelectedPostComments(post.comentarios || []);
		setViewingComments(post.postID);
		setCurrentPostInfo({ userId, postId: post.postID });
	};
	const handleDeleteComment = async (
		userId: string,
		postId: string,
		commentId: string
	) => {
		if (!(await confirmar({ titulo: "Apagar este comentário?", descricao: "Não dá para desfazer.", acao: "Apagar", perigo: true }))) return;
		try {
			const response = await api.delete(
				`/api/instagram/users/${userId}/posts/${postId}/comments/${commentId}`
			);
			if (response.sucesso) {
				setSelectedPostComments((prev) =>
					prev.filter((c) => c.commentID !== commentId)
				);
				setUsuarios((prev) =>
					prev.map((user) => {
						if (user.id === userId) {
							return {
								...user,
								posts: user.posts.map((post) => {
									if (post.postID === postId) {
										const updatedComentarios =
											post.comentarios?.filter(
												(c) => c.commentID !== commentId
											) || [];
										return {
											...post,
											comentarios: updatedComentarios,
											totalComentarios: updatedComentarios.length,
										};
									}
									return post;
								}),
							};
						}
						return user;
					})
				);
				toast({
					title: "Sucesso",
					description: response.mensagem || "Comentário removido com sucesso!",
				});
			} else {
				throw new Error(response.mensagem);
			}
		} catch (error) {
			console.error("Erro ao remover comentário:", error);
			toast({
				title: "Erro",
				description: "Erro ao remover comentário",
				variant: "destructive",
			});
		}
	};
	const getTotalComments = (user: InstagramUser) => {
		return user.posts.reduce(
			(acc, post) => acc + (post.totalComentarios || 0),
			0
		);
	};
	const executarLimpeza = async () => {
		try {
			setExecutandoLimpeza(true);
			const response = await api.post("/api/instagram/cleanup", {});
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
			setExecutandoLimpeza(false);
		}
	};
	const recalcularTotais = async () => {
		try {
			setRecalculandoTotais(true);
			const response = await api.post("/api/instagram/recalculate", {});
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
			setRecalculandoTotais(false);
		}
	};
	const corrigirValoresNegativos = async () => {
		try {
			setCorrigindoValores(true);
			const response = await api.post("/api/instagram/fix-negative", {});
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
			setCorrigindoValores(false);
		}
	};
	if (loading || isLoading) {
		return (
			<div className="space-y-6 p-4 md:p-6">
				<PageHeader
					eyebrow="Comunidade"
					title="Sistema de Instagram"
					description="Configure o sistema de posts estilo Instagram do servidor."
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
				title="Sistema de Instagram"
				description="Configure o sistema de posts estilo Instagram do servidor."
				icon={Instagram}
			/>
			<UnsavedChangesAlert show={hasUnsavedChanges} onSave={handleSave} onDiscard={handleReset} loading={saving} />
			<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
				<StatTile icon={Users} label="Usuários ativos" value={stats.totalUsers} />
				<StatTile icon={Camera} label="Total de posts" value={stats.totalPosts} />
				<StatTile icon={Heart} label="Total de curtidas" value={stats.totalCurtidas} />
				<StatTile icon={TrendingUp} label="Posts hoje" value={stats.postsHoje} tone="muted" />
			</div>
			<GlassPanel
				title="Configurações do Instagram"
				description="Canal, permissões e aprovação dos posts."
				icon={Settings}
			>
				<div className="space-y-6">
					<SettingRow label="Sistema ativo" description="Liga ou desliga os posts no estilo Instagram.">
						<Switch aria-label="Sistema ativo" checked={config.ativo} onCheckedChange={(checked) => handleConfigChange("ativo", checked)} />
					</SettingRow>
					<Campo label="Canal do Instagram" ajuda="Onde os posts são enviados.">
						<ChannelPicker
							canais={channels.map((canal) => ({
								id: canal.id,
								nome: canal.nome,
								tipo: 0,
							}))}
							selecionados={config.canalInstagram ? [config.canalInstagram] : []}
							onChange={(ids) => handleConfigChange("canalInstagram", ids[0] || "")}
							multiplo={false}
							placeholder="Selecione um canal..."
							disabled={!config.ativo}
						/>
					</Campo>
					<Campo label="Cargo necessário (opcional)" ajuda="Só quem tem este cargo pode postar.">
						<div className="flex gap-2">
							<RolePicker
								cargos={roles
									.filter((cargo) => !cargo.managed && (cargo.name || cargo.nome) !== "@everyone")
									.sort((a, b) => (b.position || 0) - (a.position || 0))
									.map((cargo) => ({
										id: cargo.id,
										nome: cargo.name || cargo.nome,
										cor: cargo.hexColor || cargo.color || "#99aab5",
									}))}
								selecionados={config.cargoNecessario ? [config.cargoNecessario] : []}
								onChange={(ids) => handleConfigChange("cargoNecessario", ids[0] || null)}
								multiplo={false}
								paraDar={false}
								placeholder="Nenhum cargo (qualquer um pode postar)"
								disabled={!config.ativo}
							/>
							{config.cargoNecessario && (
								<Button
									variant="outline"
									size="icon"
									onClick={() => handleConfigChange("cargoNecessario", null)}
									disabled={!config.ativo}
									aria-label="Remover cargo necessário"
								>
									<X className="h-4 w-4" />
								</Button>
							)}
						</div>
					</Campo>
					{config.cargoNecessario && (
						<SettingRow label="Avisar quem está sem o cargo" description="O post é apagado e a pessoa recebe um aviso no canal, que some em 10 segundos.">
							<Switch aria-label="Avisar quem está sem o cargo" checked={config.avisarSemCargo} onCheckedChange={(checked) => handleConfigChange("avisarSemCargo", checked)} disabled={!config.ativo} />
						</SettingRow>
					)}
					<Campo label="Limite de posts por dia" ajuda="Quantos posts cada pessoa pode fazer por dia (1 a 50).">
						<CampoNumero
							valor={config.limitePostsDia}
							min={1}
							max={50}
							onChange={(v) => handleConfigChange("limitePostsDia", v)}
							sufixo="posts"
							disabled={!config.ativo}
						/>
					</Campo>
					<div className="space-y-5 border border-border bg-background p-4">
						<SettingRow className="border-0 bg-transparent p-0" label="Aprovar antes" description="Os posts passam por um canal de aprovação antes de aparecer no canal do Instagram.">
							<Switch aria-label="Aprovar antes" checked={config.aprovarAntes} onCheckedChange={(checked) => handleConfigChange("aprovarAntes", checked)} disabled={!config.ativo} />
						</SettingRow>
						{config.aprovarAntes && (
							<>
								<Campo label="Canal de aprovação" ajuda="Para onde os posts vão com os botões Aprovar e Recusar.">
									<ChannelPicker
										canais={channels
											.filter((canal) => canal.id !== config.canalInstagram)
											.map((canal) => ({ id: canal.id, nome: canal.nome, tipo: 0 }))}
										selecionados={config.canalAprovacao ? [config.canalAprovacao] : []}
										onChange={(ids) => handleConfigChange("canalAprovacao", ids[0] || "")}
										multiplo={false}
										placeholder="Selecione um canal..."
										disabled={!config.ativo}
										className={!config.canalAprovacao ? "border-destructive" : ""}
									/>
								</Campo>
								<Campo label="Cargos que podem aprovar">
									<RolePicker
										cargos={roles
											.filter((cargo) => !cargo.managed && (cargo.name || cargo.nome) !== "@everyone")
											.sort((a, b) => (b.position || 0) - (a.position || 0))
											.map((cargo) => ({
												id: cargo.id,
												nome: cargo.name || cargo.nome,
												cor: cargo.hexColor || cargo.color || "#99aab5",
											}))}
										selecionados={config.cargosAprovadores}
										onChange={(ids) => handleConfigChange("cargosAprovadores", ids)}
										placeholder="Selecione os cargos..."
										disabled={!config.ativo}
									/>
									{config.cargosAprovadores.length > 0 && (
										<div className="flex flex-wrap gap-2">
											{config.cargosAprovadores.map((id) => {
												const cargo = roles.find((c) => c.id === id);
												return (
													<RoleChip
														key={id}
														cargo={{
															id,
															nome: cargo ? cargo.name || cargo.nome : "cargo removido",
															cor: cargo?.hexColor || cargo?.color || "#99aab5",
														}}
														onRemove={config.ativo ? () =>
																handleConfigChange(
																	"cargosAprovadores",
																	config.cargosAprovadores.filter(
																		(c) => c !== id
																	)
																) : undefined}
													/>
												);
											})}
										</div>
									)}
									<p className="text-xs text-muted-foreground">
										{config.cargosAprovadores.length > 0
											? "Só quem tem um destes cargos consegue aprovar ou recusar"
											: "Sem cargos selecionados, só administradores conseguem aprovar"}
									</p>
								</Campo>
								<SettingRow className="border-0 bg-transparent p-0" label="Avisar quem teve o post recusado" description="Quem recusa pode escrever um motivo, e a pessoa recebe na DM.">
									<Switch aria-label="Avisar quem teve o post recusado" checked={config.avisarRecusa} onCheckedChange={(checked) => handleConfigChange("avisarRecusa", checked)} disabled={!config.ativo} />
								</SettingRow>
							</>
						)}
					</div>
				</div>
			</GlassPanel>
			{defs && (
				<PainelMensagens
					defs={defs}
					grupos={GRUPOS_MENSAGENS}
					valores={config.mensagens}
					onChange={(chave, valor) => setConfig((c) => ({ ...c, mensagens: { ...c.mensagens, [chave]: valor } }))}
					efemeras={["opcoes", "curtidas", "comentarios", "sociais", "perfil_instagram", "perfil_tiktok"]}
				/>
			)}
			<GlassPanel title="Manutenção" description="Ferramentas para corrigir contagens e posts." icon={Wrench} bodyClassName="divide-y divide-border p-0">
				<SettingRow className="border-0 bg-transparent px-5" label="Limpar posts órfãos" description="Remove posts sem mensagem no Discord.">
					<Button size="sm" variant="outline" onClick={executarLimpeza} disabled={executandoLimpeza || isLoading}>
						{executandoLimpeza ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Trash2 className="mr-1.5 h-4 w-4" />} Limpar
					</Button>
				</SettingRow>
				<SettingRow className="border-0 bg-transparent px-5" label="Recalcular totais" description="Conta de novo as curtidas e os posts.">
					<Button size="sm" variant="outline" onClick={recalcularTotais} disabled={recalculandoTotais || isLoading}>
						{recalculandoTotais ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-1.5 h-4 w-4" />} Recalcular
					</Button>
				</SettingRow>
				<SettingRow className="border-0 bg-transparent px-5" label="Corrigir valores negativos" description="Zera contagens abaixo de zero.">
					<Button size="sm" variant="outline" onClick={corrigirValoresNegativos} disabled={corrigindoValores || isLoading}>
						{corrigindoValores ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Wrench className="mr-1.5 h-4 w-4" />} Corrigir
					</Button>
				</SettingRow>
			</GlassPanel>
			<GlassPanel
				title="Usuários do Instagram"
				description="Abra uma linha para ver os posts."
				icon={Users}
				bodyClassName={usuarios.length ? "p-0" : undefined}
			>
				{usuarios.length === 0 ? (
					<EmptyState icon={Instagram} title="Nenhum usuário encontrado" description="Eles aparecem aqui depois de postar no canal do Instagram." />
				) : (
					<div>
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead className="w-10">
										<span className="sr-only">Abrir</span>
									</TableHead>
									<TableHead className="min-w-[200px]">Usuário</TableHead>
									<TableHead className="min-w-[100px]">ID</TableHead>
									<TableHead className="min-w-[140px]">Instagram</TableHead>
									<TableHead className="min-w-[140px]">TikTok</TableHead>
									<TableHead className="text-center w-[100px]">Posts</TableHead>
									<TableHead className="text-center w-[110px]">Hoje</TableHead>
									<TableHead className="text-center w-[100px]">
										Curtidas
									</TableHead>
									<TableHead className="text-center w-[120px]">
										Comentários
									</TableHead>
									<TableHead className="text-center w-[90px]">Status</TableHead>
									<TableHead className="text-center w-[110px]">
										Cadastro
									</TableHead>
									<TableHead className="text-right w-[140px]">Ações</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{usuarios.map((usuario) => (
									<Fragment key={usuario.id}>
										<TableRow>
											<TableCell>
												<Button
													variant="ghost"
													size="icon"
													onClick={() => toggleUserExpansion(usuario.id)}
													className="h-8 w-8"
													aria-label={expandedUsers.has(usuario.id) ? "Fechar posts" : "Abrir posts"}
												>
													{expandedUsers.has(usuario.id) ? (
														<ChevronDown className="h-4 w-4" />
													) : (
														<ChevronRight className="h-4 w-4" />
													)}
												</Button>
											</TableCell>
											<TableCell className="font-medium">
												<div className="flex items-center gap-3">
													<img
														src={usuario.avatar}
														alt={usuario.displayName}
														className="h-10 w-10 shrink-0 rounded-foto object-cover"
														onError={(e) => {
															const target = e.target as HTMLImageElement;
															target.src = `https://cdn.discordapp.com/embed/avatars/${
																parseInt(usuario.userID) % 5
															}.png`;
														}}
													/>
													<div>
														<div className="font-semibold">
															{usuario.displayName}
														</div>
														<div className="text-xs text-muted-foreground">
															@{usuario.username}
														</div>
													</div>
												</div>
											</TableCell>
											<TableCell>
												<code className="font-mono text-xs text-muted-foreground">
													{usuario.userID}
												</code>
											</TableCell>
											<TableCell>
												{usuario.instagram ? (
													<a
														href={`https://instagram.com/${usuario.instagram}`}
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
															@{usuario.instagram}
														</span>
													</a>
												) : (
													<span className="text-muted-foreground text-sm">
														-
													</span>
												)}
											</TableCell>
											<TableCell>
												{usuario.tiktok ? (
													<a
														href={`https://tiktok.com/@${usuario.tiktok}`}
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
															@{usuario.tiktok}
														</span>
													</a>
												) : (
													<span className="text-muted-foreground text-sm">
														-
													</span>
												)}
											</TableCell>
											<TableCell className="text-center font-mono">
												{usuario.totalPosts || 0}
											</TableCell>
											<TableCell className="text-center">
												<Badge
													variant={
														usuario.postsHoje >= config.limitePostsDia
															? "destructive"
															: "outline"
													}
													className="min-w-[70px] justify-center"
												>
													<Clock className="h-3 w-3 mr-1" />
													{usuario.postsHoje}/{config.limitePostsDia}
												</Badge>
											</TableCell>
											<TableCell className="numero text-center">
												{usuario.totalCurtidas || 0}
											</TableCell>
											<TableCell className="text-center">
												<Badge
													variant="outline"
													className="min-w-[60px] justify-center"
												>
													<MessageCircle className="h-3 w-3 mr-1" />
													{getTotalComments(usuario)}
												</Badge>{" "}
											</TableCell>
											<TableCell className="text-center">
												<Badge
													variant={usuario.isActive ? "default" : "secondary"}
												>
													{usuario.isActive ? "Ativo" : "Inativo"}
												</Badge>
											</TableCell>
											<TableCell className="text-center font-mono text-xs text-muted-foreground">
												{new Date(usuario.createdAt).toLocaleDateString(
													"pt-BR"
												)}
											</TableCell>
											<TableCell className="text-right">
												<div className="flex items-center gap-1 justify-end">
													<TooltipProvider>
														<Tooltip>
															<TooltipTrigger asChild>
																<Button
																	variant="ghost"
																	size="icon"
																	onClick={() => handleEditUsernames(usuario)}
																	className="h-8 w-8"
																	aria-label="Editar redes sociais"
																>
																	<Edit className="h-4 w-4" />
																</Button>
															</TooltipTrigger>
															<TooltipContent>
																<p>Editar redes sociais</p>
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
																		toggleUserExpansion(usuario.id)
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
																	onClick={() => handleRemoveUser(usuario.id)}
																	className="h-8 w-8 text-destructive hover:text-destructive"
																	aria-label="Remover usuário"
																>
																	<Trash2 className="h-4 w-4" />
																</Button>
															</TooltipTrigger>
															<TooltipContent>
																<p>Remover usuário</p>
															</TooltipContent>
														</Tooltip>
													</TooltipProvider>
												</div>
											</TableCell>
										</TableRow>
										{expandedUsers.has(usuario.id) &&
											usuario.posts &&
											usuario.posts.length > 0 && (
												<TableRow>
													<TableCell colSpan={12} className="p-0">
														<div className="bg-background">
															<div className="space-y-4 p-5">
																<div className="flex items-center justify-between">
																	<div className="flex items-center gap-3">
																		<div className="flex h-9 w-9 items-center justify-center border border-border">
																			<Instagram className="h-4 w-4" />
																		</div>
																		<div>
																			<h4 className="font-bold tracking-tight">
																				Posts do Usuário
																			</h4>
																			<p className="text-sm text-muted-foreground">
																				{usuario.posts.length}{" "}
																				{usuario.posts.length === 1
																					? "post"
																					: "posts"}{" "}
																				•{" "}
																				{usuario.posts.reduce(
																					(acc, p) => acc + (p.curtidas || 0),
																					0
																				)}{" "}
																				curtidas totais •{" "}
																				{usuario.posts.reduce(
																					(acc, p) =>
																						acc + (p.totalComentarios || 0),
																					0
																				)}{" "}
																				comentários
																			</p>
																		</div>
																	</div>
																</div>
																<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
																	{usuario.posts.map((post, index) => (
																		<PostCard
																			key={post.postID}
																			post={post}
																			index={index}
																			onRemove={() =>
																				handleRemovePost(
																					usuario.id,
																					post.postID
																				)
																			}
																			onViewComments={() =>
																				handleViewComments(post, usuario.id)
																			}
																		/>
																	))}
																</div>
															</div>
														</div>
													</TableCell>
												</TableRow>
											)}
										{expandedUsers.has(usuario.id) &&
											(!usuario.posts || usuario.posts.length === 0) && (
												<TableRow>
													<TableCell colSpan={12} className="p-0">
														<div className="space-y-2 bg-background p-8 text-center">
															<p className="font-bold">Nenhum post encontrado</p>
															<p className="text-sm text-muted-foreground">Este usuário ainda não publicou nada.</p>
														</div>
													</TableCell>
												</TableRow>
											)}
									</Fragment>
								))}
							</TableBody>
						</Table>
						{totalPages > 1 && (
							<div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3">
								<div className="font-mono text-xs text-muted-foreground">
									Mostrando{" "}
									{usuarios.length > 0 ? (currentPage - 1) * 5 + 1 : 0} até{" "}
									{Math.min(currentPage * 5, totalUsers)} de {totalUsers}{" "}
									usuários
								</div>
								<div className="flex flex-wrap items-center gap-2">
									<Button
										variant="outline"
										size="sm"
										onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
										disabled={currentPage === 1}
									>
										Anterior
									</Button>
									<div className="flex items-center gap-1">
										{Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
											let pageNum;
											if (totalPages <= 5) {
												pageNum = i + 1;
											} else if (currentPage <= 3) {
												pageNum = i + 1;
											} else if (currentPage >= totalPages - 2) {
												pageNum = totalPages - 4 + i;
											} else {
												pageNum = currentPage - 2 + i;
											}
											return (
												<Button
													key={pageNum}
													variant={
														currentPage === pageNum ? "default" : "outline"
													}
													size="sm"
													onClick={() => setCurrentPage(pageNum)}
													className="h-9 w-9 p-0 font-mono"
												>
													{pageNum}
												</Button>
											);
										})}
									</div>
									<Button
										variant="outline"
										size="sm"
										onClick={() =>
											setCurrentPage(Math.min(totalPages, currentPage + 1))
										}
										disabled={currentPage === totalPages}
									>
										Próxima
									</Button>
								</div>
							</div>
						)}
					</div>
				)}
			</GlassPanel>
			<Dialog
				open={editingUser !== null}
				onOpenChange={(open) => !open && setEditingUser(null)}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Editar redes sociais</DialogTitle>
					</DialogHeader>
					<div className="space-y-4 pt-4">
						<Campo label="Usuário do Instagram" ajuda="Deixe vazio para remover.">
							<div className="flex items-center gap-2">
								<span className="font-mono text-muted-foreground">@</span>
								<Input
									id="instagram-username"
									aria-label="Usuário do Instagram"
									placeholder="exemplo"
									value={editInstagram}
									onChange={(e) => setEditInstagram(e.target.value)}
								/>
							</div>
						</Campo>
						<Campo label="Usuário do TikTok" ajuda="Deixe vazio para remover.">
							<div className="flex items-center gap-2">
								<span className="font-mono text-muted-foreground">@</span>
								<Input
									id="tiktok-username"
									aria-label="Usuário do TikTok"
									placeholder="exemplo"
									value={editTiktok}
									onChange={(e) => setEditTiktok(e.target.value)}
								/>
							</div>
						</Campo>
						<div className="flex justify-end gap-2 pt-4">
							<Button variant="outline" onClick={() => setEditingUser(null)}>
								Cancelar
							</Button>{" "}
							<Button onClick={handleSaveUsernames}>Salvar</Button>
						</div>
					</div>
				</DialogContent>
			</Dialog>
			<Dialog
				open={viewingComments !== null}
				onOpenChange={(open) => !open && setViewingComments(null)}
			>
				<DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
					<DialogHeader>
						<DialogTitle className="flex items-center gap-2">
							<MessageCircle className="h-5 w-5" />
							Comentários ({selectedPostComments.length})
						</DialogTitle>
					</DialogHeader>
					<div className="flex-1 divide-y divide-border overflow-y-auto border border-border">
						{selectedPostComments.length === 0 ? (
							<EmptyState icon={MessageCircle} title="Nenhum comentário encontrado" className="m-4" />
						) : (
							selectedPostComments.map((comment) => (
								<CommentItem
									key={comment.commentID}
									comment={comment}
									onDelete={
										currentPostInfo
											? () =>
													handleDeleteComment(
														currentPostInfo.userId,
														currentPostInfo.postId,
														comment.commentID
													)
											: undefined
									}
								/>
							))
						)}
					</div>
				</DialogContent>
			</Dialog>
		</div>
	);
}
function CommentItem({
	comment,
	onDelete,
}: {
	comment: CommentData;
	onDelete?: () => void;
}) {
	const [userInfo, setUserInfo] = useState<{
		username: string;
		avatar: string;
		displayName: string;
	} | null>(null);
	const [loading, setLoading] = useState(true);
	const [deleting, setDeleting] = useState(false);
	useEffect(() => {
		const fetchUserInfo = async () => {
			try {
				setLoading(true);
				const response = await api.get(`/api/server/members/${comment.userID}`);
				if (response.sucesso || response.success) {
					const member = response.member || response.data;
					setUserInfo({
						username: member.username || "Usuário Desconhecido",
						displayName: member.displayName || "Desconhecido",
						avatar:
							member.avatar ||
							`https://cdn.discordapp.com/embed/avatars/${
								parseInt(comment.userID) % 5
							}.png`,
					});
				} else {
					throw new Error("Falha ao buscar membro");
				}
			} catch (error) {
				console.error("Erro ao buscar informações do usuário:", error);
				setUserInfo({
					username: "Usuário Desconhecido",
					displayName: "Desconhecido",
					avatar: `https://cdn.discordapp.com/embed/avatars/${
						parseInt(comment.userID) % 5
					}.png`,
				});
			} finally {
				setLoading(false);
			}
		};
		fetchUserInfo();
	}, [comment.userID]);
	if (loading || !userInfo) {
		return (
			<div className="flex animate-pulse gap-3 p-4">
				<div className="h-10 w-10 rounded-foto bg-muted" />
				<div className="flex-1 space-y-2">
					<div className="h-4 bg-muted w-1/4" />
					<div className="h-3 bg-muted w-3/4" />
				</div>
			</div>
		);
	}
	return (
		<div className="flex gap-3 p-4 transition-colors hover:bg-accent">
			<img
				src={userInfo.avatar}
				alt={userInfo.displayName}
				className="h-10 w-10 shrink-0 rounded-foto object-cover"
				onError={(e) => {
					const target = e.target as HTMLImageElement;
					target.src = `https://cdn.discordapp.com/embed/avatars/${
						parseInt(comment.userID) % 5
					}.png`;
				}}
			/>
			<div className="flex-1 min-w-0">
				<div className="flex items-center gap-2 mb-1 flex-wrap">
					<span className="font-semibold text-sm">{userInfo.displayName}</span>
					<span className="text-xs text-muted-foreground">
						@{userInfo.username}
					</span>
					<span className="font-mono text-[11px] text-muted-foreground">
						{new Date(comment.createdAt).toLocaleDateString("pt-BR", {
							day: "2-digit",
							month: "short",
							hour: "2-digit",
							minute: "2-digit",
						})}
					</span>
				</div>
				<p className="text-sm break-words mb-2">{comment.content}</p>
				<div className="flex items-center gap-3">
					<div className="flex items-center gap-1">
						<Heart className="h-3 w-3" fill="currentColor" />
						<span className="font-mono text-xs text-muted-foreground">
							{comment.curtidas || 0}
						</span>
					</div>
				</div>
			</div>
			{onDelete && (
				<div className="flex-shrink-0">
					<TooltipProvider>
						<Tooltip>
							<TooltipTrigger asChild>
								<Button
									variant="ghost"
									size="icon"
									onClick={async () => {
										setDeleting(true);
										await onDelete();
										setDeleting(false);
									}}
									disabled={deleting}
									className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
									aria-label="Remover comentário"
								>
									{deleting ? (
										<Loader2 className="h-4 w-4 animate-spin" />
									) : (
										<Trash2 className="h-4 w-4" />
									)}
								</Button>
							</TooltipTrigger>
							<TooltipContent>
								<p>Remover comentário</p>
							</TooltipContent>
						</Tooltip>
					</TooltipProvider>
				</div>
			)}
		</div>
	);
}
