const textoBot = require("../utils/textos").registrar("Instagram", {
	instagram__limite_posts: "{autor}, você atingiu o limite de `{limite}` posts por dia. Volte {quando}.",
	instagram__sem_cargo: "> {autor}, você precisa do cargo **{cargo}** para postar aqui.",
	instagram__foto_repetida_sua: "> {autor}, você já postou isso antes. Poste outra foto.",
	instagram__foto_repetida: "> {autor}, essa foto já foi postada por **{dono}**. Não vale repostar o conteúdo dos outros.",
	instagram__arquivo_grande: "> {autor}, esse arquivo passa de **{limite} MB**, o máximo que consigo guardar neste servidor. Mande uma versão menor.",
	instagram__arquivo_invalido: "> {autor}, só dá para postar foto ou vídeo.",
	instagram__erro_baixar: "> {autor}, não consegui baixar o arquivo. Tente de novo em instantes.",
	instagram__erro_publicar: "> {autor}, não consegui publicar seu post. Avise a staff.",
	instagram__erro_aprovacao: "> {autor}, não consegui enviar seu post para aprovação. Avise a staff.",
	instagram__sem_permissao_aprovar: "> {emoji:block} Você não tem permissão para avaliar posts do Instagram.",
	instagram__pendente_invalido: "> Este post não existe mais.",
	instagram__pendente_processando: "> Este post já está sendo processado.",
	instagram__pendente_avaliado: "> Este post já foi {status}.",
	instagram__erro_aprovar: "> Não foi possível publicar o post: {motivo}.",
	instagram__post_nao_encontrado: "> {emoji:erro} Post não encontrado.",
	instagram__curtiu: "> {emoji:certo} Você curtiu este post!",
	instagram__descurtiu: "> {emoji:certo} Você tirou sua curtida.",
	instagram__comentario_adicionado: "> {emoji:certo} Comentário publicado!",
	instagram__sem_curtidas: "> Este post ainda não tem curtidas.",
	instagram__sem_comentarios: "> Este post ainda não tem comentários.",
	instagram__sem_redes: "> Essa pessoa não cadastrou redes sociais.",
	instagram__dados_escondidos: "-# Essa pessoa escondeu os dados: só os links aparecem.",
	instagram__rede_indisponivel: "> {emoji:erro} Não consegui carregar esse perfil agora.",
	instagram__sem_biografia: "> Sem biografia",
	instagram__algo_deu_errado: "> {emoji:erro} Algo deu errado. Tente de novo.",
});

const { log } = require("../terminal");
const crypto = require("node:crypto");
const mongoose = require("mongoose");
const { Events, LabelBuilder, MessageFlags, ModalBuilder, PermissionFlagsBits, TextInputBuilder, TextInputStyle } = require("discord.js");
const { Instagram, InstagramConfig, InstagramPendente } = require("../database/models/instagram");
const { Influencer } = require("../database/models/influencer");
const { DEFS, varsAutor, montar, SEM_FOTO } = require("../utils/instagramMensagens");
const midia = require("../utils/midiaPost");
require("../utils/functions");

const PREFIXO_APROVAR = "insta_aprovar_";
const PREFIXO_RECUSAR = "insta_recusar_";
const PREFIXO_MOTIVO = "insta_motivo_";
const INTERVALO_AVISO_CARGO_MS = 60_000;
const CURTIDAS_POR_PAGINA = 10;
const COMENTARIOS_POR_PAGINA = 5;
const POSTS_NO_PERFIL = 8;

