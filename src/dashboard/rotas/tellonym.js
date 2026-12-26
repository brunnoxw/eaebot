const router = require("express").Router();
const { tellonymconfig, tells } = require("../../database/models/tellonym");
const { DEFS, publicarPainel, apagarTell, apagarComentario, avaliarTell } = require("../../eventos/eventosTellonym");
const { infoDosIds, limparIds, buscarUsuarios } = require("../../utils/buscarUsuarios");
const { cardTellonym, carregarImagem } = require("../../utils/cardsCanvas");
const V2 = require("../../utils/mensagensV2");
const { limparVisualTell, visualTellDoBanco } = require("../../utils/visualCard");
const { forceAuth } = require("../rbac");
const { client, tratar, erro400, canaisDe, cargosDe, texto, idOuVazio, inteiro, infoPrevia } = require("../utilRotas");

const obter = async (guildID) => (await tellonymconfig.findOne({ guildID })) || tellonymconfig.create({ guildID });
const ehId = (v) => /^[a-f0-9]{24}$/.test(String(v));

function mensagem(chave, v) {
	if (v == null) return null;
	try {
		return V2.sanitizar(v, DEFS[chave]);
	} catch (e) {
		throw erro400(`${DEFS[chave].nome}: ${e.message}`);
	}
}
const EXTRAS = Object.keys(DEFS).filter((k) => !["painel", "tell", "aprovacao"].includes(k));

async function resposta(guild, doc) {
	const c = doc.toObject ? doc.toObject() : doc;
	const [publicados, pendentes] = await Promise.all([
		tells.find({ guildID: guild.id, removido: { $ne: true }, status: { $nin: ["pendente", "negado"] } }).sort({ numero: -1 }).limit(100).lean(),
		tells.find({ guildID: guild.id, removido: { $ne: true }, status: "pendente" }).sort({ numero: 1 }).limit(50).lean(),
	]);
	const lista = [...publicados, ...pendentes];
	const ids = [
		...new Set([
			...lista.flatMap((t) => [t.autorID, ...(t.marcados || []), t.alvoID, ...(t.comentarios || []).map((k) => k.userID)].filter(Boolean)),
			...(c.bloqueados || []),
		]),
	];
	const pessoas = new Map((await infoDosIds(client, guild, ids)).map((p) => [p.id, p]));
	const pessoa = (id) => pessoas.get(id) || { id, nome: id, avatar: null, bot: false, noServidor: false };
	const verAutor = c.mostrar_autor_dashboard !== false;
	const oculto = { id: "", nome: "Autor oculto", avatar: null, bot: false, noServidor: true };
	const [total, comentarios, denunciados, curtidas, esperando] = await Promise.all([
		tells.countDocuments({ guildID: guild.id }),
		tells.aggregate([{ $match: { guildID: guild.id } }, { $project: { n: { $size: { $ifNull: ["$comentarios", []] } } } }, { $group: { _id: null, n: { $sum: "$n" } } }]),
		tells.countDocuments({ guildID: guild.id, "denuncias.0": { $exists: true }, removido: { $ne: true } }),
		tells.aggregate([{ $match: { guildID: guild.id } }, { $project: { n: { $size: { $ifNull: ["$curtidas", []] } } } }, { $group: { _id: null, n: { $sum: "$n" } } }]),
		tells.countDocuments({ guildID: guild.id, status: "pendente", removido: { $ne: true } }),
	]);
	const paraApi = (t) => ({
		id: String(t._id),
		numero: t.numero,
		autor: t.anonimo && (!verAutor || (t.status === "pendente" && !c.aprovacao?.mostrar_autor)) ? oculto : pessoa(t.autorID),
		marcados: [...(t.marcados || []), ...(t.alvoID ? [t.alvoID] : [])].map(pessoa),
		anonimo: t.anonimo,
		texto: t.texto,
		curtidas: (t.curtidas || []).length,
		comentarios: (t.comentarios || []).map((k) => ({ id: String(k._id), usuario: k.anonimo && !verAutor ? oculto : pessoa(k.userID), texto: k.texto, anonimo: !!k.anonimo, em: k.em })),
		denuncias: (t.denuncias || []).length,
		data: t.createdAt,
		link: t.messageId ? `https://discord.com/channels/${guild.id}/${t.channelId}/${t.messageId}` : null,
	});
	return {
		sucesso: true,
		config: {
			ativo: !!c.ativo,
			canal: c.canal || "",
			canal_logs: c.canal_logs || "",
			permitir_anonimo: c.permitir_anonimo !== false,
			permitir_identificado: c.permitir_identificado !== false,
			permitir_comentarios: c.permitir_comentarios !== false,
			comentarios_anonimos: !!c.comentarios_anonimos,
			permitir_curtidas: c.permitir_curtidas !== false,
			aprovacao: {
				ativo: !!c.aprovacao?.ativo,
				canal: c.aprovacao?.canal || "",
				cargos: c.aprovacao?.cargos || [],
				mostrar_autor: !!c.aprovacao?.mostrar_autor,
				avisar_autor: c.aprovacao?.avisar_autor !== false,
				mensagem: c.aprovacao?.mensagem ?? null,
			},
			logs: { ativo: c.logs?.ativo !== false, mostrar_autor: c.logs?.mostrar_autor !== false },
			mostrar_autor_dashboard: verAutor,
			max_marcados: c.max_marcados ?? 1,
			avisar_alvo_dm: c.avisar_alvo_dm !== false,
			avisar_autor_comentario: c.avisar_autor_comentario !== false,
			cooldown_seg: c.cooldown_seg ?? 120,
			tamanho_max: c.tamanho_max ?? 400,
			visual: visualTellDoBanco(c),
			bloqueados: c.bloqueados || [],
			palavras_bloqueadas: c.palavras_bloqueadas || [],
			painel: { canal: c.painel?.canal || "", mensagem: c.painel?.mensagem ?? null },
			mensagem_tell: c.mensagem_tell ?? null,
			mensagens: Object.fromEntries(EXTRAS.map((k) => [k, c.mensagens?.[k] ?? null])),
		},
		painel_publicado: !!c.painel?.message_id,
		estatisticas: { total, comentarios: comentarios[0]?.n || 0, curtidas: curtidas[0]?.n || 0, denunciados, pendentes: esperando },
		tells: publicados.map(paraApi),
		pendentes: pendentes.map(paraApi),
		cargos: cargosDe(guild),
		bloqueados: (c.bloqueados || []).map(pessoa),
		mensagens: Object.fromEntries(Object.entries(DEFS).map(([k, d]) => [k, V2.definicaoParaApi(k, d)])),
		canais: canaisDe(guild),
		previa: await infoPrevia(),
	};
}

