const textoBot = require("../../../utils/textos").registrar("Emojis (addemoji)", {
	addemoji__emojis_padrao_discord_como: "\n-# Emojis padrão do Discord (como 😀) não podem ser adicionados: use emojis personalizados.",
	addemoji__uso_addemoji_emojis_addemoji: "\n-# Uso: `{prefix}addemoji <emojis...>` ou `{prefix}addemoji <emoji/link> <nome>`.",
	addemoji__por_favor_insira_emoji: "{emoji:alerta} Por favor, insira um **emoji** ou **anexe uma imagem** para ser adicionada como **emoji**.{extra}",
	addemoji__adicionando: "-# {emoji:carregando} Adicionando {lote_length} {valor}...",
});

const {
	PermissionFlagsBits,
	MessageFlags,
	ContainerBuilder,
	TextDisplayBuilder,
	SeparatorBuilder,
	SeparatorSpacingSize,
} = require("discord.js");
require("../../../utils/functions");
const cacheManager = require("../../../utils/cache");

const MAX_POR_VEZ = 25;
const SLOTS_POR_NIVEL = [50, 100, 150, 250];

const REGEX_TOKEN = /<a?:\w{2,32}:\d{17,20}>|https?:\/\/\S+|\S+/g;
const REGEX_EMOJI = /^<(a?):(\w{2,32}):(\d{17,20})>$/;
const REGEX_NOME = /^\w{2,32}$/;
const REGEX_UNICODE = /\p{Extended_Pictographic}/u;

const pegarCor = async () => {
	const hex = await cacheManager.getEmbedColor().catch(() => null);
	return hex ? parseInt(String(hex).replace("#", ""), 16) : 0xffffff;
};

function limparNome(nome, padrao = "emoji") {
	const limpo = String(nome || "")
		.replace(/\.[a-z0-9]+$/i, "")
		.normalize("NFD")
		.replace(/[̀-ͯ]/g, "")
		.replace(/[^\w]/g, "_")
		.replace(/_+/g, "_")
		.replace(/^_|_$/g, "")
		.slice(0, 32);
	return limpo.length >= 2 ? limpo : padrao;
}

