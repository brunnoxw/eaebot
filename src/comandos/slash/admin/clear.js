const textoBot = require("../../../utils/textos").registrar("Limpeza (/clear)", {
	clear_slash__desconhecido: "-# {n} · desconhecido",
	clear_slash__clear_esta_desativado_ative: "> {emoji:erro} O `/clear` está `desativado`. Ative em **Dashboard → Ferramentas**.",
	clear_slash__voce_nao_tem_permissao: "> {emoji:erro} Você não tem permissão para usar o `/clear`.",
	clear_slash__nao_para_limpar_mensagens: "> {emoji:erro} Não dá para limpar mensagens neste canal.",
	clear_slash__preciso_gerenciar_mensagens_ler: "> {emoji:erro} Preciso de `Gerenciar Mensagens` e `Ler Histórico` neste canal.",
	clear_slash__reacoes_removidas_mensage: "> {emoji:certo} Reações removidas de **{limpas}** mensage{valor}.",
	clear_slash__nenhuma_mensagem_com_reacoes: "> {emoji:info} Nenhuma mensagem com reações nas últimas {quantidade}.",
	clear_slash__informe_link_uma_mensagem: "> {emoji:erro} Informe o ID ou link de uma mensagem **deste canal**.",
	clear_slash__informe_ids_links_mensagens: "> {emoji:erro} Informe IDs ou links de mensagens **deste canal**.",
	clear_slash__subcomando_desconhecido: "> {emoji:erro} Subcomando desconhecido.",
	clear_slash__nenhuma_mensagem_encontrada_para: "> {emoji:info} Nenhuma mensagem encontrada para apagar.{motivo}",
	clear_slash__erro_limpar_mensagens: "> {emoji:erro} Erro ao limpar mensagens: {message}",
});

const {
	ApplicationCommandType,
	ApplicationCommandOptionType,
	PermissionFlagsBits,
	MessageFlags,
	ContainerBuilder,
	SeparatorSpacingSize,
} = require("discord.js");
const cacheManager = require("../../../utils/cache");
const { resposta } = require("../../../utils/respostas");
const { ehWhitelistGlobalMembro } = require("../../../utils/whitelistGlobal");
require("../../../utils/functions");

const LIMITE_ABSOLUTO = 1000;
const LIMITE_BUSCA = 1000;
const LIMITE_BUSCA_INTERVALO = 2000;
const LIMITE_REACOES = 100;
const IDADE_MAXIMA_MS = 14 * 24 * 60 * 60 * 1000 - 60 * 1000;

const RE_LINK = /https?:\/\/\S+/i;
const RE_CONVITE =
	/(?:discord\.gg|discord(?:app)?\.com\/invite|dsc\.gg)\/[\w-]+/i;
const RE_IMAGEM = /\.(png|jpe?g|gif|webp|bmp|avif|heic)(\?|$)/i;

const optQuantidade = (obrigatoria = true, max = LIMITE_ABSOLUTO) => ({
	name: "quantidade",
	description: `Quantas mensagens apagar (1-${max})`,
	type: ApplicationCommandOptionType.Integer,
	required: obrigatoria,
	min_value: 1,
	max_value: max,
});

const optTexto = (descricao) => ({
	name: "texto",
	description: descricao,
	type: ApplicationCommandOptionType.String,
	required: true,
	max_length: 200,
});

const sub = (name, description, options = [optQuantidade()]) => ({
	name,
	description,
	type: ApplicationCommandOptionType.Subcommand,
	options,
});

const temImagem = (m) =>
	m.attachments.some(
		(a) => a.contentType?.startsWith("image/") || RE_IMAGEM.test(a.name || "")
	) ||
	m.embeds.some(
		(e) => e.data?.type === "image" || e.data?.type === "gifv" || e.image
	);

const conteudo = (m) => (m.content || "").toLowerCase();

