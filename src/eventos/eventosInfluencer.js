const textoBot = require("../utils/textos").registrar("Influencers", {
	influencer__curtiu: "> {emoji:certo} Você curtiu este post!",
	influencer__descurtiu: "> {emoji:certo} Você tirou sua curtida.",
	influencer__post_nao_encontrado: "> {emoji:erro} Post não encontrado.",
	influencer__algo_deu_errado: "> {emoji:erro} Algo deu errado. Tente de novo.",
});

const { MessageFlags } = require("discord.js");
const { Influencer, InfluencerConfig } = require("../database/models/influencer");
const { DEF_INFLUENCER, varsAutor, montar } = require("../utils/instagramMensagens");
const midia = require("../utils/midiaPost");

const resposta = (chave) => ({ components: [{ type: 17, components: [{ type: 10, content: textoBot(chave) }] }], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
const link = (base, usuario) => (usuario ? base + encodeURIComponent(usuario) : "");

async function payloadInfluencer(guild, alvo, { userID, post, instagram, tiktok }, imagem) {
	const config = await InfluencerConfig.findOne({ guildID: guild.id }).lean();
	return montar(
		guild,
		config?.mensagem_post,
		DEF_INFLUENCER,
		{
			...varsAutor(userID, alvo),
			imagem,
			quando: `<t:${Math.floor(new Date(post.createdAt || Date.now()).getTime() / 1000)}:R>`,
			curtidas: String(post.curtidas || 0),
			instagram: instagram || "",
			tiktok: tiktok || "",
			instagram_url: link("https://www.instagram.com/", instagram),
			tiktok_url: link("https://www.tiktok.com/@", tiktok),
		},
		{ acoes: { curtir: { customId: `like_${post.postID}` } } }
	);
}

async function publicarInfluencer({ guild, webhook, alvo, userID, postID, urlMidia, instagram, tiktok }) {
	const arquivo = await midia.baixar(urlMidia, midia.limiteDe(guild));
	const nome = `influencer_${postID}.${arquivo.ext}`;
	const payload = await payloadInfluencer(guild, alvo, { userID, post: { postID }, instagram, tiktok }, `attachment://${nome}`);
	const enviada = await webhook.send({ ...payload, files: [{ attachment: arquivo.buffer, name: nome }] });
	return { postMsgID: enviada.id, mediaUrl: midia.midiaDaMensagem(enviada)?.url || `attachment://${nome}`, mediaFilename: nome, mediaType: arquivo.tipo };
}

async function atualizarPost(client, message, influencer, post) {
	try {
		if (!message.webhookId) return;
		const webhook = await client.fetchWebhook(message.webhookId);
		const alvo = await message.guild.members.fetch(influencer.userID).catch(() => null);
		const dados = { userID: influencer.userID, post, instagram: influencer.instagram?.username, tiktok: influencer.tiktok?.username };
		await midia.editarComMidia({
			client,
			mensagem: message,
			nome: `influencer_${post.postID}`,
			reserva: post.mediaUrl,
			montar: (url) => ({ url }),
			enviar: async ({ url, ...anexos }) => webhook.editMessage(message.id, { ...(await payloadInfluencer(message.guild, alvo, dados, url)), ...anexos }),
		});
	} catch (error) {
		console.error("[Influencer] Erro ao atualizar o post:", error);
	}
}

module.exports = {
	name: "interactionCreate",
	async execute(client, interaction) {
		if (!interaction.isButton() || !interaction.guild) return;
		if (!/^like_(?!instagram_|comment_)/.test(interaction.customId)) return;
		try {
			const id = interaction.customId.slice("like_".length);
			const doc = await Influencer.findOne({ guildID: interaction.guild.id, $or: [{ "posts.postID": id }, { "posts.postMsgID": id }] });
			const post = doc?.posts.find((p) => p.postID === id || p.postMsgID === id);
			if (!post) return await interaction.reply(resposta("influencer__post_nao_encontrado"));
			const curtia = post.usuariosCurtiram.includes(interaction.user.id);
			post.usuariosCurtiram = curtia ? post.usuariosCurtiram.filter((u) => u !== interaction.user.id) : [...post.usuariosCurtiram, interaction.user.id];
			post.curtidas = post.usuariosCurtiram.length;
			await doc.save();
			await interaction.reply(resposta(curtia ? "influencer__descurtiu" : "influencer__curtiu"));
			await atualizarPost(client, interaction.message, doc, post);
		} catch (error) {
			console.error("[Influencer] Erro ao curtir:", error);
			if (!interaction.replied && !interaction.deferred) await interaction.reply(resposta("influencer__algo_deu_errado")).catch(() => {});
		}
	},
	publicarInfluencer,
};
