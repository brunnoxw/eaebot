const { Events, AuditLogEvent, ChannelType, OverwriteType } = require("discord.js");
const snapshot = require("../utils/snapshotServidor");
const { obterConfigAntiNuke, invalidarConfigAntiNuke, consumirMarcaBot } = require("../utils/antinuke");
const { antinukeconfig } = require("../database/models/antinukeconfig");
const {
	recriacaoconfig,
	recriacaohistorico,
	recriacaobackup,
} = require("../database/models/recriacaoconfig");
const antinuke = require("./eventosAntiNuke");
const callsAutomaticas = require("./eventosCallsAutomaticas");

const {
	snapCargos,
	snapCanais,
	remapeados,
	emFila,
	guildAlvo,
	fotoCargo,
	fotoCanal,
	lerOverwrites,
	protegivel,
	overwritesValidas,
	overwritesExistentes,
	chaveOverwrites,
	paraDiscord,
	opcoesCargo,
} = snapshot;

const MOTIVO = "[RECRIAÇÃO] Recriado automaticamente";
const MOTIVO_BACKUP = "[RECRIAÇÃO] Restaurado do backup pelo painel";
const TTL_CONFIG_MS = 60 * 1000;
const TICK_BACKUP_MS = 5 * 60 * 1000;
const MAX_HISTORICO_DB = 300;
const LIMITE_BACKUP_BYTES = 12 * 1024 * 1024;

const cacheConfig = new Map();
let fazendoBackup = false;
let restauracao = null;
let insercoes = 0;

async function obterConfigRecriacao(guildID) {
	const atual = cacheConfig.get(guildID);
	if (atual && atual.expira > Date.now()) return atual.config;
	const config = await recriacaoconfig.findOne({ guildID }).lean();
	cacheConfig.set(guildID, { config, expira: Date.now() + TTL_CONFIG_MS });
	return config;
}

function invalidarConfigRecriacao(guildID) {
	if (guildID) cacheConfig.delete(guildID);
	else cacheConfig.clear();
}