const FILTROS = {
	tudo: () => () => true,
	usuario: (o) => {
		const alvo = o.getUser("usuario", true);
		return (m) => m.author?.id === alvo.id;
	},
	bots: () => (m) => !!m.author?.bot || !!m.webhookId,
	humanos: () => (m) => !m.author?.bot && !m.webhookId,
	embeds: () => (m) => m.embeds.length > 0,
	imagens: () => temImagem,
	anexos: () => (m) => m.attachments.size > 0,
	links: () => (m) => RE_LINK.test(m.content || ""),
	convites: () => (m) => RE_CONVITE.test(m.content || ""),
	mencoes: () => (m) =>
		m.mentions.users.size > 0 ||
		m.mentions.roles.size > 0 ||
		m.mentions.everyone,
	texto: () => (m) =>
		!!m.content &&
		m.attachments.size === 0 &&
		m.embeds.length === 0 &&
		m.stickers.size === 0,
	figurinhas: () => (m) => m.stickers.size > 0,
	contem: (o) => {
		const t = o.getString("texto", true).toLowerCase();
		return (m) => conteudo(m).includes(t);
	},
	"nao-contem": (o) => {
		const t = o.getString("texto", true).toLowerCase();
		return (m) => !conteudo(m).includes(t);
	},
	"comeca-com": (o) => {
		const t = o.getString("texto", true).toLowerCase();
		return (m) => conteudo(m).startsWith(t);
	},
	"termina-com": (o) => {
		const t = o.getString("texto", true).toLowerCase();
		return (m) => conteudo(m).endsWith(t);
	},
};

const NOMES = {
	tudo: "Qualquer mensagem",
	usuario: "De um usuário",
	bots: "De bots",
	humanos: "De humanos",
	embeds: "Com embeds",
	imagens: "Com imagens",
	anexos: "Com anexos",
	links: "Com links",
	convites: "Com convites",
	mencoes: "Com menções",
	texto: "Só texto",
	figurinhas: "Com figurinhas",
	contem: "Que contêm",
	"nao-contem": "Que não contêm",
	"comeca-com": "Que começam com",
	"termina-com": "Que terminam com",
	apos: "Depois de uma mensagem",
	entre: "Entre duas mensagens",
	reacoes: "Reações",
};

const corEmbed = async () => {
	const cor = (await cacheManager.getEmbedColor()) || "#FFFFFF";
	return Number.parseInt(String(cor).replace("#", ""), 16) || 0xffffff;
};

const container = async (texto) =>
	new ContainerBuilder()
		.setAccentColor(await corEmbed())
		.addTextDisplayComponents((t) => t.setContent(texto));

const responder = async (interaction, texto) =>
	interaction.editReply({
		components: [await container(texto)],
		flags: MessageFlags.IsComponentsV2,
	});

function lerMensagem(valor) {
	const v = String(valor || "").trim();
	const link = v.match(/channels\/(?:\d+|@me)\/(\d{17,20})\/(\d{17,20})/);
	if (link) return { canalId: link[1], id: link[2] };
	if (/^\d{17,20}$/.test(v)) return { canalId: null, id: v };
	return null;
}

async function obterConfig(client, guildID) {
	return (
		(await client.database.limparconfig.findOne({ guildID })) ||
		client.database.limparconfig.create({ guildID })
	);
}

function podeUsar(interaction, config) {
	const devs = (process.env.DEVS || "").split(",").map((id) => id.trim());
	const membro = interaction.member;
	if (devs.includes(interaction.user.id)) return true;
	if (interaction.guild.ownerId === interaction.user.id) return true;
	if (config.usuarios_permitidos.includes(interaction.user.id)) return true;
	if (ehWhitelistGlobalMembro(membro, "comandos")) return true;
	if (membro?.roles.cache.some((r) => config.cargos_permitidos.includes(r.id)))
		return true;
	if (
		config.permitir_gerenciar_mensagens &&
		membro?.permissionsIn(interaction.channel).has(
			PermissionFlagsBits.ManageMessages
		)
	)
		return true;
	return false;
}