router.get("/api/tellonym/config", forceAuth, tratar("TELLONYM", async (req, res, guild) => res.json(await resposta(guild, await obter(guild.id)))));

router.get(
	"/api/tellonym/usuarios",
	forceAuth,
	tratar("TELLONYM", async (req, res, guild) => res.json({ sucesso: true, usuarios: await buscarUsuarios(client, guild, req.query.q) }))
);

router.put(
	"/api/tellonym/config",
	forceAuth,
	tratar("TELLONYM", async (req, res, guild) => {
		const b = req.body || {};
		const ehCanal = (id) => guild.channels.cache.get(id)?.isTextBased();
		const doc = await obter(guild.id);
		Object.assign(doc, {
			ativo: !!b.ativo,
			canal: idOuVazio(b.canal, ehCanal),
			canal_logs: idOuVazio(b.canal_logs, ehCanal),
			permitir_anonimo: b.permitir_anonimo !== false,
			permitir_identificado: b.permitir_identificado !== false,
			permitir_comentarios: b.permitir_comentarios !== false,
			comentarios_anonimos: !!b.comentarios_anonimos,
			permitir_curtidas: b.permitir_curtidas !== false,
			aprovacao: {
				ativo: !!b.aprovacao?.ativo,
				canal: idOuVazio(b.aprovacao?.canal, ehCanal),
				cargos: limparIds(b.aprovacao?.cargos).filter((id) => guild.roles.cache.has(id)).slice(0, 50),
				mostrar_autor: !!b.aprovacao?.mostrar_autor,
				avisar_autor: b.aprovacao?.avisar_autor !== false,
				mensagem: mensagem("aprovacao", b.aprovacao?.mensagem),
			},
			logs: { ativo: b.logs?.ativo !== false, mostrar_autor: b.logs?.mostrar_autor !== false },
			mostrar_autor_dashboard: b.mostrar_autor_dashboard !== false,
			max_marcados: inteiro(b.max_marcados, 1, 0, 3),
			avisar_alvo_dm: b.avisar_alvo_dm !== false,
			avisar_autor_comentario: b.avisar_autor_comentario !== false,
			cooldown_seg: inteiro(b.cooldown_seg, 120, 0, 86400),
			tamanho_max: inteiro(b.tamanho_max, 400, 20, 1000),
			visual: limparVisualTell(b.visual),
			bloqueados: limparIds(b.bloqueados).slice(0, 1000),
			palavras_bloqueadas: (Array.isArray(b.palavras_bloqueadas) ? b.palavras_bloqueadas : [])
				.map((p) => String(p).trim().slice(0, 60))
				.filter(Boolean)
				.slice(0, 300),
			mensagem_tell: mensagem("tell", b.mensagem_tell),
			mensagens: Object.fromEntries(EXTRAS.map((k) => [k, mensagem(k, b.mensagens?.[k])])),
		});
		doc.painel = { canal: idOuVazio(b.painel?.canal, ehCanal), message_id: doc.painel?.message_id || "", mensagem: mensagem("painel", b.painel?.mensagem) };
		if (!doc.permitir_anonimo && !doc.permitir_identificado) throw erro400("Permita pelo menos um modo de envio (anônimo ou identificado).");
		if (doc.ativo && !doc.canal) throw erro400("Escolha o canal onde os tells aparecem.");
		if (doc.aprovacao.ativo && !doc.aprovacao.canal) throw erro400("Escolha o canal de aprovação.");
		if (doc.aprovacao.ativo && doc.aprovacao.canal === doc.canal) throw erro400("O canal de aprovação precisa ser diferente do canal dos tells.");
		doc.markModified("aprovacao");
		doc.markModified("painel");
		doc.markModified("visual");
		doc.markModified("mensagem_tell");
		doc.markModified("mensagens");
		await doc.save();
		res.json(await resposta(guild, doc));
	})
);

