const router = require("express").Router();
const { primeiradamaconfig, primeiradamamembros } = require("../../database/models/primeiradama");
const { DEFS, removerRegistro, validar, concretizar, publicar } = require("../../eventos/eventosPrimeiraDama");
const { infoDosIds, limparIds, buscarUsuarios } = require("../../utils/buscarUsuarios");
const V2 = require("../../utils/mensagensV2");
const { apagarPainel } = require("../../utils/painelFixo");
const { forceAuth } = require("../rbac");
const { client, tratar, erro400, cargosDe, canaisDe, idOuVazio, inteiro, infoPrevia } = require("../utilRotas");

const obter = async (guildID) => (await primeiradamaconfig.findOne({ guildID })) || primeiradamaconfig.create({ guildID });

function mensagem(chave, v) {
	if (v == null) return null;
	try {
		return V2.sanitizar(v, DEFS[chave]);
	} catch (e) {
		throw erro400(`${DEFS[chave].nome}: ${e.message}`);
	}
}

async function resposta(guild, doc) {
	const c = doc.toObject ? doc.toObject() : doc;
	const registros = await primeiradamamembros.find({ guildID: guild.id }).sort({ data: -1 }).limit(500).lean();
	const ids = [...new Set([...registros.flatMap((r) => [r.executorID, r.membroID]), ...(c.bloqueados || [])])];
	const pessoas = new Map((await infoDosIds(client, guild, ids)).map((p) => [p.id, p]));
	const pessoa = (id) => pessoas.get(id) || { id, nome: id, avatar: null, bot: false, noServidor: false };
	return {
		sucesso: true,
		config: {
			ativo: !!c.ativo,
			cargo: c.cargo || "",
			permissoes: (c.permissoes || []).map((p) => ({ roleID: p.roleID, max: p.max })),
			canal_logs: c.canal_logs || "",
			bloqueados: c.bloqueados || [],
			uma_por_pessoa: c.uma_por_pessoa !== false,
			remover_ao_sair: c.remover_ao_sair !== false,
			remover_ao_perder_permissao: c.remover_ao_perder_permissao !== false,
			anuncio: { ativo: !!c.anuncio?.ativo, canal: c.anuncio?.canal || "", mensagem: c.anuncio?.mensagem ?? null },
			mensagem_minhas: c.mensagem_minhas ?? null,
			mensagem_remover: c.mensagem_remover ?? null,
			painel: { canal: c.painel?.canal || "", mensagem: c.painel?.mensagem ?? null },
		},
		painel_publicado: !!c.painel?.message_id,
		casais: registros.map((r) => ({ id: String(r._id), executor: pessoa(r.executorID), membro: pessoa(r.membroID), data: r.data })),
		bloqueados: (c.bloqueados || []).map(pessoa),
		mensagens: Object.fromEntries(Object.entries(DEFS).map(([k, d]) => [k, V2.definicaoParaApi(k, d)])),
		cargos: cargosDe(guild),
		canais: canaisDe(guild),
		previa: await infoPrevia(),
	};
}

router.get("/api/primeiradama/config", forceAuth, tratar("PRIMEIRA DAMA", async (req, res, guild) => res.json(await resposta(guild, await obter(guild.id)))));

router.get(
	"/api/primeiradama/usuarios",
	forceAuth,
	tratar("PRIMEIRA DAMA", async (req, res, guild) => res.json({ sucesso: true, usuarios: await buscarUsuarios(client, guild, req.query.q) }))
);