async function coletar(canal, opcoes) {
	const {
		filtro,
		maximo,
		limiteBusca,
		ignorarFixadas,
		antesDe = null,
		parar = () => false,
		pularIds = new Set(),
	} = opcoes;
	const limiteIdade = Date.now() - IDADE_MAXIMA_MS;
	const encontradas = [];
	const resumo = { lidas: 0, fixadas: 0, antigas: false };
	let cursor = antesDe;

	while (encontradas.length < maximo && resumo.lidas < limiteBusca) {
		const lote = await canal.messages.fetch({
			limit: 100,
			...(cursor ? { before: cursor } : {}),
		});
		if (lote.size === 0) break;
		let fim = false;
		for (const msg of lote.values()) {
			if (parar(msg)) {
				fim = true;
				break;
			}
			if (msg.createdTimestamp < limiteIdade) {
				resumo.antigas = true;
				fim = true;
				break;
			}
			resumo.lidas++;
			if (pularIds.has(msg.id)) continue;
			if (msg.pinned && ignorarFixadas) {
				resumo.fixadas++;
				continue;
			}
			if (filtro(msg)) {
				encontradas.push(msg);
				if (encontradas.length >= maximo) break;
			}
			if (resumo.lidas >= limiteBusca) break;
		}
		if (fim || lote.size < 100) break;
		cursor = lote.last().id;
	}
	return { mensagens: encontradas, ...resumo };
}

async function apagar(canal, mensagens) {
	let apagadas = 0;
	for (let i = 0; i < mensagens.length; i += 100) {
		const lote = mensagens.slice(i, i + 100);
		try {
			const res = await canal.bulkDelete(
				lote.map((m) => m.id),
				true
			);
			apagadas += res.size;
		} catch {
			for (const m of lote) {
				if (await m.delete().then(() => true, () => false)) apagadas++;
			}
		}
	}
	return apagadas;
}

function topAutores(mensagens) {
	const contagem = new Map();
	for (const m of mensagens) {
		const id = m.author?.id || "desconhecido";
		contagem.set(id, (contagem.get(id) || 0) + 1);
	}
	return [...contagem.entries()]
		.sort((a, b) => b[1] - a[1])
		.slice(0, 5)
		.map(([id, n]) =>
			id === "desconhecido" ? textoBot("clear_slash__desconhecido", { n }) : `-# ${n} · <@${id}>`
		)
		.join("\n");
}

async function enviarLog(interaction, config, dados) {
	if (!config.canal_logs) return;
	const canal = interaction.guild.channels.cache.get(config.canal_logs);
	if (!canal?.isTextBased()) return;
	const c = (await container(
		`## ${emoji("trash")} Mensagens limpas\n` +
			`${emoji("users")} **Por:** ${interaction.user} \`${interaction.user.id}\`\n` +
			`${emoji("channel")} **Canal:** ${interaction.channel}\n` +
			`${emoji("info")} **Filtro:** ${dados.filtro}\n` +
			`${emoji("trash")} **Total:** ${dados.total}\n` +
			`${emoji("data")} <t:${Math.floor(Date.now() / 1000)}:F>`
	))
		.addSeparatorComponents((s) => s.setSpacing(SeparatorSpacingSize.Small))
		.addTextDisplayComponents((t) =>
			t.setContent(dados.autores || "-# nenhuma mensagem")
		);
	await canal
		.send({
			components: [c],
			flags: MessageFlags.IsComponentsV2,
			allowedMentions: { parse: [] },
		})
		.catch(() => {});
}