async function registrarHistorico(guildID, dados) {
	await recriacaohistorico.create({ guildID, ...dados }).catch((erro) =>
		console.error("[RECRIAÇÃO] Erro ao salvar histórico:", erro.message)
	);
	if (++insercoes % 20 !== 0) return;
	const antigos = await recriacaohistorico
		.find({ guildID })
		.sort({ createdAt: -1 })
		.skip(MAX_HISTORICO_DB)
		.select("_id")
		.lean()
		.catch(() => []);
	if (antigos.length) await recriacaohistorico.deleteMany({ _id: { $in: antigos.map((a) => a._id) } }).catch(() => {});
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const tipoDoCanal = (snap) => (snap.tipo === ChannelType.GuildCategory ? "categoria" : "canal");

async function motivoParaNaoRecriar(guild, rcfg, snap) {
	if (!rcfg?.ativo) return "Recriação automática desligada";
	const ehCategoria = snap.tipo === ChannelType.GuildCategory;
	if (ehCategoria ? rcfg.recriar?.categorias === false : rcfg.recriar?.canais === false) {
		return ehCategoria ? "Recriação de categorias desligada" : "Recriação de canais desligada";
	}
	const ign = rcfg.ignorados || {};
	if ((ign.canais || []).includes(snap.id)) return "Canal ignorado na Recriação";
	if ((ign.categorias || []).includes(snap.id) || (snap.parentId && (ign.categorias || []).includes(snap.parentId))) {
		return "Categoria ignorada na Recriação";
	}
	if (
		snap.tipo === ChannelType.GuildVoice &&
		snap.parentId &&
		(await callsAutomaticas.categoriaAutomatica(guild.id, snap.parentId).catch(() => false))
	) {
		return "As Calls Automáticas cuidam dessa categoria";
	}
	return null;
}

async function aplicarCargoNosCanais(guild, idAntigo, idNovo) {
	for (const [canalId, snap] of snapCanais) {
		const ow = snap.overwrites.find((o) => o.id === idAntigo);
		if (!ow) continue;
		ow.id = idNovo;
		snap.overwrites.sort((a, b) => a.id.localeCompare(b.id));
		const canal = guild.channels.cache.get(canalId);
		if (!canal) continue;
		await emFila(canalId, async () => {
			const lista = overwritesValidas(guild, snap.overwrites);
			if (chaveOverwrites(lista) === chaveOverwrites(overwritesExistentes(guild, lerOverwrites(canal)))) return;
			await canal.permissionOverwrites.set(paraDiscord(lista), MOTIVO).catch((erro) =>
				console.error(`[RECRIAÇÃO] Permissões de #${canal.name}:`, erro.message)
			);
		});
	}
}

async function trocarIdNaWhitelist(guildID, idAntigo, idNovo) {
	const filtro = { guildID, "whitelist.cargos.id": idAntigo };
	const troca = { $set: { "whitelist.cargos.$.id": idNovo } };
	await antinukeconfig
		.updateOne(filtro, troca)
		.then(() => invalidarConfigAntiNuke(guildID))
		.catch(() => {});
	await recriacaoconfig
		.updateOne(filtro, troca)
		.then(() => invalidarConfigRecriacao(guildID))
		.catch(() => {});
}

async function recriarCargo(guild, rcfg, snap, { executorId = null, origem = "antinuke", punicao = null } = {}) {
	const motivo = origem === "painel" ? MOTIVO_BACKUP : MOTIVO;
	let novo;
	try {
		novo = await guild.roles.create({ ...opcoesCargo(guild, snap), reason: motivo });
	} catch (erro) {
		snapCargos.delete(snap.id);
		await registrarHistorico(guild.id, {
			tipo: "cargo",
			acao: "falha",
			nome: snap.nome,
			id_antigo: snap.id,
			executorId,
			origem,
			detalhes: erro.message,
		});
		await antinuke.registrar(
			guild,
			"cargo_restaurado",
			{
				titulo: "Falha ao recriar cargo",
				executorId,
				alvo: `\`${snap.nome}\``,
				resultado: `Não foi possível recriar: ${erro.message}${punicao ? ` · Punição: ${punicao}` : ""}`,
			},
			{ sistema: "Recriação", historico: false }
		);
		return null;
	}

	remapeados.set(snap.id, novo.id);
	snapCargos.delete(snap.id);
	const novoSnap = fotoCargo(novo, new Set(snap.membros || []));
	snapCargos.set(novo.id, novoSnap);

	const topo = guild.members.me.roles.highest.position;
	if (snap.posicao > 1) {
		await novo.setPosition(Math.min(snap.posicao, Math.max(1, topo - 1)), { reason: motivo }).catch(() => {});
	}
	novoSnap.posicao = novo.position;

	if (rcfg?.restaurar_permissoes !== false) await aplicarCargoNosCanais(guild, snap.id, novo.id);
	await trocarIdNaWhitelist(guild.id, snap.id, novo.id);

	let devolvidos = 0;
	let falhas = 0;
	if (rcfg?.devolver_membros !== false) {
		for (const id of snap.membros || []) {
			const membro = guild.members.cache.get(id);
			if (!membro) continue;
			try {
				await membro.roles.add(novo.id, motivo);
				devolvidos++;
			} catch {
				falhas++;
			}
		}
	}

	const detalhes = `Membros devolvidos: ${devolvidos}${falhas ? ` (${falhas} falharam)` : ""}`;
	await registrarHistorico(guild.id, {
		tipo: "cargo",
		acao: "recriado",
		nome: snap.nome,
		id_antigo: snap.id,
		id_novo: novo.id,
		executorId,
		origem,
		detalhes,
	});
	await antinuke.registrar(
		guild,
		"cargo_restaurado",
		{
			titulo: origem === "painel" ? "Cargo restaurado do backup" : "Cargo excluído foi recriado",
			executorId,
			alvo: `<@&${novo.id}> (\`${snap.nome}\`)`,
			detalhes,
			resultado: punicao ? `Punição: ${punicao}` : "Recriado",
		},
		{ sistema: "Recriação", historico: false }
	);
	return { novo, devolvidos, falhas };
}

function opcoesCriacaoCanal(guild, snap, rcfg, motivo) {
	const parentId = remapeados.get(snap.parentId) || snap.parentId;
	const parent =
		parentId && guild.channels.cache.get(parentId)?.type === ChannelType.GuildCategory ? parentId : null;
	const opcoes = {
		name: snap.nome,
		type: snap.tipo,
		parent,
		position: snap.posicao,
		reason: motivo,
	};
	if (rcfg?.restaurar_permissoes !== false) {
		opcoes.permissionOverwrites = paraDiscord(overwritesValidas(guild, snap.overwrites || []));
	}
	if (snap.topico) opcoes.topic = snap.topico;
	if (snap.nsfw) opcoes.nsfw = true;
	if (snap.slowmode) opcoes.rateLimitPerUser = snap.slowmode;
	if (snap.bitrate) opcoes.bitrate = snap.bitrate;
	if (snap.limite !== null && snap.limite !== undefined) opcoes.userLimit = snap.limite;
	if (snap.regiao) opcoes.rtcRegion = snap.regiao;
	if (snap.qualidade) opcoes.videoQualityMode = snap.qualidade;
	if (snap.arquivamento) opcoes.defaultAutoArchiveDuration = snap.arquivamento;
	return opcoes;
}

async function criarCanalNoDiscord(guild, snap, rcfg, motivo) {
	const opcoes = opcoesCriacaoCanal(guild, snap, rcfg, motivo);
	const manterTipo = [ChannelType.GuildVoice, ChannelType.GuildStageVoice, ChannelType.GuildCategory].includes(snap.tipo);
	const tentativas = [
		opcoes,
		{
			...opcoes,
			permissionOverwrites: opcoes.permissionOverwrites?.filter((o) => o.type === OverwriteType.Role),
			bitrate: undefined,
		},
		{ ...opcoes, type: manterTipo ? snap.tipo : ChannelType.GuildText, bitrate: undefined },
	];
	let ultimoErro;
	for (const tentativa of tentativas) {
		try {
			return await guild.channels.create(tentativa);
		} catch (erro) {
			ultimoErro = erro;
		}
	}
	throw ultimoErro;
}

async function devolverFilhos(guild, idAntigo, idNovo) {
	for (const [canalId, snap] of snapCanais) {
		if (snap.parentId !== idAntigo) continue;
		snap.parentId = idNovo;
		const canal = guild.channels.cache.get(canalId);
		if (!canal || canal.parentId === idNovo) continue;
		await emFila(canalId, () =>
			canal.setParent(idNovo, { lockPermissions: false, reason: MOTIVO }).catch(() => {})
		);
	}
}

async function recriarCanal(guild, rcfg, snap, { executorId = null, origem = "antinuke", punicao = null } = {}) {
	const motivo = origem === "painel" ? MOTIVO_BACKUP : MOTIVO;
	const tipo = tipoDoCanal(snap);
	let novo;
	try {
		novo = await criarCanalNoDiscord(guild, snap, rcfg, motivo);
	} catch (erro) {
		snapCanais.delete(snap.id);
		await registrarHistorico(guild.id, {
			tipo,
			acao: "falha",
			nome: snap.nome,
			id_antigo: snap.id,
			executorId,
			origem,
			detalhes: erro.message,
		});
		await antinuke.registrar(
			guild,
			"canal_restaurado",
			{
				titulo: `Falha ao recriar ${tipo}`,
				executorId,
				alvo: `\`${snap.nome}\``,
				resultado: `Não foi possível recriar: ${erro.message}${punicao ? ` · Punição: ${punicao}` : ""}`,
			},
			{ sistema: "Recriação", historico: false }
		);
		return null;
	}
	remapeados.set(snap.id, novo.id);
	snapCanais.delete(snap.id);
	const foto = fotoCanal(novo);
	snapCanais.set(novo.id, {
		...foto,
		parentId: novo.parentId || snap.parentId,
		overwrites: rcfg?.restaurar_permissoes !== false ? snap.overwrites || [] : foto.overwrites,
	});
	if (snap.tipo === ChannelType.GuildCategory) await devolverFilhos(guild, snap.id, novo.id);

	await registrarHistorico(guild.id, {
		tipo,
		acao: "recriado",
		nome: snap.nome,
		id_antigo: snap.id,
		id_novo: novo.id,
		executorId,
		origem,
		detalhes: novo.type !== snap.tipo ? "Recriado como canal de texto (o tipo original exige servidor comunidade)" : "",
	});
	await antinuke.registrar(
		guild,
		"canal_restaurado",
		{
			titulo:
				origem === "painel"
					? `${tipo === "categoria" ? "Categoria restaurada" : "Canal restaurado"} do backup`
					: tipo === "categoria"
						? "Categoria excluída foi recriada"
						: "Canal excluído foi recriado",
			executorId,
			alvo: `<#${novo.id}> (\`${snap.nome}\`)`,
			detalhes: "As mensagens antigas não voltam: o Discord não guarda o histórico de canais apagados.",
			resultado: punicao ? `Punição: ${punicao}` : "Recriado",
		},
		{ sistema: "Recriação", historico: false }
	);
	return novo;
}

async function decidir(guild, acfg, rcfg, executorId, { punirAtivo, recriarAtivo, acaoAntiNuke, acaoRecriacao }) {
	const livrePunicao = !executorId || (await antinuke.ehIsento(guild, acfg, executorId, acaoAntiNuke));
	const livreRecriacao = !!executorId && (await antinuke.ehIsento(guild, rcfg, executorId, acaoRecriacao, "recriacao"));
	return {
		punir: punirAtivo && !livrePunicao,
		recriar: recriarAtivo && !livreRecriacao,
		livreRecriacao,
	};
}

async function aoExcluirCargo(role) {
	const recebidoEm = Date.now();
	const guild = role.guild;
	await emFila(role.id, async () => {
		const snap = snapCargos.get(role.id);
		if (!snap) return;
		const descartar = () => {
			snapCargos.delete(role.id);
			for (const c of snapCanais.values()) c.overwrites = c.overwrites.filter((o) => o.id !== role.id);
		};
		if (consumirMarcaBot(role.id) || snap.gerenciado) return descartar();

		const [acfg, rcfg] = await Promise.all([obterConfigAntiNuke(guild.id), obterConfigRecriacao(guild.id)]);
		const punirAtivo = !!acfg?.ativo && !!acfg.protecoes?.cargo_excluir;
		const recriarAtivo = !!rcfg?.ativo && rcfg.recriar?.cargos !== false;
		if (!punirAtivo && !recriarAtivo) return descartar();

		const executorId = await antinuke.acharExecutor(guild, {
			tipo: AuditLogEvent.RoleDelete,
			alvoId: role.id,
			recebidoEm,
		});
		const { punir, recriar, livreRecriacao } = await decidir(guild, acfg, rcfg, executorId, {
			punirAtivo,
			recriarAtivo,
			acaoAntiNuke: "cargo_excluir",
			acaoRecriacao: "cargos",
		});
		if (!punir && !recriar) return descartar();

		const punicao = punir ? await antinuke.punir(guild, acfg, executorId, `Excluiu o cargo ${snap.nome}`) : null;

		if (!recriar) {
			descartar();
			if (punicao) {
				await registrarHistorico(guild.id, {
					tipo: "cargo",
					acao: "nao_recriado",
					nome: snap.nome,
					id_antigo: snap.id,
					executorId,
					detalhes: livreRecriacao
						? "Quem apagou está na whitelist da Recriação"
						: rcfg?.ativo
							? "Recriação de cargos desligada"
							: "Recriação automática desligada",
				});
			}
			return;
		}
		if (rcfg.atraso_segundos > 0) await esperar(rcfg.atraso_segundos * 1000);
		await recriarCargo(guild, rcfg, snap, { executorId, origem: "antinuke", punicao });
	});
}

async function aoExcluirCanal(canal) {
	if (!protegivel(canal) || !guildAlvo(canal.guild)) return;
	const recebidoEm = Date.now();
	const guild = canal.guild;
	await emFila(canal.id, async () => {
		const snap = snapCanais.get(canal.id) || fotoCanal(canal);
		if (consumirMarcaBot(canal.id)) {
			snapCanais.delete(canal.id);
			return;
		}
		const [acfg, rcfg] = await Promise.all([obterConfigAntiNuke(guild.id), obterConfigRecriacao(guild.id)]);
		const punirAtivo = !!acfg?.ativo && !!acfg.protecoes?.canal_excluir;
		const naoRecriar = await motivoParaNaoRecriar(guild, rcfg, snap);
		if (!punirAtivo && naoRecriar) {
			snapCanais.delete(canal.id);
			return;
		}

		const executorId = await antinuke.acharExecutor(guild, {
			tipo: AuditLogEvent.ChannelDelete,
			alvoId: canal.id,
			recebidoEm,
		});
		const { punir, recriar, livreRecriacao } = await decidir(guild, acfg, rcfg, executorId, {
			punirAtivo,
			recriarAtivo: !naoRecriar,
			acaoAntiNuke: "canal_excluir",
			acaoRecriacao: snap.tipo === ChannelType.GuildCategory ? "categorias" : "canais",
		});
		if (!punir && !recriar) {
			snapCanais.delete(canal.id);
			return;
		}

		const punicao = punir ? await antinuke.punir(guild, acfg, executorId, `Excluiu o canal #${snap.nome}`) : null;

		if (!recriar) {
			snapCanais.delete(canal.id);
			await registrarHistorico(guild.id, {
				tipo: tipoDoCanal(snap),
				acao: "nao_recriado",
				nome: snap.nome,
				id_antigo: snap.id,
				executorId,
				detalhes: livreRecriacao ? "Quem apagou está na whitelist da Recriação" : naoRecriar,
			});
			return;
		}
		if (rcfg.atraso_segundos > 0) await esperar(rcfg.atraso_segundos * 1000);
		await recriarCanal(guild, rcfg, snap, { executorId, origem: "antinuke", punicao });
	});
}

function montarBackup(guild, rcfg, incluirMembros) {
	const ign = rcfg?.ignorados || {};
	const ignorado = (c) =>
		(ign.canais || []).includes(c.id) ||
		(ign.categorias || []).includes(c.id) ||
		(c.parentId && (ign.categorias || []).includes(c.parentId));
	const cargos = [...guild.roles.cache.values()]
		.filter((r) => !r.managed)
		.sort((a, b) => b.position - a.position)
		.map((r) => {
			const f = fotoCargo(r);
			return { ...f, membros: incluirMembros && r.id !== guild.id ? [...f.membros] : [] };
		});
	const canais = [...guild.channels.cache.values()]
		.filter((c) => protegivel(c) && !ignorado(c))
		.sort((a, b) => (a.rawPosition ?? 0) - (b.rawPosition ?? 0))
		.map(fotoCanal);
	return {
		cargos,
		canais,
		totais: {
			cargos: cargos.filter((c) => c.id !== guild.id).length,
			canais: canais.filter((c) => c.tipo !== ChannelType.GuildCategory).length,
			categorias: canais.filter((c) => c.tipo === ChannelType.GuildCategory).length,
			overwrites: canais.reduce((t, c) => t + c.overwrites.length, 0),
			membros: cargos.reduce((t, c) => t + c.membros.length, 0),
		},
	};
}

async function criarBackup(guild, { origem = "automatico", criadoPor = null } = {}) {
	if (fazendoBackup) throw new Error("Já tem um backup sendo feito.");
	fazendoBackup = true;
	try {
		const rcfg = await obterConfigRecriacao(guild.id);
		let dados = montarBackup(guild, rcfg, rcfg?.backup?.incluir_membros !== false);
		let tamanho = Buffer.byteLength(JSON.stringify(dados));
		if (tamanho > LIMITE_BACKUP_BYTES) {
			dados = montarBackup(guild, rcfg, false);
			tamanho = Buffer.byteLength(JSON.stringify(dados));
		}
		const doc = await recriacaobackup.create({ guildID: guild.id, origem, criadoPor, tamanho, ...dados });
		await recriacaoconfig.updateOne(
			{ guildID: guild.id },
			{ $set: { ultimo_backup: doc.createdAt } },
			{ upsert: true }
		);
		invalidarConfigRecriacao(guild.id);

		const maximo = Math.max(1, rcfg?.backup?.maximo ?? 10);
		const antigos = await recriacaobackup
			.find({ guildID: guild.id })
			.sort({ createdAt: -1 })
			.skip(maximo)
			.select("_id")
			.lean();
		if (antigos.length) await recriacaobackup.deleteMany({ _id: { $in: antigos.map((a) => a._id) } });

		const t = dados.totais;
		await registrarHistorico(guild.id, {
			tipo: "backup",
			acao: "backup",
			nome: origem === "manual" ? "Backup manual" : "Backup automático",
			executorId: criadoPor,
			origem: origem === "manual" ? "painel" : "automatico",
			detalhes: `${t.cargos} cargos, ${t.categorias} categorias e ${t.canais} canais`,
		});
		return doc;
	} finally {
		fazendoBackup = false;
	}
}

async function tickBackup(guild) {
	const rcfg = await obterConfigRecriacao(guild.id);
	if (!rcfg || rcfg.backup?.ativo === false || !snapshot.estado.pronto) return;
	const intervalo = Math.max(1, rcfg.backup?.intervalo_horas ?? 6) * 60 * 60 * 1000;
	const ultimo = rcfg.ultimo_backup ? new Date(rcfg.ultimo_backup).getTime() : 0;
	if (Date.now() - ultimo < intervalo) return;
	await criarBackup(guild, { origem: "automatico" }).catch((erro) =>
		console.error("[RECRIAÇÃO] Erro no backup automático:", erro.message)
	);
}

const existeCargo = (guild, c) =>
	guild.roles.cache.has(c.id) ||
	guild.roles.cache.has(remapeados.get(c.id)) ||
	guild.roles.cache.some((r) => r.name === c.nome);

const existeCanal = (guild, c) =>
	guild.channels.cache.has(c.id) ||
	guild.channels.cache.has(remapeados.get(c.id)) ||
	guild.channels.cache.some((x) => x.name === c.nome && x.type === c.tipo);

async function buscarBackup(guildID, backupId) {
	const filtro = { guildID };
	if (backupId) filtro._id = backupId;
	return recriacaobackup.findOne(filtro).sort({ createdAt: -1 }).lean();
}

function calcularFaltando(guild, bk) {
	const nomeCategoria = new Map(
		bk.canais.filter((c) => c.tipo === ChannelType.GuildCategory).map((c) => [c.id, c.nome])
	);
	return {
		cargos: bk.cargos
			.filter((c) => !c.gerenciado && c.id !== guild.id && !existeCargo(guild, c))
			.map((c) => ({ id: c.id, nome: c.nome, cor: c.cores?.[0] || 0, membros: (c.membros || []).length })),
		canais: bk.canais
			.filter((c) => !existeCanal(guild, c))
			.map((c) => ({
				id: c.id,
				nome: c.nome,
				tipo: c.tipo,
				categoria: c.parentId ? nomeCategoria.get(c.parentId) || null : null,
			})),
	};
}

async function itensFaltando(guild, backupId) {
	const bk = await buscarBackup(guild.id, backupId);
	if (!bk) return null;
	return { backup: { id: String(bk._id), criado: bk.createdAt, origem: bk.origem }, ...calcularFaltando(guild, bk) };
}

async function restaurarDoBackup(guild, { backupId, ids, userId }) {
	if (restauracao) throw new Error("Já tem uma restauração em andamento.");
	const bk = await buscarBackup(guild.id, backupId);
	if (!bk) throw new Error("Backup não encontrado.");
	const faltando = calcularFaltando(guild, bk);
	const escolhidos = Array.isArray(ids) && ids.length ? new Set(ids) : null;
	const cargos = bk.cargos.filter((c) => faltando.cargos.some((f) => f.id === c.id) && (!escolhidos || escolhidos.has(c.id)));
	const canais = bk.canais.filter((c) => faltando.canais.some((f) => f.id === c.id) && (!escolhidos || escolhidos.has(c.id)));
	const categorias = canais.filter((c) => c.tipo === ChannelType.GuildCategory);
	const outros = canais.filter((c) => c.tipo !== ChannelType.GuildCategory);
	const total = cargos.length + canais.length;
	if (total === 0) throw new Error("Nada para restaurar: tudo do backup já existe no servidor.");

	restauracao = { total, feitos: 0, falhas: 0, iniciada: new Date() };
	const rcfg = { ...(await obterConfigRecriacao(guild.id)) };
	const nomeCargo = new Map(bk.cargos.map((c) => [c.id, c.nome]));
	const nomeCategoria = new Map(categorias.concat(bk.canais.filter((c) => c.tipo === ChannelType.GuildCategory)).map((c) => [c.id, c.nome]));
	const resolver = (id, cache, nomes) => {
		if (!id) return null;
		if (cache.has(id)) return id;
		const novo = remapeados.get(id);
		if (novo && cache.has(novo)) return novo;
		const nome = nomes.get(id);
		return nome ? cache.find((x) => x.name === nome)?.id || id : id;
	};
	const prepararCanal = (c) => ({
		...c,
		parentId: resolver(c.parentId, guild.channels.cache, nomeCategoria),
		overwrites: (c.overwrites || []).map((o) =>
			o.tipo === OverwriteType.Role ? { ...o, id: resolver(o.id, guild.roles.cache, nomeCargo) } : o
		),
	});
	const contar = (ok) => {
		restauracao.feitos++;
		if (!ok) restauracao.falhas++;
	};

	(async () => {
		try {
			for (const c of cargos) {
				const snap = { ...c, membros: new Set(c.membros || []) };
				contar(!!(await emFila(c.id, () => recriarCargo(guild, rcfg, snap, { executorId: userId, origem: "painel" }))));
			}
			for (const c of [...categorias, ...outros]) {
				const snap = prepararCanal(c);
				contar(!!(await emFila(c.id, () => recriarCanal(guild, rcfg, snap, { executorId: userId, origem: "painel" }))));
			}
		} catch (erro) {
			console.error("[RECRIAÇÃO] Erro ao restaurar backup:", erro);
		} finally {
			restauracao = null;
		}
	})();
	return { total };
}

function estadoRecriacao() {
	return {
		snapshot: snapshot.resumoSnapshot(),
		fazendo_backup: fazendoBackup,
		restauracao: restauracao ? { ...restauracao } : null,
	};
}

let iniciado = false;
const seguro = (fn) => (...args) => {
	if (!snapshot.estado.pronto) return;
	Promise.resolve()
		.then(() => fn(...args))
		.catch((erro) => console.error("[RECRIAÇÃO] Erro:", erro));
};

module.exports = {
	name: Events.ClientReady,
	once: true,
	obterConfigRecriacao,
	invalidarConfigRecriacao,
	criarBackup,
	itensFaltando,
	restaurarDoBackup,
	estadoRecriacao,
	async execute(client) {
		if (iniciado) return;
		iniciado = true;
		const guild = client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!guild) return;

		client.on(Events.GuildRoleDelete, seguro((role) => guildAlvo(role.guild) && aoExcluirCargo(role)));
		client.on(Events.ChannelDelete, seguro(aoExcluirCanal));

		await snapshot.garantirSnapshot(client, guild);
		setTimeout(() => tickBackup(guild).catch(() => {}), 60 * 1000);
		setInterval(() => tickBackup(guild).catch(() => {}), TICK_BACKUP_MS);
	},
};
