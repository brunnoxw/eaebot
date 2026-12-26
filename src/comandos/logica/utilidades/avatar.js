const {
	MessageFlags,
	ContainerBuilder,
	SeparatorSpacingSize,
	ThumbnailBuilder,
	SectionBuilder,
	TextDisplayBuilder,
	SeparatorBuilder,
	MediaGalleryBuilder,
	MediaGalleryItemBuilder,
	ActionRowBuilder,
	ButtonBuilder,
	ButtonStyle,
} = require("discord.js");
require("../../../utils/functions");
const { resposta } = require("../../../utils/respostas");
const cacheManager = require("../../../utils/cache");
const corDefault = 0xffffff;
const convertHexToNumber = (hexString) => {
	if (!hexString) return corDefault;
	const cleanHex = hexString.replace("#", "");
	return parseInt(cleanHex, 16);
};
const pegarCorEmbed = async (client) => {
	return await cacheManager.getEmbedColor();
};
module.exports = {
	name: "avatar",
	aliases: ["av"],
	description: "Mostra o avatar de um usuário (use @usuário ou ID).",
	userPermissions: [],
	botPermissions: [],
	category: "Utilidades",
	cooldown: 3,
	run: async (client, message, args, prefix, devs) => {
		try {
			let targetUser = null;
			if (message.mentions.users && message.mentions.users.first()) {
				targetUser = message.mentions.users.first();
			} else if (args[0]) {
				try {
					targetUser = await client.users.fetch(args[0]);
				} catch (err) {
				}
			}
			if (!targetUser) targetUser = message.author;
			const requestedFormat = (args[1] || "").toLowerCase();
			const allowed = ["png", "jpg", "webp", "gif"];
			const format = allowed.includes(requestedFormat) ? requestedFormat : null;
			const avatarUrl = (ext) =>
				targetUser.displayAvatarURL({
					dynamic: ext === "gif",
					extension: ext || "png",
					size: 4096,
				});
			const selectedUrl = avatarUrl(
				format || (targetUser.avatar?.startsWith("a_") ? "gif" : "png")
			);
			const membro = message.guild?.members.cache.get(targetUser.id);
			return message.reply(
				await resposta(
					"avatar",
					{
						usuario: `<@${targetUser.id}>`,
						usuario_nome: membro?.displayName || targetUser.globalName || targetUser.username,
						usuario_tag: targetUser.username,
						usuario_id: targetUser.id,
						usuario_avatar: selectedUrl,
						usuario_criado: `<t:${Math.floor(targetUser.createdTimestamp / 1000)}:R>`,
						avatar_url: selectedUrl,
					},
					{ guild: message.guild }
				)
			);
		} catch (error) {
			console.error("Erro no comando avatar:", error);
			return message.reply({
				content: "Ocorreu um erro ao buscar o avatar.",
			});
		}
	},
};