const caixa = (texto) => ({ components: [{ type: 17, components: [{ type: 10, content: texto }] }], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
const efemera = (payload) => ({ ...payload, flags: payload.flags | MessageFlags.Ephemeral });
const lerConfig = (guildID) => InstagramConfig.findOne({ guildID });
const relativo = (d) => `<t:${Math.floor(new Date(d).getTime() / 1000)}:R>`;
const numero = (n) => (n == null ? "0" : Number(n).toLocaleString("pt-BR"));
const inicioDoDia = () => new Date(new Date().setHours(0, 0, 0, 0));
const idAleatorio = () => crypto.randomBytes(16).toString("base64").replace(/[^A-Za-z0-9]/g, "").slice(0, 10).padEnd(10, "0");
const mensagem = (guild, config, chave, vars, runtime, opcoes) => montar(guild, config?.mensagens?.[chave], DEFS[chave], vars, runtime, opcoes);

async function avisar(canal, texto, segundos = 10) {
	const aviso = await canal.send({ ...caixa(texto), allowedMentions: { parse: ["users"] } }).catch(() => null);
	if (aviso) setTimeout(() => aviso.delete().catch(() => {}), segundos * 1000).unref?.();
}

const avisadosSemCargo = new Set();
async function avisarSemCargo(message, config) {
	const id = message.author.id;
	if (config.avisarSemCargo === false || avisadosSemCargo.has(id)) return;
	const cargo = message.guild.roles.cache.get(config.cargoNecessario);
	if (!cargo) return;
	avisadosSemCargo.add(id);
	setTimeout(() => avisadosSemCargo.delete(id), INTERVALO_AVISO_CARGO_MS).unref?.();
	return avisar(message.channel, textoBot("instagram__sem_cargo", { autor: `${message.author}`, cargo: cargo.name }));
}

function origemDaMidia(message) {
	const anexo = message.attachments.first();
	if (anexo) return anexo.url;
	const embed = message.embeds.find((e) => e.image || e.video);
	if (embed) return embed.image?.proxyURL || embed.image?.url || embed.video?.proxyURL || embed.video?.url;
	return message.stickers.first()?.url || null;
}

async function donoDaFoto(guildID, mediaHash) {
	const doc = await Instagram.findOne({ guildID, "posts.mediaHash": mediaHash });
	if (doc) return doc.userID;
	const pendente = await InstagramPendente.findOne({ guildID, mediaHash, status: { $in: ["pendente", "processando"] } }).lean();
	return pendente?.userID || null;
}

async function postsDeHoje(guildID, userID, config) {
	const hoje = inicioDoDia();
	const doc = await Instagram.findOne({ guildID, userID });
	let total = 0;
	if (doc) {
		if (new Date(doc.ultimaResetData) < hoje) {
			doc.postsHoje = 0;
			doc.ultimaResetData = hoje;
			await doc.save();
		}
		total = doc.postsHoje || 0;
	}
	if (config.aprovarAntes && config.canalAprovacao) {
		total += await InstagramPendente.countDocuments({ guildID, userID, status: { $in: ["pendente", "processando"] }, createdAt: { $gte: hoje } });
	}
	return total;
}

async function receberMensagem(client, message) {
	if (message.author.bot || !message.guild) return;
	const config = await lerConfig(message.guild.id);
	if (!config?.ativo || !config.canalInstagram || message.channel.id !== config.canalInstagram) return;
	const apagar = () => message.delete().catch(() => {});
	const autor = message.author;
	const membro = message.member || (await message.guild.members.fetch(autor.id).catch(() => null));
	if (config.cargoNecessario && !membro?.roles.cache.has(config.cargoNecessario)) {
		await apagar();
		return avisarSemCargo(message, config);
	}

	const limite = config.limitePostsDia || 5;
	if ((await postsDeHoje(message.guild.id, autor.id, config)) >= limite) {
		await apagar();
		const amanha = Math.floor(new Date().setHours(24, 0, 0, 0) / 1000);
		return avisar(message.channel, textoBot("instagram__limite_posts", { autor: `${autor}`, limite, quando: `<t:${amanha}:R>` }));
	}

	const url = origemDaMidia(message);
	if (!url) return apagar();
	let arquivo;
	try {
		arquivo = await midia.baixar(url, midia.limiteDe(message.guild));
	} catch (e) {
		const motivo = { grande: "instagram__arquivo_grande", tipo: "instagram__arquivo_invalido" }[e.codigo] || "instagram__erro_baixar";
		if (motivo === "instagram__erro_baixar") console.error("[Instagram] Erro ao baixar a mídia:", e.message);
		await apagar();
		return avisar(message.channel, textoBot(motivo, { autor: `${autor}`, limite: e.limite }));
	}

	const mediaHash = crypto.createHash("sha256").update(arquivo.buffer).digest("hex");
	const dono = await donoDaFoto(message.guild.id, mediaHash);
	if (dono) {
		await apagar();
		const m = dono === autor.id ? null : await message.guild.members.fetch(dono).catch(() => null);
		return avisar(message.channel, dono === autor.id ? textoBot("instagram__foto_repetida_sua", { autor: `${autor}` }) : textoBot("instagram__foto_repetida", { autor: `${autor}`, dono: m?.displayName || "outra pessoa" }));
	}

	const post = { userID: autor.id, mediaHash, mediaType: arquivo.tipo, caption: String(message.content || "").slice(0, 2000) };
	const precisaAprovar = config.aprovarAntes && config.canalAprovacao;
	try {
		if (precisaAprovar) await enviarParaAprovacao(message.guild, config, autor, membro, post, arquivo);
		else await publicarPost(client, message.channel, config, autor, membro, post, arquivo);
	} catch (e) {
		console.error("[Instagram] Erro ao processar o post:", e);
		return avisar(message.channel, textoBot(precisaAprovar ? "instagram__erro_aprovacao" : "instagram__erro_publicar", { autor: `${autor}` }));
	}
	await apagar();
}

async function webhookDoCanal(client, canal) {
	const todos = await canal.fetchWebhooks();
	return todos.find((w) => w.owner?.id === client.user.id && w.token) || canal.createWebhook({ name: "Instagram" });
}

const nomeDeWebhook = (nome) => (/discord|clyde/i.test(nome) ? "Instagram" : nome.slice(0, 80));

function payloadPost(guild, config, post, alvo, perfil, imagem, opcoes) {
	const id = post.postID;
	const temRede = perfil?.instagramUsername || perfil?.tiktokUsername;
	return mensagem(
		guild,
		config,
		"post",
		{ ...varsAutor(post.createdBy, alvo), imagem, legenda: post.caption || "", quando: relativo(post.createdAt), curtidas: String(post.curtidas || 0), comentarios: String(post.totalComentarios || 0) },
		{
			acoes: {
				curtir: { customId: `like_instagram_${id}` },
				comentar: { customId: `comment_instagram_${id}` },
				opcoes: { customId: `view_comments_instagram_${id}` },
				...(temRede ? { sociais: { customId: `show_socials_${id}_${post.createdBy}` } } : {}),
			},
		},
		opcoes
	);
}

async function publicarPost(client, canal, config, autor, membro, dados, arquivo) {
	const guild = canal.guild;
	const webhook = await webhookDoCanal(client, canal);
	const perfil = await Instagram.findOne({ guildID: guild.id, userID: autor.id });
	const postID = idAleatorio();
	const nome = `instagram_${postID}.${arquivo.ext}`;
	const post = {
		postID,
		mediaHash: dados.mediaHash,
		mediaFilename: nome,
		mediaType: dados.mediaType || "image",
		caption: dados.caption || "",
		curtidas: 0,
		usuariosCurtiram: [],
		totalComentarios: 0,
		comentarios: [],
		createdBy: autor.id,
		createdAt: new Date(),
	};
	const enviada = await webhook.send({
		...(await payloadPost(guild, config, post, membro || autor, perfil, `attachment://${nome}`)),
		files: [{ attachment: arquivo.buffer, name: nome }],
		username: nomeDeWebhook(autor.username),
		avatarURL: (membro || autor).displayAvatarURL({ extension: "png", size: 256 }),
	});
	post.postMsgID = enviada.id;
	post.mediaUrl = midia.midiaDaMensagem(enviada)?.url || `attachment://${nome}`;

	const hoje = inicioDoDia();
	if (!perfil) {
		await Instagram.create({ guildID: guild.id, userID: autor.id, posts: [post], isActive: true, totalPosts: 1, postsHoje: 1, ultimaResetData: hoje });
	} else {
		if (new Date(perfil.ultimaResetData) < hoje) {
			perfil.postsHoje = 0;
			perfil.ultimaResetData = hoje;
		}
		perfil.posts.push(post);
		perfil.totalPosts = perfil.posts.length;
		perfil.postsHoje += 1;
		await perfil.save();
	}
	log.info("instagram", `${autor.username} publicou um post`);
	return { enviada, postID };
}

const webhooksUsados = new Map();
async function webhookDaMensagem(client, message) {
	if (!message.webhookId) return null;
	if (!webhooksUsados.has(message.webhookId)) webhooksUsados.set(message.webhookId, await client.fetchWebhook(message.webhookId));
	return webhooksUsados.get(message.webhookId);
}

async function atualizarMensagemPostInstagram(client, message, post, perfil) {
	try {
		const webhook = await webhookDaMensagem(client, message);
		if (!webhook) return console.warn(`[Instagram] Post ${post.postID} sem webhook para atualizar.`);
		const guild = message.guild;
		const config = await lerConfig(guild.id);
		const alvo = await guild.members.fetch(post.createdBy).catch(() => client.users.fetch(post.createdBy).catch(() => null));
		await midia.editarComMidia({
			client,
			mensagem: message,
			nome: `instagram_${post.postID}`,
			reserva: post.mediaUrl,
			montar: (url) => ({ url }),
			enviar: async ({ url, ...anexos }) => webhook.editMessage(message.id, { ...(await payloadPost(guild, config, post, alvo, perfil, url)), ...anexos }),
		});
	} catch (error) {
		webhooksUsados.delete(message.webhookId);
		console.error("[Instagram] Erro ao atualizar o post:", error);
	}
}

const varsPendente = (p, alvo, imagem) => ({ ...varsAutor(p.userID, alvo), imagem, legenda: p.caption || "", quando: relativo(p.createdAt || Date.now()) });

async function enviarParaAprovacao(guild, config, autor, membro, dados, arquivo) {
	const canal = await guild.channels.fetch(config.canalAprovacao).catch(() => null);
	if (!canal?.isTextBased()) throw new Error("o canal de aprovação não existe mais");
	const pendente = new InstagramPendente({ guildID: guild.id, ...dados, canalAprovacaoID: canal.id, status: "pendente" });
	const nome = `instagram_${pendente._id}.${arquivo.ext}`;
	pendente.mediaFilename = nome;
	pendente.mediaUrl = `attachment://${nome}`;
	await pendente.save();
	try {
		const payload = await mensagem(guild, config, "aprovacao", varsPendente(pendente, membro || autor, `attachment://${nome}`), {
			acoes: { aprovar: { customId: `${PREFIXO_APROVAR}${pendente._id}` }, recusar: { customId: `${PREFIXO_RECUSAR}${pendente._id}` } },
		});
		const enviada = await canal.send({ ...payload, files: [{ attachment: arquivo.buffer, name: nome }] });
		pendente.aprovacaoMsgID = enviada.id;
		pendente.mediaUrl = midia.midiaDaMensagem(enviada)?.url || pendente.mediaUrl;
		await pendente.save();
	} catch (e) {
		await InstagramPendente.deleteOne({ _id: pendente._id }).catch(() => {});
		throw e;
	}
}

function podeAprovarPost(member, config) {
	if (!member) return false;
	const cargos = config?.cargosAprovadores || [];
	if (!cargos.length) return member.permissions.has(PermissionFlagsBits.Administrator);
	return cargos.some((id) => member.roles.cache.has(id));
}

function modalRecusa(id) {
	return new ModalBuilder()
		.setCustomId(`${PREFIXO_MOTIVO}${id}`)
		.setTitle("Recusar post")
		.addLabelComponents(
			new LabelBuilder()
				.setLabel("Motivo (opcional)")
				.setDescription("Quem postou recebe este motivo na DM.")
				.setTextInputComponent(new TextInputBuilder().setCustomId("motivo").setStyle(TextInputStyle.Paragraph).setMaxLength(300).setRequired(false))
		);
}

async function avaliarPost(client, interaction) {
	const prefixo = [PREFIXO_APROVAR, PREFIXO_RECUSAR, PREFIXO_MOTIVO].find((p) => interaction.customId.startsWith(p));
	const aprovar = prefixo === PREFIXO_APROVAR;
	const id = interaction.customId.slice(prefixo.length);
	const responder = (texto) => responderSoPara(interaction, caixa(texto));
	if (!interaction.guild || !mongoose.isValidObjectId(id)) return responder(textoBot("instagram__pendente_invalido"));
	const config = await lerConfig(interaction.guild.id);
	if (!podeAprovarPost(interaction.member, config)) return responder(textoBot("instagram__sem_permissao_aprovar"));
	const avisarAutor = config?.avisarRecusa !== false;
	if (prefixo === PREFIXO_RECUSAR && avisarAutor) return interaction.showModal(modalRecusa(id));
	const motivo = (prefixo === PREFIXO_MOTIVO && interaction.fields.getTextInputValue("motivo").trim()) || "Não informado";

	const pendente = await InstagramPendente.findOneAndUpdate(
		{ _id: id, guildID: interaction.guild.id, $or: [{ status: "pendente" }, { status: "processando", updatedAt: { $lt: new Date(Date.now() - 120_000) } }] },
		{ $set: { status: "processando", decididoPor: interaction.user.id } },
		{ new: true }
	);
	if (!pendente) {
		const atual = await InstagramPendente.findById(id).lean();
		if (!atual) return responder(textoBot("instagram__pendente_invalido"));
		return responder(atual.status === "processando" ? textoBot("instagram__pendente_processando") : textoBot("instagram__pendente_avaliado", { status: atual.status }));
	}
	await interaction.deferUpdate().catch(() => {});

	const alvo = await interaction.guild.members.fetch(pendente.userID).catch(() => client.users.fetch(pendente.userID).catch(() => null));
	const finalizar = (chave, extra = {}) =>
		midia
			.editarComMidia({
				client,
				mensagem: interaction.message,
				nome: `instagram_${pendente._id}`,
				reserva: pendente.mediaUrl,
				montar: (url) => ({ url }),
				enviar: async ({ url, ...anexos }) =>
					interaction.editReply({ ...(await mensagem(interaction.guild, config, chave, { ...varsPendente(pendente, alvo, url), avaliador: `<@${interaction.user.id}>`, avaliado_em: relativo(Date.now()), ...extra })), ...anexos }),
			})
			.catch((e) => console.error("[Instagram] Erro ao atualizar a aprovação:", e.message));

	if (!aprovar) {
		pendente.status = "recusado";
		await pendente.save();
		await finalizar("recusado", { motivo });
		if (avisarAutor && alvo) await alvo.send(await mensagem(interaction.guild, config, "dm_recusado", { ...varsPendente(pendente, alvo, ""), motivo })).catch(() => {});
		return;
	}
	try {
		if (!config?.ativo || !config.canalInstagram) throw new Error("o sistema está desligado ou sem canal");
		const canal = await interaction.guild.channels.fetch(config.canalInstagram).catch(() => null);
		if (!canal) throw new Error("o canal do Instagram não existe mais");
		const autor = await client.users.fetch(pendente.userID).catch(() => null);
		if (!autor) throw new Error("não encontrei quem postou");
		const url = midia.midiaDaMensagem(interaction.message)?.url || (await midia.renovarLink(client, pendente.mediaUrl));
		const arquivo = await midia.baixar(url, midia.limiteDe(interaction.guild));
		const { enviada, postID } = await publicarPost(client, canal, config, autor, alvo?.user ? alvo : null, pendente, arquivo);
		pendente.status = "aprovado";
		pendente.postID = postID;
		await pendente.save();
		await finalizar("aprovado", { link: `https://discord.com/channels/${interaction.guild.id}/${canal.id}/${enviada.id}` });
	} catch (error) {
		console.error("[Instagram] Erro ao aprovar o post:", error);
		await InstagramPendente.updateOne({ _id: pendente._id, status: "processando" }, { $set: { status: "pendente", decididoPor: null } }).catch(() => {});
		await responder(textoBot("instagram__erro_aprovar", { motivo: error.message }));
	}
}

function responderSoPara(interaction, payload) {
	if (interaction.deferred || interaction.replied) return interaction.followUp(efemera(payload)).catch(() => {});
	return interaction.reply(efemera(payload)).catch(() => {});
}

async function preparar(interaction, nova) {
	if (nova) await interaction.deferReply({ flags: MessageFlags.Ephemeral });
	else await interaction.deferUpdate();
}

async function acharPost(guildID, postID) {
	const doc = await Instagram.findOne({ guildID, "posts.postID": postID });
	const post = doc?.posts.find((p) => p.postID === postID);
	return post ? { doc, post } : null;
}

const membroDe = (guild, id) => guild.members.fetch(id).catch(() => null);

function acoesPagina(prefixo, postID, pagina, paginas) {
	return {
		...(paginas > 1
			? {
					anterior: { customId: `${prefixo}_prev_${postID}_${pagina}`, disabled: pagina === 0 },
					pagina: { customId: `${prefixo}_page_info_${postID}`, disabled: true },
					proxima: { customId: `${prefixo}_next_${postID}_${pagina}`, disabled: pagina >= paginas - 1 },
				}
			: {}),
		voltar: { customId: `back_to_menu_${postID}` },
	};
}

async function telaOpcoes(guild, config, post) {
	const curtidas = post.usuariosCurtiram.length;
	const comentarios = post.comentarios.length;
	return mensagem(
		guild,
		config,
		"opcoes",
		{ ...varsAutor(post.createdBy, await membroDe(guild, post.createdBy)), curtidas: String(curtidas), comentarios: String(comentarios) },
		{ acoes: { ver_curtidas: { customId: `show_likes_${post.postID}`, disabled: !curtidas }, ver_comentarios: { customId: `show_comments_${post.postID}`, disabled: !comentarios } } }
	);
}

async function telaCurtidas(guild, config, post, pagina = 0) {
	const ids = post.usuariosCurtiram;
	if (!ids.length) return caixa(textoBot("instagram__sem_curtidas"));
	const paginas = Math.ceil(ids.length / CURTIDAS_POR_PAGINA);
	const p = Math.max(0, Math.min(pagina, paginas - 1));
	const lista = ids.slice(p * CURTIDAS_POR_PAGINA, (p + 1) * CURTIDAS_POR_PAGINA).map((id) => `<@${id}>`);
	return mensagem(
		guild,
		config,
		"curtidas",
		{ ...varsAutor(post.createdBy, await membroDe(guild, post.createdBy)), total: String(ids.length), lista: lista.join("\n"), pagina: String(p + 1), paginas: String(paginas) },
		{ acoes: acoesPagina("likes", post.postID, p, paginas) }
	);
}

async function telaComentarios(guild, config, post, pagina = 0) {
	const todos = post.comentarios;
	if (!todos.length) return caixa(textoBot("instagram__sem_comentarios"));
	const paginas = Math.ceil(todos.length / COMENTARIOS_POR_PAGINA);
	const p = Math.max(0, Math.min(pagina, paginas - 1));
	const itens = todos.slice(p * COMENTARIOS_POR_PAGINA, (p + 1) * COMENTARIOS_POR_PAGINA).map((c) => ({
		customId: `like_comment_${post.postID}_${c.commentID}_${p}`,
		vars: { comentario: c.content, comentario_autor: `<@${c.userID}>`, comentario_curtidas: String(c.curtidas || 0), comentario_quando: relativo(c.createdAt) },
	}));
	return mensagem(
		guild,
		config,
		"comentarios",
		{ ...varsAutor(post.createdBy, await membroDe(guild, post.createdBy)), total: String(todos.length), pagina: String(p + 1), paginas: String(paginas) },
		{ acoes: acoesPagina("comments", post.postID, p, paginas), listas: { curtir_comentario: itens } }
	);
}

async function redesDe(guildID, userID) {
	const [perfil, influencer] = await Promise.all([Instagram.findOne({ guildID, userID }).lean(), Influencer.findOne({ guildID, userID }).lean()]);
	return {
		instagram: influencer?.instagram?.username || perfil?.instagramUsername || "",
		tiktok: influencer?.tiktok?.username || perfil?.tiktokUsername || "",
		visivel: perfil?.dataVisibility !== false,
	};
}
const linkInstagram = (u) => (u ? `https://www.instagram.com/${encodeURIComponent(u)}` : "");
const linkTiktok = (u) => (u ? `https://www.tiktok.com/@${encodeURIComponent(u)}` : "");

async function telaSociais(guild, config, userID) {
	const r = await redesDe(guild.id, userID);
	if (!r.instagram && !r.tiktok) return caixa(textoBot("instagram__sem_redes"));
	const acoes = {};
	if (r.visivel && r.instagram) acoes.instagram = { customId: `show_instagram_profile_${userID}` };
	if (r.visivel && r.tiktok) acoes.tiktok = { customId: `show_tiktok_profile_${userID}` };
	return mensagem(
		guild,
		config,
		"sociais",
		{
			...varsAutor(userID, await membroDe(guild, userID)),
			instagram: r.instagram,
			tiktok: r.tiktok,
			instagram_url: r.visivel ? "" : linkInstagram(r.instagram),
			tiktok_url: r.visivel ? "" : linkTiktok(r.tiktok),
			aviso: r.visivel ? "" : textoBot("instagram__dados_escondidos"),
		},
		{ acoes }
	);
}

const bioFormatada = (bio) => (bio ? bio.slice(0, 1000).split("\n").map((l) => `> ${l}`).join("\n") : textoBot("instagram__sem_biografia"));

async function telaPerfil(guild, config, rede, userID) {
	const r = await redesDe(guild.id, userID);
	const usuario = r[rede];
	if (!usuario) return caixa(textoBot("instagram__sem_redes"));
	const resposta = await checkSocial(rede === "instagram" ? "insta" : "tiktok", usuario);
	const dados = resposta.success && resposta.data?.sucesso ? resposta.data : null;
	if (!dados) return caixa(textoBot("instagram__rede_indisponivel"));
	const { perfil = {}, estatisticas: e = {} } = dados;
	const membro = await membroDe(guild, userID);
	const comuns = { pessoa: membro?.displayName || "Usuário", perfil: perfil.nome_usuario || usuario, verificado: perfil.verificado ? emoji("verificado") : "", bio: bioFormatada(perfil.biografia), seguidores: numero(e.seguidores), seguindo: numero(e.seguindo) };
	const acoes = { voltar: { customId: `back_to_socials_menu_${userID}` } };
	if (rede === "tiktok") {
		return mensagem(guild, config, "perfil_tiktok", { ...comuns, perfil_nome: perfil.nome_exibicao || "", foto: perfil.avatar || SEM_FOTO, posts: numero(e.videos), curtidas: String(e.curtidas_formatado ?? "0"), link: r.visivel ? linkTiktok(usuario) : "" }, { acoes });
	}
	const posts = (dados.posts_recentes || []).slice(0, POSTS_NO_PERFIL).map((p) => (p.tipo === "video" ? p.video_url || p.display_url : p.display_url || p.thumbnail_url));
	const fotos = Object.fromEntries(Array.from({ length: POSTS_NO_PERFIL }, (_, i) => [`foto${i + 1}`, posts[i] || ""]));
	return mensagem(guild, config, "perfil_instagram", { ...comuns, ...fotos, perfil_nome: perfil.nome_completo || "", foto: perfil.foto_perfil_hd || SEM_FOTO, posts: numero(e.posts), engajamento: String(e.taxa_engajamento ?? "0%"), link: r.visivel ? linkInstagram(usuario) : "" }, { acoes });
}

function modalComentario(postID) {
	return new ModalBuilder()
		.setCustomId(`modal_comment_instagram_${postID}`)
		.setTitle("Comentar no post")
		.addLabelComponents(
			new LabelBuilder()
				.setLabel("Seu comentário")
				.setTextInputComponent(new TextInputBuilder().setCustomId("comment_text").setStyle(TextInputStyle.Paragraph).setPlaceholder("Escreva algo legal…").setRequired(true).setMinLength(1).setMaxLength(120))
		);
}

function alternarCurtida(alvo, userID) {
	const curtia = alvo.usuariosCurtiram.includes(userID);
	alvo.usuariosCurtiram = curtia ? alvo.usuariosCurtiram.filter((id) => id !== userID) : [...alvo.usuariosCurtiram, userID];
	alvo.curtidas = alvo.usuariosCurtiram.length;
	return !curtia;
}

async function curtirPost(client, interaction, postID) {
	const achado = await acharPost(interaction.guild.id, postID);
	if (!achado) return responderSoPara(interaction, caixa(textoBot("instagram__post_nao_encontrado")));
	const curtiu = alternarCurtida(achado.post, interaction.user.id);
	await achado.doc.save();
	await responderSoPara(interaction, caixa(textoBot(curtiu ? "instagram__curtiu" : "instagram__descurtiu")));
	return atualizarMensagemPostInstagram(client, interaction.message, achado.post, achado.doc);
}

async function comentarPost(client, interaction, postID) {
	await interaction.deferReply({ flags: MessageFlags.Ephemeral });
	const achado = await acharPost(interaction.guild.id, postID);
	if (!achado) return interaction.editReply(caixa(textoBot("instagram__post_nao_encontrado")));
	const { doc, post } = achado;
	post.comentarios.push({ commentID: idAleatorio(), userID: interaction.user.id, content: interaction.fields.getTextInputValue("comment_text"), curtidas: 0, usuariosCurtiram: [], createdAt: new Date() });
	post.totalComentarios = post.comentarios.length;
	await doc.save();
	await interaction.editReply(caixa(textoBot("instagram__comentario_adicionado")));
	const original = interaction.message || (await interaction.channel.messages.fetch(post.postMsgID).catch(() => null));
	if (original) await atualizarMensagemPostInstagram(client, original, post, doc);
}

const noPost = (tela) => async (guild, config, [postID, pagina]) => {
	const achado = await acharPost(guild.id, postID);
	return achado ? tela(guild, config, achado.post, Number(pagina) || 0) : caixa(textoBot("instagram__post_nao_encontrado"));
};
const TELAS = [
	{ prefixo: "view_comments_instagram_", nova: true, abrir: noPost(telaOpcoes) },
	{ prefixo: "back_to_menu_", abrir: noPost(telaOpcoes) },
	{ prefixo: "show_likes_", abrir: noPost(telaCurtidas) },
	{ prefixo: "likes_prev_", abrir: noPost((g, c, p, n) => telaCurtidas(g, c, p, n - 1)) },
	{ prefixo: "likes_next_", abrir: noPost((g, c, p, n) => telaCurtidas(g, c, p, n + 1)) },
	{ prefixo: "show_comments_", abrir: noPost(telaComentarios) },
	{ prefixo: "comments_prev_", abrir: noPost((g, c, p, n) => telaComentarios(g, c, p, n - 1)) },
	{ prefixo: "comments_next_", abrir: noPost((g, c, p, n) => telaComentarios(g, c, p, n + 1)) },
	{ prefixo: "show_socials_", nova: true, abrir: (g, c, [, userID]) => telaSociais(g, c, userID) },
	{ prefixo: "back_to_socials_menu_", abrir: (g, c, [userID]) => telaSociais(g, c, userID) },
	{ prefixo: "show_instagram_profile_", abrir: (g, c, [userID]) => telaPerfil(g, c, "instagram", userID) },
	{ prefixo: "show_tiktok_profile_", abrir: (g, c, [userID]) => telaPerfil(g, c, "tiktok", userID) },
];

async function curtirComentario(interaction, [postID, commentID, pagina]) {
	await interaction.deferUpdate();
	const achado = await acharPost(interaction.guild.id, postID);
	const comentario = achado?.post.comentarios.find((c) => c.commentID === commentID);
	if (!comentario) return interaction.editReply(caixa(textoBot("instagram__post_nao_encontrado")));
	alternarCurtida(comentario, interaction.user.id);
	await achado.doc.save();
	return interaction.editReply(await telaComentarios(interaction.guild, await lerConfig(interaction.guild.id), achado.post, Number(pagina) || 0));
}

async function handleInstagramButton(client, interaction) {
	const { customId } = interaction;
	if (interaction.replied || interaction.deferred || !interaction.guild) return;
	const resto = (prefixo) => customId.slice(prefixo.length).split("_");
	try {
		if (interaction.isModalSubmit()) {
			if (customId.startsWith("modal_comment_instagram_")) return await comentarPost(client, interaction, resto("modal_comment_instagram_")[0]);
			if (customId.startsWith(PREFIXO_MOTIVO)) return await avaliarPost(client, interaction);
			return;
		}
		if (customId.startsWith(PREFIXO_APROVAR) || customId.startsWith(PREFIXO_RECUSAR)) return await avaliarPost(client, interaction);
		if (customId.startsWith("like_instagram_")) return await curtirPost(client, interaction, resto("like_instagram_")[0]);
		if (customId.startsWith("comment_instagram_")) return await interaction.showModal(modalComentario(resto("comment_instagram_")[0]));
		if (customId.startsWith("like_comment_")) return await curtirComentario(interaction, resto("like_comment_"));
		const tela = TELAS.find((t) => customId.startsWith(t.prefixo));
		if (!tela) return;
		await preparar(interaction, tela.nova);
		await interaction.editReply(await tela.abrir(interaction.guild, await lerConfig(interaction.guild.id), resto(tela.prefixo)));
	} catch (error) {
		if (error.code === 10062 || error.code === 40060) return;
		console.error("[Instagram] Erro ao processar o botão:", error);
		await responderSoPara(interaction, caixa(textoBot("instagram__algo_deu_errado")));
	}
}

async function mensagemApagada(message) {
	if (!message.guild) return;
	const config = await lerConfig(message.guild.id);
	if (!config) return;
	if (config.canalAprovacao && message.channel.id === config.canalAprovacao) {
		await InstagramPendente.updateOne({ aprovacaoMsgID: message.id, status: "pendente" }, { $set: { status: "removido" } });
		return;
	}
	if (!config.canalInstagram || message.channel.id !== config.canalInstagram) return;
	const doc = await Instagram.findOne({ guildID: message.guild.id, "posts.postMsgID": message.id });
	if (!doc) return;
	doc.posts = doc.posts.filter((p) => p.postMsgID !== message.id);
	await doc.save();
}

const desativar = (guildID, userID) => Instagram.updateMany({ guildID, userID }, { $set: { isActive: false } });
const seguro = (nome, fn) => (...args) => Promise.resolve(fn(...args)).catch((e) => console.error(`[Instagram] Erro em ${nome}:`, e));

module.exports = {
	name: "clientReady",
	once: true,
	execute(client) {
		client.on(Events.MessageCreate, seguro("receber post", (m) => receberMensagem(client, m)));
		client.on(Events.MessageDelete, seguro("mensagem apagada", mensagemApagada));
		client.on(Events.GuildBanAdd, seguro("banimento", (ban) => desativar(ban.guild.id, ban.user.id)));
		client.on(Events.GuildMemberRemove, seguro("saída de membro", (m) => desativar(m.guild.id, m.id)));
		console.log("[Instagram] Sistema de Instagram carregado!");
	},
	handleInstagramButton,
	atualizarMensagemPostInstagram,
};
