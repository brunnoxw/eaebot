const router = require("express").Router();
const client = require("../../index");
const { ChannelType, OverwriteType } = require("discord.js");
const {
	ACOES_RECRIACAO,
	recriacaoconfig,
	recriacaohistorico,
	recriacaobackup,
} = require("../../database/models/recriacaoconfig");
const { antinukeconfig } = require("../../database/models/antinukeconfig");
const { buscarUsuarios, infoDosIds, infoUsuario, ehId } = require("../../utils/buscarUsuarios");
const recriacao = require("../../eventos/eventosRecriacao");

const ATRASOS = [0, 3, 5, 10, 30, 60];
const INTERVALOS = [1, 3, 6, 12, 24, 48, 168];
const MAX_IGNORADOS = 100;
const MAX_WHITELIST = 100;
const MAX_PESSOAS_BACKUP = 1500;

function limparEntradas(lista, existe) {
	const vistos = new Set();
	const saida = [];
	for (const item of Array.isArray(lista) ? lista : []) {
		if (!item || !ehId(item.id) || vistos.has(item.id) || !existe(item.id)) continue;
		vistos.add(item.id);
		const acoes = [
			...new Set((Array.isArray(item.acoes) ? item.acoes : []).filter((a) => ACOES_RECRIACAO.includes(a))),
		];
		saida.push({ id: item.id, acoes });
		if (saida.length >= MAX_WHITELIST) break;
	}
	return saida;
}
const ehObjectId = (v) => typeof v === "string" && /^[a-f0-9]{24}$/i.test(v);

const guildAtual = () => client.guilds.cache.get(process.env.ID_SERVIDOR);
const obterDoc = async (guildID) =>
	(await recriacaoconfig.findOne({ guildID })) || recriacaoconfig.create({ guildID });

function serializarConfig(doc) {
	return {
		ativo: !!doc.ativo,
		recriar: {
			cargos: doc.recriar?.cargos !== false,
			canais: doc.recriar?.canais !== false,
			categorias: doc.recriar?.categorias !== false,
		},
		devolver_membros: doc.devolver_membros !== false,
		restaurar_permissoes: doc.restaurar_permissoes !== false,
		atraso_segundos: doc.atraso_segundos ?? 0,
		whitelist: {
			usuarios: (doc.whitelist?.usuarios || []).map((e) => ({ id: e.id, acoes: [...(e.acoes || [])] })),
			cargos: (doc.whitelist?.cargos || []).map((e) => ({ id: e.id, acoes: [...(e.acoes || [])] })),
		},
		ignorados: {
			canais: [...(doc.ignorados?.canais || [])],
			categorias: [...(doc.ignorados?.categorias || [])],
		},
		backup: {
			ativo: doc.backup?.ativo !== false,
			intervalo_horas: doc.backup?.intervalo_horas ?? 6,
			maximo: doc.backup?.maximo ?? 10,
			incluir_membros: doc.backup?.incluir_membros !== false,
		},
	};
}

const metaBackup = (b) => ({
	id: String(b._id),
	criado: b.createdAt,
	origem: b.origem,
	criadoPor: b.criadoPor,
	totais: b.totais,
	tamanho: b.tamanho,
});

function pessoasDoBackup(guild, backup) {
	const ids = new Set();
	for (const canal of backup.canais) {
		for (const o of canal.overwrites || []) if (o.tipo === OverwriteType.Member) ids.add(o.id);
	}
	for (const cargo of backup.cargos) for (const id of cargo.membros || []) ids.add(id);
	const pessoas = [];
	for (const id of ids) {
		const membro = guild.members.cache.get(id);
		if (membro) pessoas.push(infoUsuario(membro.user, membro));
		if (pessoas.length >= MAX_PESSOAS_BACKUP) break;
	}
	return pessoas;
}

function cargosForaDoBackup(guild, backup) {
	const salvos = new Set(backup.cargos.map((c) => c.id));
	const ids = new Set();
	for (const canal of backup.canais) {
		for (const o of canal.overwrites || []) if (o.tipo === OverwriteType.Role && !salvos.has(o.id)) ids.add(o.id);
	}
	return [...ids]
		.map((id) => guild.roles.cache.get(id))
		.filter(Boolean)
		.map((r) => ({ id: r.id, nome: r.name, cor: r.hexColor }));
}

async function vizinhosDoBackup(guild, backup) {
	const buscar = (filtro, ordem) =>
		recriacaobackup.findOne({ guildID: guild.id, createdAt: filtro }).sort({ createdAt: ordem }).select("_id").lean();
	const [anterior, proximo] = await Promise.all([
		buscar({ $lt: backup.createdAt }, -1),
		buscar({ $gt: backup.createdAt }, 1),
	]);
	return { anterior: anterior ? String(anterior._id) : null, proximo: proximo ? String(proximo._id) : null };
}

