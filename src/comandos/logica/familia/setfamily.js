const textoBot = require("../../../utils/textos").registrar("Família (admin)", {
	setfamily__gerenciamento_familias_admin: "## {emoji:config} Gerenciamento de Famílias (Admin)",
	setfamily__use_subcomandos_abaixo_para: "> Use os subcomandos abaixo para gerenciar permissões de famílias:",
	setfamily__apenas_administradores_podem_usar: "-# Apenas administradores podem usar este comando",
	setfamily__subcomando_nao_encontrado_use: "> {emoji:erro} Subcomando `{subcomando}` não encontrado. Use `{prefix}setfamily` para ver os comandos disponíveis.",
	setfamily__mencione_usuario_forneca_dele: "> {emoji:erro} Mencione um usuário ou forneça o ID dele.\n\n**Uso:** `!setfamily set @usuario`",
	setfamily__usuario_possui_uma_familia: "> {emoji:alerta} O usuário {membro} já possui uma família registrada.",
	setfamily__usuario_agora_pode_gerenciar: "> {emoji:certo} O usuário {membro} agora pode gerenciar uma família.",
	setfamily__ocorreu_erro_dar_permissao: "> {emoji:erro} Ocorreu um erro ao dar a permissão de família.",
	setfamily__mencione_usuario_forneca_dele_2: "> {emoji:erro} Mencione um usuário ou forneça o ID dele.\n\n**Uso:** `!setfamily remove @usuario`",
	setfamily__usuario_nao_possui_uma: "> {emoji:erro} O usuário {membro} não possui uma família registrada.",
	setfamily__permissao_familia_usuario_foi: "> {emoji:certo} A permissão de família do usuário {membro} foi removida com sucesso.",
	setfamily__ocorreu_erro_remover_permissao: "> {emoji:erro} Ocorreu um erro ao remover a permissão de família.",
	setfamily__uma_familia_registrada: "> {emoji:erro} {valor} uma família registrada.",
	setfamily__informacoes_familia: "## {emoji:info} Informações da Família",
	setfamily__ocorreu_erro_buscar_informacoes: "> {emoji:erro} Ocorreu um erro ao buscar as informações da família.",
	setfamily__nao_usuarios_com_permissao: "> {emoji:alerta} Não há usuários com permissão de família registrados neste servidor.",
	setfamily__usuarios_com_permissao_familia: "## {emoji:family} Usuários com Permissão de Família",
	setfamily__total_usuario_com_permissao: "-# Total: {familias_length} usuário(s) com permissão",
	setfamily__ocorreu_erro_listar_familias: "> {emoji:erro} Ocorreu um erro ao listar as famílias.",
});

const {
	PermissionFlagsBits,
	ContainerBuilder,
	MessageFlags,
	SeparatorSpacingSize,
} = require("discord.js");
const cacheManager = require("../../../utils/cache");
require("../../../utils/functions");

const corDefault = 0xffffff;

const convertHexToNumber = (hexString) => {
	if (!hexString) return corDefault;
	const cleanHex = hexString.replace("#", "");
	return parseInt(cleanHex, 16);
};

const pegarCorEmbed = async (client) => {
	return await cacheManager.getEmbedColor();
};

const criarMensagemErro = async (client, mensagem) => {
	return new ContainerBuilder()
		.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
		.addTextDisplayComponents((textDisplay) =>
			textDisplay.setContent(mensagem)
		);
};

