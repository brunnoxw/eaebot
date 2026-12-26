"use client";
import { useState, useEffect } from "react";
import { SeletorCor } from "@/components/SeletorCor";
import { PageHeader } from "@/components/PageHeader";
import { PainelAtualizacao } from "@/components/atualizacao/PainelAtualizacao";
import { UnsavedChangesAlert } from "@/components/UnsavedChangesAlert";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { Activity, Check, Clock, Copy, Cpu, Image as ImageIcon, Palette, Plus, RotateCcw, Server, Settings, Upload, Users, X } from "lucide-react";
import { api } from "@/lib/api";
import { Campo, Carregando, FotoUsuario, GlassPanel, SettingRow, StatTile, StatusPill } from "@/components/dash-ui";
import { SelectSimples } from "@/components/SelectSimples";
import { confirmar } from "@/components/Confirmar";
import { cn } from "@/lib/utils";
const FUSOS = [
	{ valor: "America/Sao_Paulo", label: "São Paulo (GMT-3)" },
	{ valor: "America/Fortaleza", label: "Fortaleza (GMT-3)" },
	{ valor: "America/Manaus", label: "Manaus (GMT-4)" },
	{ valor: "America/Rio_Branco", label: "Rio Branco (GMT-5)" },
];
const TIPOS_STATUS = [
	{ valor: "playing", label: "🎮 Jogando" },
	{ valor: "streaming", label: "🔴 Transmitindo" },
	{ valor: "listening", label: "🎵 Ouvindo" },
	{ valor: "watching", label: "👀 Assistindo" },
	{ valor: "competing", label: "🏆 Competindo" },
];
export default function ConfiguracoesPage() {
	const [hasChanges, setHasChanges] = useState(false);
	const [isSaving, setIsSaving] = useState(false);
	const [isLoading, setIsLoading] = useState(true);
	const [isDragging, setIsDragging] = useState(false);
	const [copiedBotId, setCopiedBotId] = useState(false);
	type BotInfo = {
		id: string;
		username: string;
		avatar?: string;
		ready?: boolean;
		guilds?: number;
		users?: number;
		channels?: number;
		memoryUsage?: { heapUsed?: number };
		nodeVersion?: string;
		discordJsVersion?: string;
		createdAt?: string;
		uptime?: string;
		version?: string;
		ping?: number;
		prefix?: string;
	};
	const [botInfo, setBotInfo] = useState<BotInfo | null>(null);
	type BotConfig = {
		botName: string;
		botAvatar: string;
		botId: string;
		prefix: string;
		language: string;
		timezone: string;
		statusType: string;
		statusMessages: string[];
		botDescription: string;
		deleteUserMessage: boolean;
		allowSlashCommands: boolean;
		embedColor: string;
		avatarFile: File | null;
	};
	const [originalConfigs, setOriginalConfigs] = useState<BotConfig>({
		botName: "",
		botAvatar: "",
		botId: "1234567890123456789",
		prefix: "!",
		language: "pt-BR",
		timezone: "America/Sao_Paulo",
		statusType: "playing",
		statusMessages: ["Gerenciando seu servidor Discord"],
		botDescription: "Um bot avançado para gerenciamento de servidores Discord",
		deleteUserMessage: true,
		allowSlashCommands: true,
		embedColor: "#FFFFFF",
		avatarFile: null,
	});
	const [configs, setConfigs] = useState<BotConfig>({
		botName: "",
		botAvatar: "",
		botId: "1234567890123456789",
		prefix: "!",
		language: "pt-BR",
		timezone: "America/Sao_Paulo",
		statusType: "playing",
		statusMessages: ["Gerenciando seu servidor Discord"],
		botDescription: "Um bot avançado para gerenciamento de servidores Discord",
		deleteUserMessage: true,
		allowSlashCommands: true,
		embedColor: "#FFFFFF",
		avatarFile: null,
	});
	useEffect(() => {
		loadConfigurations();
	}, []);
	const loadConfigurations = async () => {
		try {
			setIsLoading(true);
			const botInfoResponse = await api.get("/api/bot/info");
			const configResponse = await api.get("/api/bot/config");
			if (botInfoResponse.success && configResponse.success) {
				const botData = botInfoResponse.data;
				const configData = configResponse.data;
				setBotInfo(botData);
				const mergedConfig = {
					botName:
						configData.botName === botData.username
							? botData.username
							: configData.botName || botData.username,
					botAvatar: configData.botAvatar || botData.avatar || "",
					botId: botData.id,
					prefix: configData.prefix,
					language: configData.language,
					timezone: configData.timezone,
					statusType: configData.statusType,
					statusMessages: configData.statusMessages,
					botDescription: configData.botDescription,
					deleteUserMessage: configData.deleteUserMessage,
					allowSlashCommands: configData.allowSlashCommands,
					embedColor: configData.embedColor || "#FFFFFF",
				};
				setConfigs({ ...mergedConfig, avatarFile: null });
				setOriginalConfigs(
					JSON.parse(JSON.stringify({ ...mergedConfig, avatarFile: null }))
				);
			} else {
				if (botInfoResponse.success) {
					const botData = botInfoResponse.data;
					setBotInfo(botData);
					const basicConfig = {
						botName: botData.username,
						botAvatar: botData.avatar || "",
						botId: botData.id,
						prefix: botData.prefix || "!",
						language: "pt-BR",
						timezone: "America/Sao_Paulo",
						statusType: "playing",
						statusMessages: ["Gerenciando seu servidor Discord"],
						botDescription:
							"Um bot avançado para gerenciamento de servidores Discord",
						deleteUserMessage: true,
						allowSlashCommands: true,
						embedColor: "#FFFFFF",
					};
					setConfigs({ ...basicConfig, avatarFile: null });
					setOriginalConfigs(JSON.parse(JSON.stringify(basicConfig)));
				} else {
					toast({
						title: "Erro",
						description:
							botInfoResponse.message || "Erro ao carregar informações do bot",
						variant: "destructive",
						duration: 5000,
					});
				}
			}
		} catch (error) {
			console.error("Erro ao carregar configurações:", error);
			toast({
				title: "Erro",
				description: "Não foi possível carregar as configurações",
				variant: "destructive",
				duration: 5000,
			});
		} finally {
			setIsLoading(false);
		}
	};
	const validateBotName = (name: string) => {
		if (!name || name.trim().length === 0) {
			return null;
		}
		if (name.length < 2 || name.length > 32) {
			return "Nome deve ter entre 2 e 32 caracteres";
		}
		const invalidChars = /[<>@#:]/;
		if (invalidChars.test(name)) {
			return "Nome não pode conter os caracteres: < > @ # :";
		}
		if (name.trim().length === 0) {
			return "Nome não pode ser apenas espaços";
		}
		if (name !== name.trim()) {
			return "Nome não pode começar ou terminar com espaços";
		}
		return null;
	};
	const validatePrefix = (prefix: string) => {
		if (!prefix || prefix.trim().length === 0) {
			return "Prefixo é obrigatório";
		}
		if (prefix.length > 4) {
			return "Prefixo deve ter no máximo 4 caracteres";
		}
		const problematicChars = /[\s@#]/;
		if (problematicChars.test(prefix)) {
			return "Prefixo não deve conter espaços, @ ou #";
		}
		return null;
	};
	const handleConfigChange = (key: string, value: any) => {
		setConfigs((prev) => ({ ...prev, [key]: value }));
		setHasChanges(true);
	};
	const addStatusMessage = () => {
		if (configs.statusMessages.length < 5) {
			setConfigs((prev) => ({
				...prev,
				statusMessages: [...prev.statusMessages, ""],
			}));
			setHasChanges(true);
		}
	};
	const removeStatusMessage = (index: number) => {
		if (configs.statusMessages.length > 1) {
			setConfigs((prev) => ({
				...prev,
				statusMessages: prev.statusMessages.filter((_, i) => i !== index),
			}));
			setHasChanges(true);
		}
	};
	const updateStatusMessage = (index: number, value: string) => {
		setConfigs((prev) => ({
			...prev,
			statusMessages: prev.statusMessages.map((msg, i) =>
				i === index ? value : msg
			),
		}));
		setHasChanges(true);
	};
	const handleAvatarUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
		const file = event.target.files?.[0];
		if (file) {
			processAvatarFile(file);
		}
	};
	const processAvatarFile = (file: File) => {
		if (!file.type.startsWith("image/")) {
			toast({
				title: "Erro",
				description: "Por favor, selecione apenas arquivos de imagem.",
				variant: "destructive",
				duration: 3000,
			});
			return;
		}
		if (file.size > 2 * 1024 * 1024) {
			toast({
				title: "Erro",
				description: "A imagem deve ter no máximo 2MB.",
				variant: "destructive",
				duration: 3000,
			});
			return;
		}
		const previewUrl = URL.createObjectURL(file);
		setConfigs((prev) => ({
			...prev,
			botAvatar: previewUrl,
			avatarFile: file,
		}));
		setHasChanges(true);
		toast({
			title: "Sucesso!",
			description: "Avatar carregado com sucesso!",
			duration: 2000,
		});
	};
	const handleDragOver = (e: React.DragEvent) => {
		e.preventDefault();
		setIsDragging(true);
	};
	const handleDragLeave = (e: React.DragEvent) => {
		e.preventDefault();
		setIsDragging(false);
	};
	const handleDrop = (e: React.DragEvent) => {
		e.preventDefault();
		setIsDragging(false);
		const files = e.dataTransfer.files;
		if (files.length > 0) {
			processAvatarFile(files[0]);
		}
	};
	const removeAvatar = () => {
		if (configs.botAvatar && configs.botAvatar.startsWith("blob:")) {
			URL.revokeObjectURL(configs.botAvatar);
		}
		setConfigs((prev) => ({
			...prev,
			botAvatar: "",
			avatarFile: null,
		}));
		setHasChanges(true);
		toast({
			title: "Avatar removido",
			description: "O avatar foi removido com sucesso.",
			duration: 2000,
		});
	};
	const copyBotId = () => {
		navigator.clipboard.writeText(configs.botId);
		setCopiedBotId(true);
		setTimeout(() => setCopiedBotId(false), 2000);
		toast({
			title: "ID copiado!",
			description: "O ID do bot foi copiado para a área de transferência.",
			duration: 2000,
		});
	};
	useEffect(() => {
		if (!originalConfigs) return;
		const configsCopy = { ...configs };
		const originalCopy = { ...originalConfigs };
		delete (configsCopy as any)?.avatarFile;
		delete (originalCopy as any)?.avatarFile;
		const configsStr = JSON.stringify(configsCopy);
		const originalStr = JSON.stringify(originalCopy);
		const hasActualChanges = configsStr !== originalStr || !!configs.avatarFile;
		setHasChanges(hasActualChanges);
	}, [configs, originalConfigs]);
	const handleSave = async () => {
		setIsSaving(true);
		try {
			const finalBotName = configs.botName || botInfo?.username || "";
			const nameError = validateBotName(finalBotName);
			if (nameError) {
				toast({
					title: "Erro no nome",
					description: nameError,
					variant: "destructive",
					duration: 3000,
				});
				return;
			}
			const prefixError = validatePrefix(configs.prefix);
			if (prefixError) {
				toast({
					title: "Erro no prefixo",
					description: prefixError,
					variant: "destructive",
					duration: 3000,
				});
				return;
			}
			if (
				configs.statusMessages.filter((msg) => msg.trim().length > 0).length ===
				0
			) {
				toast({
					title: "Erro",
					description: "Pelo menos uma mensagem de status é obrigatória",
					variant: "destructive",
					duration: 3000,
				});
				return;
			}
			for (let i = 0; i < configs.statusMessages.length; i++) {
				const msg = configs.statusMessages[i];
				if (msg.length > 128) {
					toast({
						title: "Erro",
						description: `Mensagem ${i + 1} deve ter no máximo 128 caracteres`,
						variant: "destructive",
						duration: 3000,
					});
					return;
				}
			}
			const formData = new FormData();
			formData.append("botName", finalBotName);
			formData.append("prefix", configs.prefix);
			formData.append("language", "pt-BR");
			formData.append("timezone", configs.timezone);
			formData.append("statusType", configs.statusType);
			formData.append("statusMessages", JSON.stringify(configs.statusMessages));
			formData.append("botDescription", configs.botDescription || "");
			formData.append(
				"deleteUserMessage",
				configs.deleteUserMessage.toString()
			);
			formData.append(
				"allowSlashCommands",
				configs.allowSlashCommands.toString()
			);
			formData.append("embedColor", configs.embedColor);
			if (configs.avatarFile) {
				formData.append("avatar", configs.avatarFile, "avatar.jpg");
			}
			const result = await api.putFile("/api/bot/config", formData);
			if (result.success) {
				const newConfigs = {
					...result.data,
					avatarFile: null,
				};
				setConfigs(newConfigs);
				setOriginalConfigs(JSON.parse(JSON.stringify(newConfigs)));
				setHasChanges(false);
				setTimeout(async () => {
					await loadConfigurations();
				}, 3000);
				toast({
					title: "Sucesso!",
					description: "Configurações salvas e aplicadas com sucesso!",
					variant: "default",
					duration: 3000,
				});
			} else {
				throw new Error(
					result.message || "Não foi possível salvar as configurações"
				);
			}
		} catch (error) {
			console.error("Erro ao salvar:", error);
			let errorMessage = "Erro de conexão. Tente novamente.";
			if (
				typeof error === "object" &&
				error !== null &&
				"message" in error &&
				typeof (error as any).message === "string"
			) {
				errorMessage = (error as any).message;
			}
			if (
				typeof error === "object" &&
				error !== null &&
				"message" in error &&
				typeof (error as any).message === "string" &&
				(error as any).message.includes("muito rapidamente")
			) {
				errorMessage =
					"Você está alterando o nome muito rapidamente. Aguarde alguns minutos e tente novamente.";
			}
			toast({
				title: "Erro",
				description: errorMessage,
				variant: "destructive",
				duration: 5000,
			});
		} finally {
			setIsSaving(false);
		}
	};
	const handleDiscard = async () => {
		try {
			if (configs.botAvatar && configs.botAvatar.startsWith("blob:")) {
				URL.revokeObjectURL(configs.botAvatar);
			}
			setConfigs(JSON.parse(JSON.stringify(originalConfigs)));
			setHasChanges(false);
			toast({
				title: "Alterações descartadas",
				description: "As configurações foram revertidas.",
				variant: "default",
				duration: 2000,
			});
		} catch (error) {
			console.error("Erro ao descartar alterações:", error);
			toast({
				title: "Erro",
				description: "Não foi possível descartar as alterações.",
				variant: "destructive",
			});
		}
	};
	const handleReset = async () => {
		const ok = await confirmar({
			titulo: "Restaurar as configurações padrão?",
			descricao: "Prefixo, status, cor e as outras opções desta página voltam ao valor inicial.",
			acao: "Restaurar",
			perigo: true,
		});
		if (!ok) return;
		try {
			setIsSaving(true);
			const result = await api.post("/api/bot/config/reset", {});
			if (result.success) {
				setOriginalConfigs(JSON.parse(JSON.stringify(result.data)));
				setConfigs(result.data);
				setHasChanges(false);
				toast({
					title: "Sucesso!",
					description: "Configurações resetadas para os padrões!",
					variant: "default",
					duration: 3000,
				});
			} else {
				toast({
					title: "Erro",
					description:
						result.message || "Não foi possível resetar as configurações",
					variant: "destructive",
					duration: 5000,
				});
			}
		} catch (error) {
			console.error("Erro ao resetar:", error);
			toast({
				title: "Erro",
				description: "Erro de conexão. Tente novamente.",
				variant: "destructive",
				duration: 5000,
			});
		} finally {
			setIsSaving(false);
		}
	};
	if (isLoading) {
		return (
			<div className="space-y-6 p-4 md:p-6">
				<Carregando texto="Carregando configurações…" />
			</div>
		);
	}

	const nomeBot = configs.botName || botInfo?.username || "Nome do bot";
	const erroNome = configs.botName ? validateBotName(configs.botName) : null;
	const erroPrefixo = configs.prefix ? validatePrefix(configs.prefix) : null;

	return (
		<div className="space-y-6 p-4 pb-32 md:p-6 md:pb-32">
			<PageHeader
				eyebrow="Bot"
				title="Configurações do Bot"
				description="Aparência e comportamento do bot no Discord"
				icon={Settings}
				actions={
					<>
						<StatusPill active={botInfo?.ready} activeLabel="Online" inactiveLabel="Offline" />
						<Button variant="outline" size="sm" onClick={handleReset} disabled={isSaving}>
							<RotateCcw className="mr-2 h-4 w-4" />
							Restaurar padrão
						</Button>
					</>
				}
			/>

			{botInfo && (
				<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
					<StatTile icon={Server} label="Servidores" value={botInfo.guilds || 0} />
					<StatTile icon={Users} label="Usuários" value={(botInfo.users || 0).toLocaleString("pt-BR")} />
					<StatTile icon={Clock} label="Tempo ligado" value={botInfo.uptime || "0d 0h 0m"} />
					<StatTile
						icon={Activity}
						label="Ping"
						value={`${botInfo.ping || 0}ms`}
						tone={(botInfo.ping || 0) > 300 ? "destructive" : (botInfo.ping || 0) > 100 ? "amber" : "primary"}
					/>
				</div>
			)}

			<div className="grid items-start gap-6 lg:grid-cols-2">
				<GlassPanel title="Identidade" description="Nome, avatar e descrição do bot" icon={ImageIcon} bodyClassName="space-y-5">
					<Campo label="Nome do bot" ajuda={`Nome atual no Discord: ${botInfo?.username || "—"} · ${configs.botName?.length || 0}/32`}>
						<Input
							id="bot-name"
							value={configs.botName}
							onChange={(e) => handleConfigChange("botName", e.target.value.slice(0, 32))}
							placeholder={botInfo?.username || "Digite o nome do bot"}
							maxLength={32}
						/>
						{erroNome && <p className="text-xs text-destructive">{erroNome}</p>}
					</Campo>

					<Campo label="Avatar">
						<div
							className={cn(
								"flex cursor-pointer items-center gap-4 border border-dashed p-4 transition-colors",
								isDragging
									? "border-primary bg-secondary"
									: "border-forte bg-background hover:border-primary",
							)}
							onDragOver={handleDragOver}
							onDragLeave={handleDragLeave}
							onDrop={handleDrop}
							onClick={() => document.getElementById("avatar-upload")?.click()}
						>
							<input type="file" accept="image/*" onChange={handleAvatarUpload} onClick={(e) => e.stopPropagation()} className="hidden" id="avatar-upload" />
							{configs.botAvatar ? (
								<FotoUsuario src={configs.botAvatar} className="h-14 w-14" />
							) : (
								<span className="flex h-14 w-14 shrink-0 items-center justify-center border border-border text-foreground">
									<Upload className="h-5 w-5" />
								</span>
							)}
							<div className="min-w-0 flex-1">
								<p className="text-sm font-medium">
									{isDragging ? "Solte a imagem aqui" : "Clique ou arraste uma imagem"}
								</p>
								<p className="text-xs text-muted-foreground">PNG ou JPG até 2 MB, de preferência 512×512</p>
							</div>
							{configs.botAvatar && (
								<Button
									type="button"
									variant="ghost"
									size="icon"
									aria-label="Remover avatar"
									onClick={(e) => {
										e.stopPropagation();
										removeAvatar();
									}}
									className="text-muted-foreground hover:text-destructive"
								>
									<X className="h-4 w-4" />
								</Button>
							)}
						</div>
					</Campo>

					<Campo label="Descrição" ajuda={`${configs.botDescription?.length || 0}/500 caracteres`}>
						<Textarea
							id="bot-description"
							value={configs.botDescription}
							onChange={(e) => handleConfigChange("botDescription", e.target.value.slice(0, 500))}
							placeholder="Descreva o que o bot faz"
							rows={3}
							maxLength={500}
						/>
					</Campo>

					<Campo label="ID do bot">
						<div className="flex gap-2">
							<Input id="bot-id" value={botInfo?.id || configs.botId} disabled className="font-mono" />
							<Button type="button" variant="outline" size="icon" onClick={copyBotId} aria-label="Copiar ID do bot">
								{copiedBotId ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
							</Button>
						</div>
					</Campo>
				</GlassPanel>

				<div className="space-y-6">
					<GlassPanel title="Comportamento" description="Prefixo, fuso horário e comandos" icon={Settings} bodyClassName="space-y-5">
						<div className="grid gap-4 sm:grid-cols-2">
							<Campo label="Prefixo" ajuda="Até 4 caracteres">
								<Input
									id="prefix"
									value={configs.prefix}
									onChange={(e) => handleConfigChange("prefix", e.target.value.slice(0, 4))}
									placeholder="!"
									className="font-mono"
									maxLength={4}
								/>
								{erroPrefixo && <p className="text-xs text-destructive">{erroPrefixo}</p>}
							</Campo>
							<Campo label="Fuso horário" ajuda="Usado em datas e horários agendados">
								<SelectSimples
									valor={configs.timezone}
									onChange={(v) => handleConfigChange("timezone", v)}
									opcoes={FUSOS}
									rotulo="Fuso horário"
								/>
							</Campo>
						</div>
						<div className="space-y-3">
							<SettingRow label="Apagar o comando" description="Remove a mensagem com prefixo alguns segundos depois do comando">
								<Switch
									checked={configs.deleteUserMessage}
									onCheckedChange={(v) => handleConfigChange("deleteUserMessage", v)}
								/>
							</SettingRow>
							<SettingRow label="Comandos slash" description='Aceita comandos com "/". Desligado, só os donos do bot conseguem usar'>
								<Switch
									checked={configs.allowSlashCommands}
									onCheckedChange={(v) => handleConfigChange("allowSlashCommands", v)}
								/>
							</SettingRow>
						</div>
					</GlassPanel>

					<GlassPanel
						title="Status"
						description="Atividade exibida no perfil. Com mais de uma mensagem, o bot alterna a cada 30 segundos"
						icon={Activity}
						bodyClassName="space-y-5"
						action={
							<Button
								type="button"
								variant="outline"
								size="sm"
								onClick={addStatusMessage}
								disabled={configs.statusMessages.length >= 5}
							>
								<Plus className="mr-1 h-4 w-4" />
								Mensagem
							</Button>
						}
					>
						<Campo label="Tipo">
							<SelectSimples
								valor={configs.statusType}
								onChange={(v) => handleConfigChange("statusType", v)}
								opcoes={TIPOS_STATUS}
								rotulo="Tipo de status"
							/>
						</Campo>
						<Campo label={`Mensagens (${configs.statusMessages.length}/5)`}>
							<div className="space-y-2">
								{configs.statusMessages.map((mensagem, i) => (
									<div key={i} className="flex gap-2">
										<Input
											value={mensagem}
											onChange={(e) => updateStatusMessage(i, e.target.value.slice(0, 128))}
											placeholder={`Mensagem ${i + 1}`}
											maxLength={128}
										/>
										<Button
											type="button"
											variant="ghost"
											size="icon"
											aria-label="Remover mensagem"
											onClick={() => removeStatusMessage(i)}
											disabled={configs.statusMessages.length <= 1}
											className="shrink-0 text-muted-foreground hover:text-destructive"
										>
											<X className="h-4 w-4" />
										</Button>
									</div>
								))}
							</div>
						</Campo>
					</GlassPanel>
				</div>
			</div>

			<GlassPanel title="Cor das mensagens" description="Cor lateral das mensagens do bot" icon={Palette}>
				<div className="grid gap-6 lg:grid-cols-2">
					<div className="space-y-5">
						<Campo label="Cor">
							<SeletorCor rotulo="Cor das mensagens" value={configs.embedColor} onChange={(cor) => handleConfigChange("embedColor", cor)} />
						</Campo>
					</div>
					<Campo label="Prévia">
						<div className="flex gap-3 border border-border bg-[#313338] p-4">
							<FotoUsuario src={configs.botAvatar} className="h-10 w-10 rounded-discord bg-[#FFFFFF]" />
							<div className="min-w-0 flex-1 space-y-1.5">
								<p className="flex items-center gap-1.5 text-sm font-medium text-white">
									<span className="truncate">{nomeBot}</span>
									<span className="rounded-[4px] bg-[#5865F2] px-1 text-[10px] font-semibold">APP</span>
								</p>
								<div className="rounded-[4px] border-l-4 bg-[#2b2d31] p-3" style={{ borderLeftColor: configs.embedColor }}>
									<p className="text-sm font-semibold text-white">Título da mensagem</p>
									<p className="text-sm text-[#dcddde]">É assim que as mensagens do bot vão aparecer.</p>
								</div>
							</div>
						</div>
					</Campo>
				</div>
			</GlassPanel>

			<PainelAtualizacao />

			{botInfo && (
				<GlassPanel title="Sistema" description="Versões e ambiente em que o bot está rodando" icon={Cpu}>
					<dl className="grid grid-cols-2 gap-4 text-sm lg:grid-cols-5">
						{[
							["Versão", botInfo.version],
							["Node.js", botInfo.nodeVersion],
							["Discord.js", botInfo.discordJsVersion],
							["Memória", `${botInfo.memoryUsage?.heapUsed || 0} MB`],
							["Criado em", botInfo.createdAt ? new Date(botInfo.createdAt).toLocaleDateString("pt-BR") : "—"],
						].map(([nome, valor]) => (
							<div key={nome} className="space-y-0.5">
								<dt className="text-xs text-muted-foreground">{nome}</dt>
								<dd className="numero text-sm">{valor || "—"}</dd>
							</div>
						))}
					</dl>
				</GlassPanel>
			)}

			<UnsavedChangesAlert show={hasChanges} onSave={handleSave} onDiscard={handleDiscard} loading={isSaving} />
		</div>
	);
}