async function montarResposta(guild, doc) {
	const config = serializarConfig(doc);
	const categorias = guild.channels.cache
		.filter((c) => c.type === ChannelType.GuildCategory)
		.sort((a, b) => a.rawPosition - b.rawPosition)
		.map((c) => ({ id: c.id, nome: c.name, tipo: c.type }));
	const canais = guild.channels.cache
		.filter((c) => c.type !== ChannelType.GuildCategory && !c.isThread())
		.sort((a, b) => a.rawPosition - b.rawPosition)
		.map((c) => ({ id: c.id, nome: c.name, tipo: c.type }));

	const [historico, backups, agregados, antinuke, faltando] = await Promise.all([
		recriacaohistorico.find({ guildID: guild.id }).sort({ createdAt: -1 }).limit(50).lean(),
		recriacaobackup
			.find({ guildID: guild.id })
			.sort({ createdAt: -1 })
			.select("-cargos -canais")
			.lean(),
		recriacaohistorico.aggregate([{ $match: { guildID: guild.id } }, { $group: { _id: "$acao", n: { $sum: 1 } } }]),
		antinukeconfig.findOne({ guildID: guild.id }).lean(),
		recriacao.itensFaltando(guild).catch(() => null),
	]);

	const conta = Object.fromEntries(agregados.map((a) => [a._id, a.n]));
	const recriados = conta.recriado || 0;
	const falhas = conta.falha || 0;
	const pessoas = await infoDosIds(client, guild, [
		...new Set(
			[
				...historico.map((h) => h.executorId),
				...backups.map((b) => b.criadoPor),
				...config.whitelist.usuarios.map((u) => u.id),
			].filter(Boolean)
		),
	]);
	const cargos = guild.roles.cache
		.filter((r) => r.id !== guild.id && !r.managed)
		.sort((a, b) => b.position - a.position)
		.map((r) => ({ id: r.id, nome: r.name, cor: r.hexColor, membros: r.members.size }));
	const dono = await guild.fetchOwner().catch(() => null);
	const ultimo = doc.ultimo_backup ? new Date(doc.ultimo_backup) : null;

	return {
		sucesso: true,
		config,
		categorias,
		canais,
		pessoas,
		cargos,
		isentos_fixos: [
			...(dono ? [{ ...infoUsuario(dono.user, dono), motivo: "Dono do servidor" }] : []),
			{ ...infoUsuario(client.user, guild.members.me), motivo: "O próprio bot" },
		],
		historico: historico.map((h) => ({
			id: String(h._id),
			quando: h.createdAt,
			tipo: h.tipo,
			acao: h.acao,
			nome: h.nome,
			executorId: h.executorId,
			origem: h.origem,
			detalhes: h.detalhes,
		})),
		backups: backups.map(metaBackup),
		faltando,
		estatisticas: {
			recriados,
			falhas,
			nao_recriados: conta.nao_recriado || 0,
			backups_feitos: conta.backup || 0,
			taxa: recriados + falhas ? Math.round((recriados / (recriados + falhas)) * 100) : null,
		},
		ultimo_backup: ultimo,
		proximo_backup:
			config.backup.ativo && ultimo
				? new Date(ultimo.getTime() + config.backup.intervalo_horas * 60 * 60 * 1000)
				: null,
		antinuke: {
			ativo: !!antinuke?.ativo,
			pune_cargos: !!antinuke?.ativo && antinuke?.protecoes?.cargo_excluir !== false,
			pune_canais: !!antinuke?.ativo && antinuke?.protecoes?.canal_excluir !== false,
		},
		estado: recriacao.estadoRecriacao(),
	};
}

const tratar = (fn) => async (req, res) => {
	try {
		const guild = guildAtual();
		if (!guild) return res.status(404).json({ sucesso: false, erro: "Servidor não encontrado" });
		await fn(req, res, guild);
	} catch (erro) {
		console.error("[RECRIAÇÃO] Erro na rota:", erro);
		res.status(500).json({ sucesso: false, erro: erro.message || "Erro interno do servidor" });
	}
};

router.get(
	"/api/recriacao/config",
	forceAuth,
	tratar(async (req, res, guild) => {
		res.json(await montarResposta(guild, await obterDoc(guild.id)));
	})
);

router.get(
	"/api/recriacao/usuarios",
	forceAuth,
	tratar(async (req, res, guild) => {
		res.json({ sucesso: true, usuarios: await buscarUsuarios(client, guild, req.query.q) });
	})
);