module.exports = {
	name: "setfamily",
	aliases: ["setfamilia", "familyset", "familiaset", "sfamily", "sfamilia"],
	description: "Sistema de gerenciamento de permissões de famílias (Admin)",
	userPermissions: [PermissionFlagsBits.Administrator],
	botPermissions: [],
	category: "Admin",
	cooldown: 3,
	dev: false,
	run: async (client, message, args, prefix, devs) => {
		const subcomando = args[0]?.toLowerCase();
		if (!subcomando) {
			const container = new ContainerBuilder()
				.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
				.addTextDisplayComponents((text) =>
					text.setContent(
						textoBot("setfamily__gerenciamento_familias_admin")
					)
				)
				.addSeparatorComponents((separator) =>
					separator.setSpacing(SeparatorSpacingSize.Small)
				)
				.addTextDisplayComponents((text) =>
					text.setContent(
						textoBot("setfamily__use_subcomandos_abaixo_para")
					)
				)
				.addSeparatorComponents((separator) =>
					separator.setSpacing(SeparatorSpacingSize.Small)
				)
				.addTextDisplayComponents((text) =>
					text.setContent(
						`**${emoji("certo")} \`${prefix}setfamily set @usuario\`**\n` +
							`> Dar permissão para gerenciar família`
					)
				)
				.addSeparatorComponents((separator) =>
					separator.setSpacing(SeparatorSpacingSize.Small)
				)
				.addTextDisplayComponents((text) =>
					text.setContent(
						`**${emoji("erro")} \`${prefix}setfamily remove @usuario\`**\n` +
							`> Remover permissão de família`
					)
				)
				.addSeparatorComponents((separator) =>
					separator.setSpacing(SeparatorSpacingSize.Small)
				)
				.addTextDisplayComponents((text) =>
					text.setContent(
						`**${emoji("info")} \`${prefix}setfamily info [@usuario]\`**\n` +
							`> Ver informações de uma família`
					)
				)
				.addSeparatorComponents((separator) =>
					separator.setSpacing(SeparatorSpacingSize.Small)
				)
				.addTextDisplayComponents((text) =>
					text.setContent(
						`**${emoji("texto")} \`${prefix}setfamily list\`**\n` +
							`> Listar todas as famílias do servidor`
					)
				)
				.addSeparatorComponents((separator) =>
					separator.setSpacing(SeparatorSpacingSize.Small)
				)
				.addTextDisplayComponents((text) =>
					text.setContent(textoBot("setfamily__apenas_administradores_podem_usar"))
				);
			return message.reply({
				components: [container],
				flags: MessageFlags.IsComponentsV2,
			});
		}
		switch (subcomando) {
			case "set":
				await handleSet(client, message, args.slice(1));
				break;
			case "remove":
				await handleRemove(client, message, args.slice(1));
				break;
			case "info":
				await handleInfo(client, message, args.slice(1));
				break;
			case "list":
				await handleList(client, message);
				break;
			default:
				const container = await criarMensagemErro(
					client,
					textoBot("setfamily__subcomando_nao_encontrado_use", { subcomando, prefix })
				);
				return message.reply({
					components: [container],
					flags: MessageFlags.IsComponentsV2,
				});
		}
	},
};
async function handleSet(client, message, args) {
	const membro =
		message.mentions.members.first() ||
		message.guild.members.cache.get(args[0]);
	if (!membro) {
		const container = await criarMensagemErro(
			client,
			textoBot("setfamily__mencione_usuario_forneca_dele")
		);
		return message.reply({
			components: [container],
			flags: MessageFlags.IsComponentsV2,
		});
	}
	try {
		const familiaExistente = await client.database.familia.findOne({
			ownerID: membro.id,
		});
		if (familiaExistente) {
			const container = await criarMensagemErro(
				client,
				textoBot("setfamily__usuario_possui_uma_familia", { membro })
			);
			return message.reply({
				components: [container],
				flags: MessageFlags.IsComponentsV2,
			});
		}
		await client.database.familia.create({
			ownerID: membro.id,
			nome: null,
			call: {
				id: null,
				limite: 0,
			},
			cargo: {
				id: null,
			},
		});
		const container = new ContainerBuilder()
			.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
			.addTextDisplayComponents((text) =>
				text.setContent(
					textoBot("setfamily__usuario_agora_pode_gerenciar", { membro })
				)
			);
		return message.reply({
			components: [container],
			flags: MessageFlags.IsComponentsV2,
		});
	} catch (error) {
		console.error("Erro ao dar permissão de família:", error);
		const container = await criarMensagemErro(
			client,
			textoBot("setfamily__ocorreu_erro_dar_permissao")
		);
		return message.reply({
			components: [container],
			flags: MessageFlags.IsComponentsV2,
		});
	}
}
async function handleRemove(client, message, args) {
	const membro =
		message.mentions.members.first() ||
		message.guild.members.cache.get(args[0]);
	if (!membro) {
		const container = await criarMensagemErro(
			client,
			textoBot("setfamily__mencione_usuario_forneca_dele_2")
		);
		return message.reply({
			components: [container],
			flags: MessageFlags.IsComponentsV2,
		});
	}
	try {
		const familia = await client.database.familia.findOne({
			ownerID: membro.id,
		});
		if (!familia) {
			const container = await criarMensagemErro(
				client,
				textoBot("setfamily__usuario_nao_possui_uma", { membro })
			);
			return message.reply({
				components: [container],
				flags: MessageFlags.IsComponentsV2,
			});
		}
		await client.database.familia.deleteOne({
			ownerID: membro.id,
		});
		const container = new ContainerBuilder()
			.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
			.addTextDisplayComponents((text) =>
				text.setContent(
					textoBot("setfamily__permissao_familia_usuario_foi", { membro })
				)
			);
		return message.reply({
			components: [container],
			flags: MessageFlags.IsComponentsV2,
		});
	} catch (error) {
		console.error("Erro ao remover permissão de família:", error);
		const container = await criarMensagemErro(
			client,
			textoBot("setfamily__ocorreu_erro_remover_permissao")
		);
		return message.reply({
			components: [container],
			flags: MessageFlags.IsComponentsV2,
		});
	}
}
async function handleInfo(client, message, args) {
	let targetUser = message.author;
	if (args[0]) {
		const mentioned =
			message.mentions.users.first() ||
			(await client.users.fetch(args[0]).catch(() => null));
		if (mentioned) {
			targetUser = mentioned;
		}
	}
	try {
		const familia = await client.database.familia.findOne({
			ownerID: targetUser.id,
		});
		if (!familia) {
			const container = await criarMensagemErro(
				client,
				textoBot("setfamily__uma_familia_registrada", { valor: targetUser.id === message.author.id ? "Você não possui" : "Este usuário não possui" })
			);
			return message.reply({
				components: [container],
				flags: MessageFlags.IsComponentsV2,
			});
		}

		const criadoEm = Math.floor(new Date(familia.createdAt).getTime() / 1000);
		const container = new ContainerBuilder()
			.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
			.addTextDisplayComponents((text) =>
				text.setContent(textoBot("setfamily__informacoes_familia"))
			)
			.addSeparatorComponents((separator) =>
				separator.setSpacing(SeparatorSpacingSize.Small)
			)
			.addTextDisplayComponents((text) =>
				text.setContent(
					`**${emoji("coroa")} Dono:** <@${familia.ownerID}>\n` +
						`**${emoji("texto")} Nome:** ${familia.nome || "Não definido"}\n` +
						`**${emoji("voice")} Call ID:** ${familia.call?.id || "Não configurado"}\n` +
						`**${emoji("users")} Limite da Call:** ${familia.call?.limite?.toString() || "0"}\n` +
						`**${emoji("star")} Cargo ID:** ${familia.cargo?.id || "Não configurado"}\n` +
						`**${emoji("data")} Criado em:** <t:${criadoEm}:F>`
				)
			);
		return message.reply({
			components: [container],
			flags: MessageFlags.IsComponentsV2,
		});
	} catch (error) {
		console.error("Erro ao buscar informações da família:", error);
		const container = await criarMensagemErro(
			client,
			textoBot("setfamily__ocorreu_erro_buscar_informacoes")
		);
		return message.reply({
			components: [container],
			flags: MessageFlags.IsComponentsV2,
		});
	}
}
async function handleList(client, message) {
	try {
		const familias = await client.database.familia.find({}).limit(10);
		if (!familias || familias.length === 0) {
			const container = await criarMensagemErro(
				client,
				textoBot("setfamily__nao_usuarios_com_permissao")
			);
			return message.reply({
				components: [container],
				flags: MessageFlags.IsComponentsV2,
			});
		}

		let listaFamilias = "";

		for (let i = 0; i < familias.length; i++) {
			const familia = familias[i];
			const user = await client.users.fetch(familia.ownerID).catch(() => null);
			const userName = user ? user.username : "Usuário desconhecido";
			const nomeFamilia = familia.nome || "Sem nome";
			listaFamilias += `**${i + 1}.** ${nomeFamilia} - ${userName}\n`;
		}

		const container = new ContainerBuilder()
			.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
			.addTextDisplayComponents((text) =>
				text.setContent(
					textoBot("setfamily__usuarios_com_permissao_familia")
				)
			)
			.addSeparatorComponents((separator) =>
				separator.setSpacing(SeparatorSpacingSize.Small)
			)
			.addTextDisplayComponents((text) => text.setContent(listaFamilias))
			.addSeparatorComponents((separator) =>
				separator.setSpacing(SeparatorSpacingSize.Small)
			)
			.addTextDisplayComponents((text) =>
				text.setContent(textoBot("setfamily__total_usuario_com_permissao", { familias_length: familias.length }))
			);
		return message.reply({
			components: [container],
			flags: MessageFlags.IsComponentsV2,
		});
	} catch (error) {
		console.error("Erro ao listar famílias:", error);
		const container = await criarMensagemErro(
			client,
			textoBot("setfamily__ocorreu_erro_listar_familias")
		);
		return message.reply({
			components: [container],
			flags: MessageFlags.IsComponentsV2,
		});
	}
}
