const {
	Events,
	ChannelType,
	ContainerBuilder,
	SeparatorSpacingSize,
	MessageFlags,
	AttachmentBuilder,
	MediaGalleryBuilder,
	MediaGalleryItemBuilder,
} = require("discord.js");
const { log } = require("../terminal");
const cacheManager = require("../utils/cache");
const { corLog } = require("../utils/coresLog");
const CANAL_BACKUP_IMAGENS = "1327149010318000172";

const corDefault = 0xffffff;

const convertHexToNumber = (hexString) => {
	if (!hexString) return corDefault;
	const cleanHex = hexString.replace("#", "");
	return parseInt(cleanHex, 16);
};

const pegarCorEmbed = async (client) => {
	return await cacheManager.getEmbedColor();
};

const sendLogContainer = async (
	guild,
	container,
	channelId,
	additionalComponents = [],
	files = []
) => {
	try {
		const channel = guild.channels.cache.get(channelId);
		if (!channel) {
			log.aviso(
				"logs",
				`O canal de logs (${channelId}) não existe mais. Escolha outro no painel`
			);
			return;
		}
		if (
			!channel
				.permissionsFor(guild.members.me)
				.has(["SendMessages", "EmbedLinks"])
		) {
			log.aviso(
				"logs",
				`Sem permissão para enviar logs em #${channel.name}`
			);
			return;
		}

		const containerJSON = container.toJSON();
		const allComponents = [containerJSON, ...additionalComponents];

		const messageOptions = {
			components: allComponents,
			flags: MessageFlags.IsComponentsV2,
			allowedMentions: { parse: [] },
		};

		if (files.length > 0) {
			messageOptions.files = files;
		}

		await channel.send(messageOptions);
	} catch (error) {
		console.error(`[LOGS] Erro ao enviar log para ${guild.name}:`, error);
	}
};

async function verificarLogConfig(client, guildId, logPath) {
	try {
		let servidor = await client.database.servidor.findOne({ guildID: guildId });
		if (!servidor) {
			servidor = new client.database.servidor({ guildID: guildId });
			await servidor.save();
		}

		const pathParts = logPath.split(".");
		let config = servidor.protecao.logs_servidor;

		for (const part of pathParts) {
			config = config?.[part];
			if (!config) return { ativo: false, channelID: null };
		}

		return {
			ativo: config?.ativo || false,
			channelID: config?.channelID || null,
		};
	} catch (error) {
		return { ativo: false, channelID: null };
	}
}