module.exports = {
	name: "clear",
	description: "Limpa mensagens do canal com filtros (bots, usuário, links...)",
	type: ApplicationCommandType.ChatInput,
	userPermissions: [],
	botPermissions: [],
	cooldown: 5,
	options: [
		sub("tudo", "Apaga qualquer tipo de mensagem"),
		sub("usuario", "Apaga mensagens enviadas por um usuário", [
			{
				name: "usuario",
				description: "Usuário cujas mensagens serão apagadas",
				type: ApplicationCommandOptionType.User,
				required: true,
			},
			optQuantidade(),
		]),
		sub("bots", "Apaga mensagens enviadas por bots e webhooks"),
		sub("humanos", "Apaga mensagens enviadas por humanos (não-bots)"),
		sub("embeds", "Apaga mensagens que contêm embeds"),
		sub("imagens", "Apaga mensagens que contêm imagens"),
		sub("anexos", "Apaga mensagens que contêm arquivos anexados"),
		sub("links", "Apaga mensagens que contêm links"),
		sub("convites", "Apaga mensagens que contêm convites do Discord"),
		sub("mencoes", "Apaga mensagens que mencionam usuários ou cargos"),
		sub("texto", "Apaga mensagens só de texto (sem anexos/embeds)"),
		sub("figurinhas", "Apaga mensagens que contêm figurinhas"),
		sub("contem", "Apaga mensagens que contêm um texto", [
			optTexto("Texto procurado"),
			optQuantidade(),
		]),
		sub("nao-contem", "Apaga mensagens que NÃO contêm um texto", [
			optTexto("Texto que a mensagem não pode ter"),
			optQuantidade(),
		]),
		sub("comeca-com", "Apaga mensagens que começam com um texto", [
			optTexto("Começo da mensagem"),
			optQuantidade(),
		]),
		sub("termina-com", "Apaga mensagens que terminam com um texto", [
			optTexto("Final da mensagem"),
			optQuantidade(),
		]),
		sub("apos", "Apaga as mensagens enviadas depois de uma mensagem", [
			{
				name: "mensagem",
				description: "ID ou link da mensagem (ela não é apagada)",
				type: ApplicationCommandOptionType.String,
				required: true,
			},
			optQuantidade(false),
		]),
		sub("entre", "Apaga as mensagens entre duas mensagens (inclusive)", [
			{
				name: "inicio",
				description: "ID ou link da primeira mensagem",
				type: ApplicationCommandOptionType.String,
				required: true,
			},
			{
				name: "fim",
				description: "ID ou link da última mensagem",
				type: ApplicationCommandOptionType.String,
				required: true,
			},
		]),
		sub("reacoes", "Remove as reações das últimas mensagens", [
			optQuantidade(true, LIMITE_REACOES),
		]),
	],

	run: async (client, interaction) => {
		await interaction.deferReply({ flags: MessageFlags.Ephemeral });

		const config = await obterConfig(client, interaction.guild.id);
		if (!config.ativo) {
			return responder(
				interaction,
				textoBot("clear_slash__clear_esta_desativado_ative")
			);
		}
		if (!podeUsar(interaction, config)) {
			return responder(
				interaction,
				textoBot("clear_slash__voce_nao_tem_permissao")
			);
		}

		const canal = interaction.channel;
		if (!canal?.isTextBased() || typeof canal.bulkDelete !== "function") {
			return responder(
				interaction,
				textoBot("clear_slash__nao_para_limpar_mensagens")
			);
		}
		const permsBot = canal.permissionsFor(interaction.guild.members.me);
		if (
			!permsBot?.has([
				PermissionFlagsBits.ViewChannel,
				PermissionFlagsBits.ManageMessages,
				PermissionFlagsBits.ReadMessageHistory,
			])
		) {
			return responder(
				interaction,
				textoBot("clear_slash__preciso_gerenciar_mensagens_ler")
			);
		}

		const o = interaction.options;
		const subcomando = o.getSubcommand();
		const limite = Math.min(config.limite_maximo || 500, LIMITE_ABSOLUTO);
		const quantidadePedida = o.getInteger("quantidade");
		const quantidade = Math.min(quantidadePedida ?? limite, limite);
		const ignorarFixadas = config.ignorar_fixadas !== false;
		let descricaoFiltro = NOMES[subcomando];

		try {
			if (subcomando === "reacoes") {
				const { mensagens } = await coletar(canal, {
					filtro: (m) => m.reactions.cache.size > 0,
					maximo: Math.min(quantidade, LIMITE_REACOES),
					limiteBusca: Math.min(quantidade, LIMITE_REACOES),
					ignorarFixadas: false,
				});
				let limpas = 0;
				for (const m of mensagens) {
					if (await m.reactions.removeAll().then(() => true, () => false))
						limpas++;
				}
				await enviarLog(interaction, config, {
					filtro: `${descricaoFiltro} (últimas ${quantidade})`,
					total: `${limpas} mensage${limpas === 1 ? "m" : "ns"} sem reações`,
				});
				return responder(
					interaction,
					limpas
						? textoBot("clear_slash__reacoes_removidas_mensage", { limpas, valor: limpas === 1 ? "m" : "ns" })
						: textoBot("clear_slash__nenhuma_mensagem_com_reacoes", { quantidade })
				);
			}

			let resultado;
			if (subcomando === "apos") {
				const ref = lerMensagem(o.getString("mensagem", true));
				if (!ref || (ref.canalId && ref.canalId !== canal.id)) {
					return responder(
						interaction,
						textoBot("clear_slash__informe_link_uma_mensagem")
					);
				}
				const limiteId = BigInt(ref.id);
				resultado = await coletar(canal, {
					filtro: () => true,
					maximo: quantidade,
					limiteBusca: LIMITE_BUSCA_INTERVALO,
					ignorarFixadas,
					parar: (m) => BigInt(m.id) <= limiteId,
				});
			} else if (subcomando === "entre") {
				const a = lerMensagem(o.getString("inicio", true));
				const b = lerMensagem(o.getString("fim", true));
				if (
					!a ||
					!b ||
					(a.canalId && a.canalId !== canal.id) ||
					(b.canalId && b.canalId !== canal.id)
				) {
					return responder(
						interaction,
						textoBot("clear_slash__informe_ids_links_mensagens")
					);
				}
				const [min, max] = [BigInt(a.id), BigInt(b.id)].sort((x, y) =>
					x < y ? -1 : x > y ? 1 : 0
				);
				resultado = await coletar(canal, {
					filtro: () => true,
					maximo: limite,
					limiteBusca: LIMITE_BUSCA_INTERVALO,
					ignorarFixadas,
					antesDe: String(max + 1n),
					parar: (m) => BigInt(m.id) < min,
				});
			} else {
				const criarFiltro = FILTROS[subcomando];
				if (!criarFiltro) {
					return responder(
						interaction,
						textoBot("clear_slash__subcomando_desconhecido")
					);
				}
				if (subcomando === "usuario") {
					descricaoFiltro += ` (${o.getUser("usuario", true)})`;
				}
				const texto = o.getString("texto");
				if (texto) descricaoFiltro += ` \`${texto.replace(/`/g, "'")}\``;
				resultado = await coletar(canal, {
					filtro: criarFiltro(o),
					maximo: quantidade,
					limiteBusca: subcomando === "tudo" ? quantidade + 100 : LIMITE_BUSCA,
					ignorarFixadas,
				});
			}

			const { mensagens } = resultado;
			if (mensagens.length === 0) {
				let motivo = "";
				if (resultado.antigas)
					motivo = "\n-# Mensagens com mais de 14 dias não podem ser apagadas em massa.";
				return responder(
					interaction,
					textoBot("clear_slash__nenhuma_mensagem_encontrada_para", { motivo })
				);
			}

			const apagadas = await apagar(canal, mensagens);
			const autores = topAutores(mensagens);
			const avisos = [];
			if (resultado.fixadas)
				avisos.push(
					`${resultado.fixadas} fixada${resultado.fixadas === 1 ? "" : "s"} ignorada${resultado.fixadas === 1 ? "" : "s"}`
				);
			if (resultado.antigas) avisos.push("parou nas mensagens com mais de 14 dias");
			if (quantidadePedida && quantidadePedida > limite)
				avisos.push(`limite do servidor: ${limite}`);

			await enviarLog(interaction, config, {
				filtro: descricaoFiltro,
				total: apagadas,
				autores,
			});

			return interaction.editReply(
				await resposta(
					"limpar_sucesso",
					{
						executor: `<@${interaction.user.id}>`,
						executor_nome: interaction.member?.displayName || interaction.user.username,
						apagadas: String(apagadas),
						filtro: descricaoFiltro,
						avisos: avisos.length ? `· ${avisos.join(" · ")}` : "",
						autores: autores || "-",
					},
					{ guild: interaction.guild }
				)
			);
		} catch (error) {
			console.error("[CLEAR] Erro ao limpar mensagens:", error);
			return responder(
				interaction,
				textoBot("clear_slash__erro_limpar_mensagens", { message: error.message })
			);
		}
	},
};
