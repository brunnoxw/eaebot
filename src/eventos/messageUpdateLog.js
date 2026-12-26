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
	name: Events.MessageUpdate,
	async execute(client, oldMessage, newMessage) {
		if (oldMessage.channel.type === ChannelType.DM) return;
		const executor = newMessage.author;
		if (!executor) return;
		if (executor.bot) return;
		if (
			oldMessage.content === newMessage.content &&
			oldMessage.attachments.size === newMessage.attachments.size
		)
			return;

		const conteudoAntigo = oldMessage.content || "*Conteúdo não disponível*";
		const conteudoNovo = newMessage.content || "*Conteúdo não disponível*";
		const tamanhoMaximo = 1000;
		const conteudoAntigoTruncado =
			conteudoAntigo.length > tamanhoMaximo
				? conteudoAntigo.substring(0, tamanhoMaximo) + "..."
				: conteudoAntigo;
		const conteudoNovoTruncado =
			conteudoNovo.length > tamanhoMaximo
				? conteudoNovo.substring(0, tamanhoMaximo) + "..."
				: conteudoNovo;

		let anexosVideo = [];
		let anexosInfo = "";
		let imagensParaGallery = [];
		let arquivosParaEnvio = [];
		let attachmentFiles = [];

		if (oldMessage.attachments.size > 0) {
			const anexosAntigos = oldMessage.attachments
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
						imagensParaGallery.push({
							url: `attachment://${att.name}`,
							name: att.name,
							description: `Imagem original: ${att.name}`,
						});
					}

					return `${tipo} [${att.name}](${att.url}) (${(
						att.size / 1024
					).toFixed(1)} KB)`;
				})
				.join("\n");

			anexosInfo += `${emoji("link")} **Anexos Originais**\n${
				anexosAntigos.length > 900
					? anexosAntigos.substring(0, 900) + "\n...\n*(Lista truncada)*"
					: anexosAntigos
			}\n\n`;
		}

		if (newMessage.attachments.size > 0) {
			const anexosNovos = newMessage.attachments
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
						imagensParaGallery.push({
							url: `attachment://${att.name}`,
							name: att.name,
							description: `Nova imagem: ${att.name}`,
						});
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
					return `${tipo} [${att.name}](${att.url}) (${(
						att.size / 1024
					).toFixed(1)} KB)`;
				})
				.join("\n");

			anexosInfo += `${emoji("link")} **Novos Anexos**\n${
				anexosNovos.length > 900
					? anexosNovos.substring(0, 900) + "\n...\n*(Lista truncada)*"
					: anexosNovos
			}\n\n`;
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

		let contentText = `${emoji("users")} **Autor**\n${
			oldMessage.author
				? `${oldMessage.author}\n\`${oldMessage.author.username}\``
				: "*Autor não disponível*"
		}\n\n${emoji("staff")} **Editada por**\n${executor}\n\`${executor.username}\`\n\n${emoji("channel")} **Canal**\n<#${oldMessage.channel.id}>\n\n${emoji("msg")} **Mensagem Original**\n\`\`\`\n${conteudoAntigoTruncado}\n\`\`\`\n\n${emoji("msg")} **Nova Mensagem**\n\`\`\`\n${conteudoNovoTruncado}\n\`\`\`\n\n${emoji("relogio")} **Horário**\n<t:${Math.floor(Date.now() / 1000)}:F>`;

		if (anexosInfo) {
			contentText += `\n\n${anexosInfo}`;
		}

		const container = new ContainerBuilder()
			.setAccentColor(corLog("editou"))
			.addTextDisplayComponents((textDisplay) =>
				textDisplay.setContent(`## ${oldMessage.guild.name} - Mensagem Editada`)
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
							.setURL(executor.displayAvatarURL({ dynamic: true }))
					)
			);

		if (mediaGallery) {
			container.addMediaGalleryComponents(mediaGallery);
		}

		await enviarLogSeAtivo(
			client,
			oldMessage.guild,
			"mensagens.mensagem_editada",
			container,
			[],
			[...arquivosParaEnvio, ...attachmentFiles]
		);
	},
};