router.post(
	"/api/tellonym/painel",
	forceAuth,
	tratar("TELLONYM", async (req, res, guild) => {
		try {
			const msg = await publicarPainel(guild);
			res.json({ sucesso: true, link: msg.url });
		} catch (e) {
			throw erro400(e.message);
		}
	})
);

router.post(
	"/api/tellonym/card",
	forceAuth,
	tratar("TELLONYM", async (req, res, guild) => {
		const eu = await guild.members.fetch(req.user.id).catch(() => null);
		const visual = limparVisualTell(req.body?.visual);
		const buffer = await cardTellonym({
			visual,
			texto: "sua voz é tão doce que dá vontade de ficar na call só pra ouvir",
			autor: null,
			marcados: [{ nome: eu?.user.username || "você", avatar: eu?.displayAvatarURL({ size: 64, extension: "png" }) }],
			comentarios: 3,
			data: new Date(),
			numero: 42,
			servidor: guild.name,
		});
		const aviso = visual.fundo && !(await carregarImagem(visual.fundo)) ? "Não consegui abrir a imagem de fundo. Use um link https direto para um PNG, JPG ou WebP." : null;
		res.json({ sucesso: true, aviso, imagem: `data:image/png;base64,${buffer.toString("base64")}` });
	})
);

router.post(
	"/api/tellonym/tells/:id/:decisao",
	forceAuth,
	tratar("TELLONYM", async (req, res, guild) => {
		const { id, decisao } = req.params;
		if (!ehId(id) || !["aprovar", "negar"].includes(decisao)) throw erro400("Pedido inválido.");
		const tell = await avaliarTell(guild, id, decisao === "aprovar", req.user.id, texto(req.body?.motivo, 300, "")).catch((e) => {
			throw erro400(e.message);
		});
		if (!tell) throw erro400("Esse tell já foi avaliado.", 409);
		res.json(await resposta(guild, await obter(guild.id)));
	})
);

router.delete(
	"/api/tellonym/tells/:id",
	forceAuth,
	tratar("TELLONYM", async (req, res, guild) => {
		if (!ehId(req.params.id)) throw erro400("ID inválido.");
		const tell = await tells.findOne({ _id: req.params.id, guildID: guild.id }).lean();
		if (!tell) throw erro400("Tell não encontrado.", 404);
		await apagarTell(guild, tell);
		res.json({ sucesso: true });
	})
);

router.delete(
	"/api/tellonym/tells/:id/comentarios/:cid",
	forceAuth,
	tratar("TELLONYM", async (req, res, guild) => {
		if (!ehId(req.params.id) || !ehId(req.params.cid)) throw erro400("ID inválido.");
		if (!(await apagarComentario(guild, req.params.id, req.params.cid))) throw erro400("Tell não encontrado.", 404);
		res.json({ sucesso: true });
	})
);

module.exports = router;