function lerItens(texto, anexos) {
	const itens = [];
	let unicode = 0;
	let ultimo = null;
	for (const token of String(texto || "").match(REGEX_TOKEN) || []) {
		const emoji = token.match(REGEX_EMOJI);
		if (emoji) {
			const [, animado, nome, id] = emoji;
			ultimo = {
				nome,
				animado: !!animado,
				url: `https://cdn.discordapp.com/emojis/${id}.${animado ? "gif" : "png"}`,
				origem: token,
			};
			itens.push(ultimo);
			continue;
		}
		if (/^https?:\/\//i.test(token)) {
			const caminho = token.split(/[?#]/)[0];
			ultimo = {
				nome: limparNome(caminho.split("/").pop()),
				animado: /\.gif$/i.test(caminho),
				url: token,
				origem: token,
			};
			itens.push(ultimo);
			continue;
		}
		if (REGEX_UNICODE.test(token)) {
			unicode++;
			ultimo = null;
			continue;
		}
		if (ultimo && !ultimo.renomeado && REGEX_NOME.test(token)) {
			ultimo.nome = token;
			ultimo.renomeado = true;
			ultimo = null;
		}
	}

	const imagens = [...(anexos?.values?.() || [])].filter(
		(a) => a.contentType?.startsWith("image/") || /\.(png|jpe?g|gif|webp)$/i.test(a.name || "")
	);
	for (const [i, anexo] of imagens.entries()) {
		itens.push({
			nome: limparNome(anexo.name, `emoji_${i + 1}`),
			animado: anexo.contentType === "image/gif" || /\.gif$/i.test(anexo.name || ""),
			url: anexo.url,
			origem: anexo.name,
		});
	}
	if (imagens.length === 1 && itens.length === 1) {
		const palavras = (String(texto || "").match(REGEX_TOKEN) || []).filter((t) => REGEX_NOME.test(t));
		if (palavras.length === 1) itens[0].nome = palavras[0];
	}
	return { itens, unicode };
}

const ehGrandeDemais = (erro) =>
	erro?.code === 50045 || (erro?.code === 50035 && /256|too large|size/i.test(erro?.message || ""));

function motivoDoErro(erro) {
	if (ehGrandeDemais(erro)) return "a imagem é grande demais (máx. 256 KB)";
	switch (erro?.code) {
		case 30008:
			return "o servidor não tem mais espaço para emojis";
		case 50035:
			return "nome ou imagem inválidos";
		case 50013:
			return "estou sem permissão para gerenciar emojis";
		case 50138:
			return "não consegui redimensionar a imagem";
		default:
			if (/ENOTFOUND|fetch|404|415/i.test(erro?.message || "")) return "não consegui baixar a imagem";
			return "o Discord recusou a imagem";
	}
}

async function criarEmoji(guild, item, autor) {
	const opcoes = { name: item.nome, reason: `Adicionado por ${autor.tag} via addemoji` };
	try {
		return await guild.emojis.create({ attachment: item.url, ...opcoes });
	} catch (erro) {
		if (ehGrandeDemais(erro) && item.url.startsWith("https://cdn.discordapp.com/emojis/")) {
			return guild.emojis.create({ attachment: `${item.url}?size=64`, ...opcoes });
		}
		throw erro;
	}
}

module.exports = {
	name: "addemoji",
	aliases: ["adicionaremoji", "addemojis", "ae"],
	description: "Adiciona um ou vários emojis ao servidor (emojis de outros servidores, links ou imagens anexadas).",
	userPermissions: [PermissionFlagsBits.ManageGuildExpressions],
	botPermissions: [PermissionFlagsBits.ManageGuildExpressions],
	category: "Admin",
	usage: "addemoji <emojis...> | addemoji <emoji ou link> <nome>",
	cooldown: 5,
	run: async (client, message, args, prefix) => {
		const cor = await pegarCor();
		const caixa = (texto) =>
			new ContainerBuilder().setAccentColor(cor).addTextDisplayComponents(new TextDisplayBuilder().setContent(texto));
		const responder = (container) =>
			message.reply({
				components: [container],
				flags: MessageFlags.IsComponentsV2,
				allowedMentions: { repliedUser: false },
			});

		const { itens, unicode } = lerItens(args.join(" "), message.attachments);

		if (itens.length === 0) {
			const extra = unicode
				? textoBot("addemoji__emojis_padrao_discord_como")
				: textoBot("addemoji__uso_addemoji_emojis_addemoji", { prefix });
			return responder(
				caixa(
					textoBot("addemoji__por_favor_insira_emoji", { extra })
				)
			);
		}

		const lote = itens.slice(0, MAX_POR_VEZ);
		const guild = message.guild;
		const slots = SLOTS_POR_NIVEL[guild.premiumTier] ?? 50;
		await guild.emojis.fetch().catch(() => {});
		const livres = {
			estatico: slots - guild.emojis.cache.filter((e) => !e.animated).size,
			animado: slots - guild.emojis.cache.filter((e) => e.animated).size,
		};

		const aviso = await responder(
			caixa(textoBot("addemoji__adicionando", { lote_length: lote.length, valor: lote.length === 1 ? "emoji" : "emojis" }))
		).catch(() => null);

		const adicionados = [];
		const falhas = [];
		for (const item of lote) {
			const tipo = item.animado ? "animado" : "estatico";
			if (livres[tipo] <= 0) {
				falhas.push({ item, motivo: `sem espaço para emojis ${item.animado ? "animados" : "estáticos"}` });
				continue;
			}
			try {
				const criado = await criarEmoji(guild, item, message.author);
				adicionados.push(criado);
				livres[tipo]--;
			} catch (erro) {
				if (erro?.code === 30008) livres[tipo] = 0;
				falhas.push({ item, motivo: motivoDoErro(erro) });
			}
		}

		const container = new ContainerBuilder().setAccentColor(cor);
		if (adicionados.length > 0) {
			container.addTextDisplayComponents(
				new TextDisplayBuilder().setContent(
					`${emoji("certo")} **${adicionados.length} ${adicionados.length === 1 ? "emoji adicionado" : "emojis adicionados"}**\n` +
						adicionados.map((e) => `${e} \`:${e.name}:\``).join("\n")
				)
			);
		}
		if (falhas.length > 0) {
			if (adicionados.length > 0) {
				container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small));
			}
			container.addTextDisplayComponents(
				new TextDisplayBuilder().setContent(
					`${emoji("erro")} **${falhas.length === 1 ? "Não deu para adicionar" : `${falhas.length} não foram adicionados`}**\n` +
						falhas.map(({ item, motivo }) => `-# \`${item.nome}\`: ${motivo}`).join("\n")
				)
			);
		}
		const notas = [];
		if (itens.length > MAX_POR_VEZ) notas.push(`Só dá para adicionar ${MAX_POR_VEZ} por vez: ${itens.length - MAX_POR_VEZ} ficaram de fora.`);
		if (unicode) notas.push("Emojis padrão do Discord (como 😀) foram ignorados.");
		if (notas.length) {
			container.addTextDisplayComponents(new TextDisplayBuilder().setContent(notas.map((n) => `-# ${n}`).join("\n")));
		}

		const payload = { components: [container], flags: MessageFlags.IsComponentsV2, allowedMentions: { repliedUser: false } };
		if (aviso?.edit) return aviso.edit(payload).catch(() => responder(container));
		return responder(container);
	},
};