router.put(
	"/api/recriacao/config",
	forceAuth,
	tratar(async (req, res, guild) => {
		const body = req.body || {};
		const doc = await obterDoc(guild.id);
		const ids = (lista, existe) =>
			[...new Set((Array.isArray(lista) ? lista : []).filter((id) => typeof id === "string" && existe(id)))].slice(
				0,
				MAX_IGNORADOS
			);
		doc.ativo = !!body.ativo;
		doc.recriar = {
			cargos: body.recriar?.cargos !== false,
			canais: body.recriar?.canais !== false,
			categorias: body.recriar?.categorias !== false,
		};
		doc.devolver_membros = body.devolver_membros !== false;
		doc.restaurar_permissoes = body.restaurar_permissoes !== false;
		doc.atraso_segundos = ATRASOS.includes(Number(body.atraso_segundos)) ? Number(body.atraso_segundos) : 0;
		doc.whitelist = {
			usuarios: limparEntradas(body.whitelist?.usuarios, () => true),
			cargos: limparEntradas(body.whitelist?.cargos, (id) => guild.roles.cache.has(id)),
		};
		doc.ignorados = {
			canais: ids(body.ignorados?.canais, (id) => {
				const c = guild.channels.cache.get(id);
				return !!c && c.type !== ChannelType.GuildCategory;
			}),
			categorias: ids(body.ignorados?.categorias, (id) => guild.channels.cache.get(id)?.type === ChannelType.GuildCategory),
		};
		const maximo = Math.round(Number(body.backup?.maximo));
		doc.backup = {
			ativo: body.backup?.ativo !== false,
			intervalo_horas: INTERVALOS.includes(Number(body.backup?.intervalo_horas)) ? Number(body.backup.intervalo_horas) : 6,
			maximo: Number.isFinite(maximo) ? Math.min(50, Math.max(1, maximo)) : 10,
			incluir_membros: body.backup?.incluir_membros !== false,
		};
		await doc.save();
		recriacao.invalidarConfigRecriacao(guild.id);
		res.json(await montarResposta(guild, doc));
	})
);

router.post(
	"/api/recriacao/backups",
	forceAuth,
	tratar(async (req, res, guild) => {
		await obterDoc(guild.id);
		const backup = await recriacao.criarBackup(guild, { origem: "manual", criadoPor: req.user?.id || null });
		res.json({ sucesso: true, backup: metaBackup(backup) });
	})
);

router.get(
	"/api/recriacao/backups/:id",
	forceAuth,
	tratar(async (req, res, guild) => {
		if (!ehObjectId(req.params.id)) return res.status(400).json({ sucesso: false, erro: "Backup inválido" });
		const backup = await recriacaobackup.findOne({ _id: req.params.id, guildID: guild.id }).lean();
		if (!backup) return res.status(404).json({ sucesso: false, erro: "Backup não encontrado" });
		const [faltando, vizinhos, autor] = await Promise.all([
			recriacao.itensFaltando(guild, req.params.id),
			vizinhosDoBackup(guild, backup),
			backup.criadoPor ? infoDosIds(client, guild, [backup.criadoPor]) : [],
		]);
		res.json({
			sucesso: true,
			backup: { ...metaBackup(backup), cargos: backup.cargos, canais: backup.canais },
			faltando,
			vizinhos,
			autor: autor[0] || null,
			servidor: { id: guild.id, nome: guild.name, icone: guild.iconURL({ size: 128 }) },
			pessoas: pessoasDoBackup(guild, backup),
			cargos_fora: cargosForaDoBackup(guild, backup),
			restauracao: recriacao.estadoRecriacao().restauracao,
		});
	})
);

router.delete(
	"/api/recriacao/backups/:id",
	forceAuth,
	tratar(async (req, res, guild) => {
		if (!ehObjectId(req.params.id)) return res.status(400).json({ sucesso: false, erro: "Backup inválido" });
		const r = await recriacaobackup.deleteOne({ _id: req.params.id, guildID: guild.id });
		if (!r.deletedCount) return res.status(404).json({ sucesso: false, erro: "Backup não encontrado" });
		res.json({ sucesso: true });
	})
);

router.post(
	"/api/recriacao/restaurar",
	forceAuth,
	tratar(async (req, res, guild) => {
		const { backupId, ids } = req.body || {};
		if (backupId && !ehObjectId(backupId)) return res.status(400).json({ sucesso: false, erro: "Backup inválido" });
		try {
			const r = await recriacao.restaurarDoBackup(guild, {
				backupId: backupId || null,
				ids: Array.isArray(ids) ? ids.filter((id) => typeof id === "string").slice(0, 500) : null,
				userId: req.user?.id || null,
			});
			res.json({ sucesso: true, total: r.total });
		} catch (erro) {
			res.status(400).json({ sucesso: false, erro: erro.message });
		}
	})
);

module.exports = router;
