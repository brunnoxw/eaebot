const { Events, MessageFlags } = require("discord.js");
const {
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
} = require("discord.js");
require("../utils/functions");
module.exports = {
  name: Events.MessageCreate,
  async execute(client, message) {
    if (message.author.bot || !message.guild) return;
    const CANAL_SOCIAIS_ID = process.env.CANAL_SOCIAIS_ID || "1444740619049373827";
    if (message.channel.id !== CANAL_SOCIAIS_ID) return;
    const tiktokRegex = /(?:https?:\/\/)?(?:www\.|vm\.|vt\.)?tiktok\.com\/(?:@[\w.-]+\/video\/(\d+)|v\/(\d+)|(\w+))/gi;
    const instagramRegex = /(?:https?:\/\/)?(?:www\.)?instagram\.com\/(?:p|reels?|tv)\/[\w-]+/gi;
    const tiktokMatches = message.content.match(tiktokRegex);
    const instagramMatches = message.content.match(instagramRegex);
    if ((!tiktokMatches || tiktokMatches.length === 0) &&
        (!instagramMatches || instagramMatches.length === 0)) {
      try {
        await message.delete();
        console.log(
          `[Sociais] Mensagem deletada (não é link de TikTok/Instagram): ${message.author.tag}`
        );
      } catch (error) {
        console.error("[Sociais] Erro ao deletar mensagem não-link:", error);
      }
      return;
    }
    let platform, socialUrl;
    if (tiktokMatches && tiktokMatches.length > 0) {
      platform = 'tiktok';
      socialUrl = tiktokMatches[0];
    } else if (instagramMatches && instagramMatches.length > 0) {
      platform = 'instagram';
      socialUrl = instagramMatches[0];
    } else {
      return;
    }
    const processingMessage = await message.reply({
      content: `${emoji("relogio")} Aguarde, estou processando seu vídeo...`,
    });
    try {
      let videoData, videoLink, components;
      if (platform === 'tiktok') {
        videoData = await global.getTikTokVideo(socialUrl);
        console.log('[TikTok] Resposta da API:', videoData);
        if (
          !videoData ||
          !videoData.success ||
          !videoData.data ||
          !videoData.data.video ||
          !videoData.data.video.downloadUrl
        ) {
          await processingMessage.edit({
            content: `${emoji("erro")} Não consegui processar este vídeo do TikTok.\n${emoji("info")} Tente novamente em alguns instantes.`,
          });
          setTimeout(() => processingMessage.delete().catch(() => {}), 10000);
          return;
        }
        videoLink = videoData.data.video.hdUrl || videoData.data.video.downloadUrl;
        components = [
          new TextDisplayBuilder().setContent(
            `-# ${emoji("tiktok")} Destiny - TikTok`
          ),
          new SeparatorBuilder()
            .setSpacing(SeparatorSpacingSize.Small)
            .setDivider(true),
          new TextDisplayBuilder().setContent(
            `**Vídeo do TikTok** enviado por ${message.author}\n` +
              `**Autor:** @${videoData.data.author.username}\n` +
              `**Descrição:** ${videoData.data.description || "Sem descrição"}\n` +
              `**${emoji("curtir")} ${videoData.data.stats.likes.toLocaleString("pt-BR")}** • ` +
              `**${emoji("comment")} ${videoData.data.stats.comments.toLocaleString("pt-BR")}** • ` +
              `**${emoji("enviar")} ${videoData.data.stats.shares.toLocaleString("pt-BR")}**`
          ),
          new MediaGalleryBuilder().addItems(
            new MediaGalleryItemBuilder().setURL(videoLink)
          ),
          new SeparatorBuilder()
            .setSpacing(SeparatorSpacingSize.Small)
            .setDivider(true),
        ];
      }
      else if (platform === 'instagram') {
        videoData = await global.getSocialVideo(socialUrl);
        console.log('[Instagram] Resposta da API:', videoData);
        if (!videoData || !videoData.success || !videoData.data || !videoData.data.media_url) {
          const errorMsg = videoData?.error || 'Erro desconhecido';
          await processingMessage.edit({
            content: `${emoji("erro")} Não consegui processar este vídeo do Instagram.\n${emoji("info")} Erro: ${errorMsg}\n${emoji("info")} Tente novamente em alguns instantes.`,
          });
          setTimeout(() => processingMessage.delete().catch(() => {}), 10000);
          return;
        }
        videoLink = videoData.data.media_url;
        components = [
          new TextDisplayBuilder().setContent(
            `-# ${emoji("instagram")} Destiny - Instagram`
          ),
          new SeparatorBuilder()
            .setSpacing(SeparatorSpacingSize.Small)
            .setDivider(true),
          new TextDisplayBuilder().setContent(
            `**Vídeo do Instagram** enviado por ${message.author}\n` +
              `**Título:** ${videoData.data.title || "Sem título"}`
          ),
          new MediaGalleryBuilder().addItems(
            new MediaGalleryItemBuilder().setURL(videoLink)
          ),
          new SeparatorBuilder()
            .setSpacing(SeparatorSpacingSize.Small)
            .setDivider(true),
        ];
      }
      const videoMessage = await message.channel.send({
        components: components,
        flags: MessageFlags.IsComponentsV2,
      });
      await processingMessage.delete();
      console.log(
        `[${platform.toUpperCase()}] Vídeo enviado com sucesso por ${message.author.tag}`
      );
      setTimeout(async () => {
        try {
          await message.delete();
          console.log(
            `[${platform.toUpperCase()}] Mensagem original deletada após 5min: ${message.author.tag}`
          );
        } catch (error) {
          console.error(
            `[${platform.toUpperCase()}] Erro ao deletar mensagem original após 5min:`,
            error
          );
        }
      }, 5 * 60 * 1000);
      setTimeout(async () => {
        try {
          await videoMessage.delete();
          console.log(
            `[${platform.toUpperCase()}] Vídeo deletado após 5min`
          );
        } catch (error) {
          console.error(`[${platform.toUpperCase()}] Erro ao deletar vídeo após 5min:`, error);
        }
      }, 5 * 60 * 1000);
    } catch (error) {
      console.error(`[${platform.toUpperCase()}] Erro ao processar vídeo:`, error);
      try {
        await processingMessage.edit({
          content: `${emoji("erro")} Ocorreu um erro ao processar o vídeo.\n${emoji("link")} **Link:** ${socialUrl}`,
        });
      } catch (editError) {
        console.error(`[${platform.toUpperCase()}] Erro ao editar mensagem de erro:`, editError);
      }
    }
  },
};