router.put(
	"/api/primeiradama/config",
	forceAuth,
	tratar("PRIMEIRA DAMA", async (req, res, guild) => {
		const b = req.body || {};
		const ehCargo = (id) => guild.roles.cache.has(id);
		const ehCanal = (id) => guild.channels.cache.get(id)?.isTextBased();
		const doc = await obter(guild.id);
		doc.ativo = !!b.ativo;
		doc.cargo = idOuVazio(b.cargo, ehCargo);
		const vistos = new Set();
		doc.permissoes = (Array.isArray(b.permissoes) ? b.permissoes : [])
			.filter((p) => idOuVazio(p?.roleID, ehCargo) && !vistos.has(p.roleID) && vistos.add(p.roleID))
			.slice(0, 50)
			.map((p) => ({ roleID: p.roleID, max: inteiro(p.max, 1, 0, 50) }));
		doc.canal_logs = idOuVazio(b.canal_logs, ehCanal);
		doc.bloqueados = limparIds(b.bloqueados).slice(0, 500);
		doc.uma_por_pessoa = b.uma_por_pessoa !== false;
		doc.remover_ao_sair = b.remover_ao_sair !== false;
		doc.remover_ao_perder_permissao = b.remover_ao_perder_permissao !== false;
		doc.anuncio = { ativo: !!b.anuncio?.ativo, canal: idOuVazio(b.anuncio?.canal, ehCanal), mensagem: mensagem("anuncio", b.anuncio?.mensagem) };
		doc.mensagem_minhas = mensagem("minhas", b.mensagem_minhas);
		doc.mensagem_remover = mensagem("remover", b.mensagem_remover);
		if (doc.ativo && !doc.cargo) throw erro400("Escolha o cargo de Primeira Dama antes de ativar.");
		if (doc.cargo && doc.permissoes.some((p) => p.roleID === doc.cargo)) throw erro400("O cargo de Primeira Dama não pode ser um cargo de permissão.");
		if (doc.anuncio.ativo && !doc.anuncio.canal) throw erro400("Escolha o canal do anúncio.");
		const cargo = guild.roles.cache.get(doc.cargo);
		if (doc.ativo && cargo && !cargo.editable) throw erro400(`O cargo ${cargo.name} está acima do cargo do bot; suba o cargo do bot.`);
		const canalPainel = idOuVazio(b.painel?.canal, ehCanal);
		const painelAntigo = canalPainel !== (doc.painel?.canal || "") ? { canal: doc.painel?.canal, message_id: doc.painel?.message_id } : null;
		doc.painel = { canal: canalPainel, message_id: painelAntigo ? "" : doc.painel?.message_id || "", mensagem: mensagem("painel", b.painel?.mensagem) };
		doc.markModified("painel");
		doc.markModified("anuncio");
		doc.markModified("mensagem_minhas");
		doc.markModified("mensagem_remover");
		await doc.save();
		if (painelAntigo) await apagarPainel(guild, painelAntigo);
		res.json(await resposta(guild, doc));
	})
);

router.post(
	"/api/primeiradama/painel",
	forceAuth,
	tratar("PRIMEIRA DAMA", async (req, res, guild) => {
		const msg = await publicar(guild).catch((e) => {
			throw erro400(e.message);
		});
		res.json({ sucesso: true, link: msg.url });
	})
);

router.post(
	"/api/primeiradama/casais",
	forceAuth,
	tratar("PRIMEIRA DAMA", async (req, res, guild) => {
		const [executor, alvo] = await Promise.all(
			[req.body?.executor, req.body?.membro].map((id) => (idOuVazio(id) ? guild.members.fetch(id).catch(() => null) : null))
		);
		if (!executor || !alvo) throw erro400("Escolha duas pessoas que estejam no servidor.");
		const cfg = await primeiradamaconfig.findOne({ guildID: guild.id }).lean();
		const erro = await validar(guild, cfg, executor, alvo, true);
		if (erro) throw erro400(erro.replace(/<a?:\w+:\d+>|\{emoji:\w+\}|\*\*/g, "").replace(/<@!?(\d+)>/g, (_, id) => guild.members.cache.get(id)?.displayName || id).replace(/<@&(\d+)>/g, (_, id) => guild.roles.cache.get(id)?.name || id).trim());
		await concretizar(guild, cfg, executor, alvo).catch(() => {
			throw erro400("Não consegui dar o cargo. Verifique as permissões do bot.");
		});
		res.json({ sucesso: true });
	})
);

router.delete(
	"/api/primeiradama/casais/:id",
	forceAuth,
	tratar("PRIMEIRA DAMA", async (req, res, guild) => {
		if (!/^[a-f0-9]{24}$/.test(req.params.id)) throw erro400("ID inválido.");
		const registro = await primeiradamamembros.findOne({ _id: req.params.id, guildID: guild.id });
		if (!registro) throw erro400("Esse casal não existe mais.", 404);
		const cfg = await primeiradamaconfig.findOne({ guildID: guild.id }).lean();
		await removerRegistro(guild, cfg, registro, `Removida pela Dashboard por <@${req.user.id}>`);
		res.json({ sucesso: true });
	})
);

module.exports = router;