async function enviarLogSeAtivo(
	client,
	guild,
	logPath,
	containerBuilder,
	additionalComponents = [],
	files = []
) {
	const config = await verificarLogConfig(client, guild.id, logPath);

	if (!config.ativo || !config.channelID) {
		return false;
	}

	await sendLogContainer(
		guild,
		containerBuilder,
		config.channelID,
		additionalComponents,
		files
	);
	return true;
}
module.exports = {
	name: Events.MessageDelete,
	async execute(client, message) {
		console.log("Evento messageDeleteLog disparado");
		if (message.channel.type === ChannelType.DM) return;
		if (!message.author) return;
		if (message.author.bot) return;
		const conteudo = message.content || "*Sem conteúdo de texto*";
		const tamanhoMaximo = 1000;
		const conteudoTruncado =
			conteudo.length > tamanhoMaximo
				? conteudo.substring(0, tamanhoMaximo) + "..."
				: conteudo;
		let deletadoPor = null;
		try {
			const logsAuditoria = await message.guild.fetchAuditLogs({
				type: 72,
				limit: 5,
			});
			const logDeletar = logsAuditoria.entries.find(
				(log) =>
					Date.now() - log.createdTimestamp < 5000 &&
					log.extra.channel.id === message.channel.id
			);
			if (logDeletar) {
				deletadoPor = logDeletar.executor;
			}
		} catch (error) {
			console.error("Erro ao buscar audit logs para message delete:", error);
		}
		let anexosVideo = [];
		let imagensParaGallery = [];
		let arquivosParaEnvio = [];
		let attachmentFiles = [];
		let imagensSalvasUrls = [];
		let anexosInfo = "";

		if (message.attachments.size > 0) {
			const imagens = message.attachments.filter((att) =>
				att.contentType?.startsWith("image/")
			);
			if (imagens.size > 0) {
				try {
					const canalBackup =
						message.guild.channels.cache.get(CANAL_BACKUP_IMAGENS);
					if (canalBackup) {
						const imagensParaSalvar = Array.from(imagens.values()).slice(0, 10);
						const arquivosBackup = imagensParaSalvar.map((att) => ({
							attachment: att.url,
							name: att.name,
						}));
						const mensagemBackup = await canalBackup.send({
							files: arquivosBackup,
						});
						imagensSalvasUrls = mensagemBackup.attachments.map(
							(att) => att.url
						);
					}
				} catch (error) {
					console.error("Erro ao salvar imagens no canal de backup:", error);
				}
			}

			const anexos = message.attachments
				.map((att) => {
					const tipo = att.contentType?.startsWith("image/")
						? emoji("gallery")
						: att.contentType?.startsWith("video/")
							? emoji("view")
							: att.contentType?.startsWith("audio/")
								? emoji("voz")
								: `${emoji("link")}`;

					if (att.contentType?.startsWith("image/")) {
						const attachmentFile = new AttachmentBuilder(att.url, {
							name: att.name,
						});
						attachmentFiles.push(attachmentFile);
						const indexImagem = Array.from(
							message.attachments
								.filter((a) => a.contentType?.startsWith("image/"))
								.values()
						).indexOf(att);
						const urlBackup = imagensSalvasUrls[indexImagem];
						imagensParaGallery.push({
							url: `attachment://${att.name}`,
							name: att.name,
							description: `Imagem deletada: ${att.name}`,
							originalUrl: urlBackup || att.url,
						});
						return `${tipo} **${att.name}** (${(att.size / 1024).toFixed(
							1
						)} KB)\n${emoji("link")} URL: ${urlBackup || att.url}`;
					}

					if (
						att.contentType?.startsWith("video/") ||
						att.name.toLowerCase().endsWith(".mp4") ||
						att.name.toLowerCase().endsWith(".mov") ||
						att.name.toLowerCase().endsWith(".avi") ||
						att.name.toLowerCase().endsWith(".webm")
					) {
						anexosVideo.push(att);
					}

					return `${tipo} **${att.name}** (${(att.size / 1024).toFixed(
						1
					)} KB)\n${emoji("link")} URL: ${att.url}`;
				})
				.join("\n\n");

			const anexosLimitados =
				anexos.length > 900
					? anexos.substring(0, 900) + "\n...\n*(Lista muito grande kk)*"
					: anexos;

			anexosInfo = `${emoji("link")} **Anexos Deletados**\n${anexosLimitados}\n\n`;
		}

		let embedInfo = "";
		if (message.embeds.length > 0) {
			embedInfo = `A mensagem continha **${message.embeds.length}** embed(s):\n`;
			message.embeds.forEach((emb, index) => {
				embedInfo += `• Embed ${index + 1}: ${emb.title || "Sem título"}\n`;
			});
			embedInfo = `${emoji("texto")} **Embeds Deletados**\n${embedInfo}\n\n`;
		}

		if (anexosVideo.length > 0) {
			anexosInfo += `${emoji("view")} **Vídeos Anexados**\n${anexosVideo.length} vídeo(s) anexado(s) abaixo\n\n`;
		}

		let mediaGallery = null;
		if (imagensParaGallery.length > 0) {
			mediaGallery = new MediaGalleryBuilder();
			imagensParaGallery.forEach((imagem) => {
				mediaGallery.addItems(
					new MediaGalleryItemBuilder()
						.setDescription(imagem.description)
						.setURL(imagem.url)
						.setSpoiler(true)
				);
			});
		}

		if (anexosVideo.length > 0) {
			arquivosParaEnvio = anexosVideo.map((att) => ({
				attachment: att.url,
				name: att.name,
			}));
		}

		let contentText = `${emoji("users")} **Autor**\n${message.author}\n\`${message.author.username}\`\n\n${emoji("channel")} **Canal**\n<#${message.channel.id}>\n\n${emoji("staff")} **Deletada por**\n${deletadoPor ? `${deletadoPor}\n\`${deletadoPor.username}\`` : `${message.author} (próprio autor)`}\n\n${emoji("msg")} **Mensagem Deletada**\n\`\`\`\n${conteudoTruncado}\n\`\`\`\n\n${emoji("data")} **Mensagem criada em**\n<t:${Math.floor(message.createdTimestamp / 1000)}:F>\n\n${emoji("relogio")} **Deletada em**\n<t:${Math.floor(Date.now() / 1000)}:F>`;

		if (anexosInfo) {
			contentText += `\n\n${anexosInfo}`;
		}

		if (embedInfo) {
			contentText += embedInfo;
		}

		const container = new ContainerBuilder()
			.setAccentColor(corLog("deletou"))
			.addTextDisplayComponents((textDisplay) =>
				textDisplay.setContent(`## ${message.guild.name} - Mensagem Deletada`)
			)
			.addSeparatorComponents((separator) =>
				separator.setSpacing(SeparatorSpacingSize.Small)
			)
			.addSectionComponents((section) =>
				section
					.addTextDisplayComponents((textDisplay) =>
						textDisplay.setContent(contentText)
					)
					.setThumbnailAccessory((thumbnail) =>
						thumbnail
							.setDescription("Avatar do usuário")
							.setURL(message.author.displayAvatarURL({ dynamic: true }))
					)
			);

		if (mediaGallery) {
			container.addMediaGalleryComponents(mediaGallery);
		}

		await enviarLogSeAtivo(
			client,
			message.guild,
			"mensagens.mensagem_deletada",
			container,
			[],
			[...arquivosParaEnvio, ...attachmentFiles]
		);
	},
};
