const {
	ContainerBuilder,
	TextDisplayBuilder,
	SectionBuilder,
	ThumbnailBuilder,
	SeparatorBuilder,
	SeparatorSpacingSize,
	MediaGalleryBuilder,
	MediaGalleryItemBuilder,
	FileBuilder,
	MessageFlags,
} = require("discord.js");

const separador = () =>
	new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true);

function containerLog({ cor, titulo, descricao, campos = [], thumbnail, rodape, timestamp, textoPequeno = false }) {
	const container = new ContainerBuilder();
	if (typeof cor === "number" && !Number.isNaN(cor)) container.setAccentColor(cor);
	container.addTextDisplayComponents(
		new TextDisplayBuilder().setContent(`${textoPequeno ? "-#" : "##"} ${titulo}`)
	);
	container.addSeparatorComponents(separador());
	const corpo = [
		descricao,
		...campos
			.filter((c) => c && c.valor !== undefined && c.valor !== null && c.valor !== "")
			.map((c) => `**${c.nome}**\n${c.valor}`),
	]
		.filter(Boolean)
		.join("\n\n");
	if (corpo) {
		const conteudo = textoPequeno ? corpo.split("\n").map((linha) => linha ? `-# ${linha}` : "").join("\n") : corpo;
		const texto = new TextDisplayBuilder().setContent(conteudo.slice(0, 4000));
		if (thumbnail) {
			container.addSectionComponents(
				new SectionBuilder()
					.addTextDisplayComponents(texto)
					.setThumbnailAccessory(new ThumbnailBuilder().setURL(thumbnail))
			);
		} else {
			container.addTextDisplayComponents(texto);
		}
	}
	const partesRodape = [
		rodape,
		timestamp ? `<t:${Math.floor(Date.now() / 1000)}:f>` : null,
	].filter(Boolean);
	if (partesRodape.length) {
		container.addSeparatorComponents(separador());
		container.addTextDisplayComponents(
			new TextDisplayBuilder().setContent(`-# ${partesRodape.join(" • ")}`)
		);
	}
	return container;
}

const payloadV2 = (container, extra = {}) => ({
	components: [container],
	flags: MessageFlags.IsComponentsV2,
	allowedMentions: { parse: [] },
	...extra,
});

const payloadWebhookV2 = (container, extra = {}) => ({
	...payloadV2(container),
	withComponents: true,
	...extra,
});

const EXT_IMAGEM = /\.(png|jpe?g|gif|webp)$/i;

const temFlagV2 = (flags) =>
	[].concat(flags ?? []).some(
		(f) =>
			f === MessageFlags.IsComponentsV2 ||
			f === "IsComponentsV2" ||
			(typeof f === "number" && (f & MessageFlags.IsComponentsV2) !== 0) ||
			(typeof f === "bigint" && (f & BigInt(MessageFlags.IsComponentsV2)) !== 0n)
	);

function paraV2(payload) {
	if (typeof payload === "string") payload = { content: payload };
	if (!payload || typeof payload !== "object") return payload;
	if (temFlagV2(payload.flags)) return payload;
	const arquivos = [].concat(payload.files ?? []);
	if (!payload.content && arquivos.length === 0) return payload;

	const container = new ContainerBuilder();
	if (payload.content) {
		container.addTextDisplayComponents(
			new TextDisplayBuilder().setContent(String(payload.content).slice(0, 4000))
		);
	}
	const nomeDe = (a) => a?.name ?? a?.attachment?.name ?? null;
	const imagens = arquivos.filter((a) => EXT_IMAGEM.test(nomeDe(a) || ""));
	const outros = arquivos.filter((a) => nomeDe(a) && !imagens.includes(a));
	if (imagens.length) {
		const galeria = new MediaGalleryBuilder();
		for (const img of imagens.slice(0, 10)) {
			galeria.addItems(
				new MediaGalleryItemBuilder().setURL(`attachment://${nomeDe(img)}`)
			);
		}
		container.addMediaGalleryComponents(galeria);
	}
	for (const arq of outros) {
		container.addFileComponents(new FileBuilder().setURL(`attachment://${nomeDe(arq)}`));
	}
	for (const linha of [].concat(payload.components ?? [])) {
		container.addActionRowComponents(linha);
	}

	const { content, embeds, components, flags, ...resto } = payload;
	const efemero = resto.ephemeral || [].concat(flags ?? []).some(
		(f) =>
			f === MessageFlags.Ephemeral ||
			f === "Ephemeral" ||
			(typeof f === "number" && (f & MessageFlags.Ephemeral) !== 0)
	);
	delete resto.ephemeral;
	return {
		...resto,
		components: [container],
		flags: efemero
			? [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral]
			: MessageFlags.IsComponentsV2,
	};
}

function estiloDaCor(cor) {
	const { ButtonStyle } = require("discord.js");
	const n = typeof cor === "number" ? cor : parseInt(String(cor || "").replace("#", ""), 16);
	if (Number.isNaN(n)) return ButtonStyle.Primary;
	const r = ((n >> 16) & 255) / 255;
	const g = ((n >> 8) & 255) / 255;
	const b = (n & 255) / 255;
	const max = Math.max(r, g, b);
	const min = Math.min(r, g, b);
	const d = max - min;
	if (d < 0.15 || max < 0.2) return ButtonStyle.Secondary;
	let h;
	if (max === r) h = ((g - b) / d) % 6;
	else if (max === g) h = (b - r) / d + 2;
	else h = (r - g) / d + 4;
	h = (h * 60 + 360) % 360;
	if (h >= 70 && h < 170) return ButtonStyle.Success;
	if (h < 25 || h >= 330) return ButtonStyle.Danger;
	if (h >= 170 && h < 300) return ButtonStyle.Primary;
	return ButtonStyle.Secondary;
}

module.exports = { containerLog, payloadV2, payloadWebhookV2, separador, paraV2, estiloDaCor };
