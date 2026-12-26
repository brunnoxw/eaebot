const {
	Events,
	ContainerBuilder,
	SectionBuilder,
	TextDisplayBuilder,
	ThumbnailBuilder,
	SeparatorBuilder,
	SeparatorSpacingSize,
	MessageFlags,
	MediaGalleryBuilder,
	MediaGalleryItemBuilder,
	AllowedMentionsTypes,
	AttachmentBuilder,
} = require("discord.js");
const Familia = require("../database/models/familia");
const FamiliaConfig = require("../database/models/familiaconfig");
const voiceTracking = require("./voiceStateUpdateFamilia");
const cacheManager = require("../utils/cache");
const https = require("https");
const http = require("http");
const corDefault = 0xffffff;
const convertHexToNumber = (hexString) => {
	if (!hexString) return corDefault;
	const cleanHex = hexString.replace("#", "");
	return parseInt(cleanHex, 16);
};
const pegarCorEmbed = async (client) => {
	return await cacheManager.getEmbedColor();
};
let rankingMessageId = null;
let rankingChannelId = null;
let rankingGuildId = null;
let atualizacaoInterval = null;
function formatarTempo(segundos) {
	if (segundos === 0) return "0s";
	const dias = Math.floor(segundos / 86400);
	const horas = Math.floor((segundos % 86400) / 3600);
	const minutos = Math.floor((segundos % 3600) / 60);
	const segs = segundos % 60;
	const partes = [];
	if (dias > 0) partes.push(`${dias}d`);
	if (horas > 0) partes.push(`${horas}h`);
	if (minutos > 0) partes.push(`${minutos}m`);
	if (segs > 0) partes.push(`${segs}s`);
	return partes.join(" ");
}
const cacheNomesFamilia = new Map();
const CACHE_TTL = 5 * 60 * 1000;
async function obterNomeFamilia(familia, client) {
	if (familia.nome) return familia.nome;
	const cacheKey = familia.ownerID;
	const cached = cacheNomesFamilia.get(cacheKey);
	if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
		return cached.nome;
	}
	try {
		const owner =
			client.users.cache.get(familia.ownerID) ||
			(await client.users.fetch(familia.ownerID).catch(() => null));
		const nome = owner ? `Família de ${owner.username}` : "Família sem nome";
		cacheNomesFamilia.set(cacheKey, {
			nome,
			timestamp: Date.now(),
		});
		return nome;
	} catch (error) {
		return "Família sem nome";
	}
}
async function reorganizarCanaisDeVoz(client, guildId) {
	try {
		const familiasRanqueadas = await Familia.find({
			"call.id": { $ne: null },
		})
			.sort({ membrosAtuaisCall: -1, recordCall: -1 })
			.lean();
		if (familiasRanqueadas.length === 0) {
			return;
		}
		const guild =
			client.guilds.cache.get(guildId) ||
			(await client.guilds.fetch(guildId).catch(() => null));
		if (!guild) return;
		await guild.channels.fetch();
		const familiasPorCategoria = new Map();
		for (const familia of familiasRanqueadas) {
			const channel = guild.channels.cache.get(familia.call.id);
			if (!channel || !channel.parentId) continue;
			if (!familiasPorCategoria.has(channel.parentId)) {
				familiasPorCategoria.set(channel.parentId, []);
			}
			familiasPorCategoria.get(channel.parentId).push({
				familia,
				channel,
			});
		}
		for (const [categoriaId, familias] of familiasPorCategoria) {
			try {
				for (let i = 0; i < familias.length; i++) {
					const { channel } = familias[i];
					const posicaoDesejada = i;
					if (channel.position !== posicaoDesejada) {
						await channel
							.setPosition(posicaoDesejada, {
								relative: false,
								reason:
									"[RANKING] Reorganização automática baseada no ranking de membros",
							})
							.catch((error) => {
								console.error(
									`[RANKING] Erro ao mover canal ${channel.name}:`,
									error.message
								);
							});
					}
				}
				console.log(
					`[RANKING] ${familias.length} canais reorganizados na categoria ${categoriaId}`
				);
			} catch (error) {
				console.error(
					`[RANKING] Erro ao reorganizar categoria ${categoriaId}:`,
					error
				);
			}
		}
	} catch (error) {
		console.error("[RANKING] Erro ao reorganizar canais de voz:", error);
	}
}
async function criarContainerRanking(client, guildId) {
	try {
		const todasFamilias = await Familia.find({ "call.id": { $ne: null } })
			.sort({ membrosAtuaisCall: -1, recordCall: -1 })
			.lean();
		const topMembros = todasFamilias.slice(0, 5);
		const topTempo = [...todasFamilias]
			.sort((a, b) => b.tempoTotalCall - a.tempoTotalCall)
			.slice(0, 5);
		const top1Membros =
			[...todasFamilias].sort((a, b) => b.recordCall - a.recordCall)[0] || null;
		const top1Tempo =
			[...todasFamilias].sort((a, b) => b.recordTempo - a.recordTempo)[0] ||
			null;
		const guild =
			client.guilds.cache.get(guildId) ||
			(await client.guilds.fetch(guildId).catch(() => null));
		const iconURL = guild?.iconURL({ dynamic: true }) || null;
		const corEmbed = await pegarCorEmbed(client);
		const proximaAtualizacao = Math.floor(Date.now() / 1000) + 30;
		let container = new ContainerBuilder()
			.setAccentColor(convertHexToNumber(corEmbed))
			.addSectionComponents(
				new SectionBuilder()
					.setThumbnailAccessory(
						new ThumbnailBuilder().setURL(
							iconURL || "https://cdn.discordapp.com/embed/avatars/0.png"
						)
					)
					.addTextDisplayComponents(
						new TextDisplayBuilder().setContent(
							`## ${emoji("trofeu")} ${guild.name} - Groups`
						),
						new TextDisplayBuilder().setContent(
							`-# O Sistema Groups reorganiza as calls conforme a quantidade de membros ativos nos groups.`
						)
					)
			)
			.addSeparatorComponents(
				new SeparatorBuilder()
					.setSpacing(SeparatorSpacingSize.Large)
					.setDivider(true)
			);
		container = container.addTextDisplayComponents(
			new TextDisplayBuilder().setContent(
				`### ${emoji("position")} Top 5 - Membros em Call`
			)
		);
		if (topMembros.length > 0) {
			for (let i = 0; i < topMembros.length; i++) {
				const familia = topMembros[i];
				const nomeFamilia = await obterNomeFamilia(familia, client);
				const medalha =
					i === 0
						? `${emoji("rank_1")}`
						: i === 1
							? `${emoji("rank_2")}`
							: i === 2
								? `${emoji("rank_3")}`
								: `**${i + 1}.**`;
				const status =
					familia.membrosAtuaisCall > 0
						? `${emoji("online")}`
						: `${emoji("offline")}`;
				const infoCall = familia.call?.id
					? `<#${familia.call.id}>`
					: "`Sem call`";
				const infoCargo = familia.cargo?.id
					? `<@&${familia.cargo.id}>`
					: "`Sem cargo`";
				container = container.addTextDisplayComponents(
					new TextDisplayBuilder().setContent(
						`${medalha} ${status} ${infoCall} - ${familia.membrosAtuaisCall} membros`
					)
				);
			}
		} else {
			container = container.addTextDisplayComponents(
				new TextDisplayBuilder().setContent(
					`${emoji("erro")} \`Nenhuma família com call configurada\``
				)
			);
		}
		container = container.addSeparatorComponents(
			new SeparatorBuilder()
				.setSpacing(SeparatorSpacingSize.Large)
				.setDivider(true)
		);
		container = container.addTextDisplayComponents(
			new TextDisplayBuilder().setContent(
				`### ${emoji("relogio")} Top 5 - Tempo Total de Call`
			)
		);
		if (topTempo.length > 0) {
			for (let i = 0; i < topTempo.length; i++) {
				const familia = topTempo[i];
				const nomeFamilia = await obterNomeFamilia(familia, client);
				const medalha =
					i === 0
						? `${emoji("rank_1")}`
						: i === 1
							? `${emoji("rank_2")}`
							: i === 2
								? `${emoji("rank_3")}`
								: `**${i + 1}.**`;
				const infoCall = familia.call?.id
					? `<#${familia.call.id}>`
					: "*Sem call*";
				const infoCargo = familia.cargo?.id
					? `<@&${familia.cargo.id}>`
					: "*Sem cargo*";
				container = container.addTextDisplayComponents(
					new TextDisplayBuilder().setContent(
						`${medalha} **${infoCall}** - ${formatarTempo(familia.tempoTotalCall)}`
					)
				);
			}
		} else {
			container = container.addTextDisplayComponents(
				new TextDisplayBuilder().setContent(
					`${emoji("erro")} \`Nenhuma família com tempo registrado\``
				)
			);
		}
		container = container.addSeparatorComponents(
			new SeparatorBuilder()
				.setSpacing(SeparatorSpacingSize.Large)
				.setDivider(true)
		);
		container = container.addTextDisplayComponents(
			new TextDisplayBuilder().setContent(`### ${emoji("star")} Top 1 Geral`)
		);
		if (top1Membros && top1Tempo) {
			const nomeTop1Membros = await obterNomeFamilia(top1Membros, client);
			const nomeTop1Tempo = await obterNomeFamilia(top1Tempo, client);
			container = container.addTextDisplayComponents(
				new TextDisplayBuilder().setContent(
					`${emoji("users")} **Record de Membros:** ${nomeTop1Membros} - ${top1Membros.recordCall} membros\n${emoji("relogio")} **Record de Tempo:** ${nomeTop1Tempo} - ${formatarTempo(top1Tempo.recordTempo)}`
				)
			);
		} else if (top1Membros) {
			const nomeTop1Membros = await obterNomeFamilia(top1Membros, client);
			container = container.addTextDisplayComponents(
				new TextDisplayBuilder().setContent(
					`${emoji("users")} **Record de Membros:** ${nomeTop1Membros} - ${top1Membros.recordCall} membros`
				)
			);
		} else if (top1Tempo) {
			const nomeTop1Tempo = await obterNomeFamilia(top1Tempo, client);
			container = container.addTextDisplayComponents(
				new TextDisplayBuilder().setContent(
					`${emoji("relogio")} **Record de Tempo:** ${nomeTop1Tempo} - ${formatarTempo(top1Tempo.recordTempo)}`
				)
			);
		} else {
			container = container.addTextDisplayComponents(
				new TextDisplayBuilder().setContent(
					`${emoji("erro")} \`Nenhum record registrado ainda\``
				)
			);
		}
		container = container.addSeparatorComponents(
			new SeparatorBuilder()
				.setSpacing(SeparatorSpacingSize.Large)
				.setDivider(true)
		);
		container = container.addMediaGalleryComponents(
			new MediaGalleryBuilder().addItems(
				new MediaGalleryItemBuilder().setURL(
					`https://cdn.discordapp.com/attachments/1434307763714003045/1434333527888892025/2f36abab6675201d6846114999d0eaec.png?ex=6907f2b1&is=6906a131&hm=a888326a0d972e4ffde82347563d2f7e9a1e6f1e5b1324d5f2e65b99914a4758&`
				)
			)
		);
		container = container.addTextDisplayComponents(
			new TextDisplayBuilder().setContent(
				`-# ${emoji("relogio")} Próxima atualização <t:${proximaAtualizacao}:R>`
			)
		);
		return container;
	} catch (error) {
		console.error("[RANKING] Erro ao criar container:", error);
		const proximaAtualizacaoErro = Math.floor(Date.now() / 1000) + 30;
		return new ContainerBuilder()
			.addTextDisplayComponents(
				new TextDisplayBuilder().setContent(
					`## ${emoji("erro")} Erro ao carregar ranking`
				),
				new TextDisplayBuilder().setContent(
					"Ocorreu um erro ao carregar o ranking de famílias."
				)
			)
			.addSeparatorComponents(
				new SeparatorBuilder()
					.setSpacing(SeparatorSpacingSize.Large)
					.setDivider(true)
			)
			.addTextDisplayComponents(
				new TextDisplayBuilder().setContent(
					`-# ${emoji("relogio")} Próxima atualização <t:${proximaAtualizacaoErro}:R>`
				)
			);
	}
}
async function atualizarRanking(client) {
	try {
		if (!rankingChannelId || !rankingMessageId) {
			return;
		}
		const channel = await client.channels
			.fetch(rankingChannelId)
			.catch(() => null);
		if (!channel) {
			rankingMessageId = null;
			rankingChannelId = null;
			rankingGuildId = null;
			if (process.env.ID_SERVIDOR) {
				const config = await FamiliaConfig.obterConfig(process.env.ID_SERVIDOR);
				config.rankingChannelId = null;
				config.rankingMessageId = null;
				await config.save();
			}
			return;
		}
		const message = await channel.messages
			.fetch(rankingMessageId)
			.catch(() => null);
		if (!message) {
			rankingMessageId = null;
			rankingChannelId = null;
			rankingGuildId = null;
			const config = await FamiliaConfig.obterConfig(channel.guild.id);
			config.rankingMessageId = null;
			await config.save();
			return;
		}
		await voiceTracking.atualizarTodosTempos();
		await reorganizarCanaisDeVoz(client, message.guild.id);
		const container = await criarContainerRanking(client, message.guild.id);
		await message.edit({
			components: [container],
			flags: MessageFlags.IsComponentsV2,
			allowedMentions: { parse: [] },
		});
		console.log("[RANKING] Ranking atualizado com sucesso");
	} catch (error) {
		console.error("[RANKING] Erro ao atualizar ranking:", error);
	}
}
async function enviarRanking(client, channelId) {
	try {
		const channel = await client.channels.fetch(channelId).catch(() => null);
		if (!channel) {
			return { sucesso: false, erro: "Canal não encontrado" };
		}
		if (!channel.isTextBased()) {
			return { sucesso: false, erro: "O canal precisa ser um canal de texto" };
		}
		await voiceTracking.atualizarTodosTempos();
		await reorganizarCanaisDeVoz(client, channel.guild.id);
		const container = await criarContainerRanking(client, channel.guild.id);
		const sentMessage = await channel.send({
			components: [container],
			flags: MessageFlags.IsComponentsV2,
			allowedMentions: { parse: [] },
		});
		rankingMessageId = sentMessage.id;
		rankingChannelId = channelId;
		rankingGuildId = channel.guild.id;
		const config = await FamiliaConfig.obterConfig(channel.guild.id);
		config.rankingChannelId = channelId;
		config.rankingMessageId = sentMessage.id;
		await config.save();
		console.log(
			`[RANKING] Ranking enviado no canal ${channelId} e salvo no banco de dados`
		);
		return { sucesso: true, messageId: sentMessage.id };
	} catch (error) {
		console.error("[RANKING] Erro ao enviar ranking:", error);
		return { sucesso: false, erro: error.message };
	}
}
async function carregarConfiguracoesRanking(client) {
	try {
		if (!process.env.ID_SERVIDOR) {
			console.log("[RANKING] ID_SERVIDOR não encontrado no ambiente");
			return false;
		}
		const config = await FamiliaConfig.obterConfig(process.env.ID_SERVIDOR);
		if (!config.rankingChannelId || !config.rankingMessageId) {
			console.log(
				"[RANKING] Nenhuma configuração de ranking salva no banco de dados"
			);
			return false;
		}
		const channel = await client.channels
			.fetch(config.rankingChannelId)
			.catch(() => null);
		if (!channel) {
			console.log(
				"[RANKING] Canal do ranking não encontrado, limpando configurações"
			);
			config.rankingChannelId = null;
			config.rankingMessageId = null;
			await config.save();
			return false;
		}
		const message = await channel.messages
			.fetch(config.rankingMessageId)
			.catch(() => null);
		if (!message) {
			console.log(
				"[RANKING] Mensagem do ranking não encontrada, limpando configurações"
			);
			config.rankingMessageId = null;
			await config.save();
			return false;
		}
		rankingChannelId = config.rankingChannelId;
		rankingMessageId = config.rankingMessageId;
		rankingGuildId = process.env.ID_SERVIDOR;
		console.log(
			`[RANKING] Configurações carregadas do banco de dados - Canal: ${rankingChannelId}, Mensagem: ${rankingMessageId}`
		);
		return true;
	} catch (error) {
		console.error(
			"[RANKING] Erro ao carregar configurações do banco de dados:",
			error
		);
		return false;
	}
}
function iniciarAtualizacaoAutomatica(client) {
	if (atualizacaoInterval) {
		clearInterval(atualizacaoInterval);
	}
	atualizacaoInterval = setInterval(() => {
		atualizarRanking(client);
	}, 30000);
	console.log(
		"[RANKING] Sistema de atualização automática iniciado (30 segundos)"
	);
}
module.exports = {
	name: Events.ClientReady,
	once: false,
	async execute(client) {
		await voiceTracking.inicializarTracking(client);
		const configuracaoCarregada = await carregarConfiguracoesRanking(client);
		if (configuracaoCarregada) {
			console.log(
				"[RANKING] Sistema de ranking inicializado com configurações persistidas"
			);
		} else {
			console.log(
				"[RANKING] Sistema de ranking inicializado (sem configuração prévia)"
			);
		}
		iniciarAtualizacaoAutomatica(client);
	},
	enviarRanking,
	atualizarRanking,
	carregarConfiguracoesRanking,
	reorganizarCanaisDeVoz,
	getRankingInfo: () => ({
		channelId: rankingChannelId,
		messageId: rankingMessageId,
		guildId: rankingGuildId,
	}),
};
