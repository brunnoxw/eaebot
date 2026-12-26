const { ApplicationCommandType, ApplicationCommandOptionType, MessageFlags } = require("discord.js");
const { posicao, periodoAtual } = require("../../../eventos/eventosMovChat");
const { movchatconfig } = require("../../../database/models/movchat");
const { resposta } = require("../../../utils/respostas");

module.exports = {
	name: "chat",
	description: "Mostra quantas mensagens você (ou alguém) mandou no chat",
	type: ApplicationCommandType.ChatInput,
	userPermissions: [],
	cooldown: 5,
	options: [{ name: "usuario", description: "De quem ver", type: ApplicationCommandOptionType.User, required: false }],
	run: async (client, interaction) => {
		const cfg = await movchatconfig.findOne({ guildID: interaction.guild.id }).lean();
		if (!cfg?.ativo) return interaction.reply(await resposta("sistema_desligado", { sistema: "Movimentação de chat" }, { guild: interaction.guild, efemera: true }));
		const alvo = interaction.options.getUser("usuario") || interaction.user;
		const [mes, total] = await Promise.all([posicao(interaction.guild.id, alvo.id, periodoAtual()), posicao(interaction.guild.id, alvo.id, "total")]);
		const proxima = [...(cfg.recompensas || [])].sort((a, b) => a.mensagens - b.mensagens).find((r) => r.mensagens > (cfg.metas_mensais ? mes.pontos : total.pontos));
		const payload = await resposta("chat_perfil", {
			usuario: `<@${alvo.id}>`,
			usuario_nome: alvo.globalName || alvo.username,
			usuario_avatar: alvo.displayAvatarURL({ size: 256, extension: "png" }),
			mes_mensagens: mes.pontos.toLocaleString("pt-BR"),
			mes_posicao: mes.posicao ? `#${mes.posicao}` : "-",
			total_mensagens: total.pontos.toLocaleString("pt-BR"),
			total_posicao: total.posicao ? `#${total.posicao}` : "-",
			proxima_meta: proxima ? `${(proxima.mensagens - (cfg.metas_mensais ? mes.pontos : total.pontos)).toLocaleString("pt-BR")} mensagens para <@&${proxima.cargo}>` : "Todas as metas batidas!",
		}, { guild: interaction.guild });
		return interaction.reply({ ...payload, allowedMentions: { parse: [] } }).catch(() => interaction.reply({ content: "Erro.", flags: MessageFlags.Ephemeral }));
	},
};
