const {
	Events,
	AuditLogEvent,
	ContainerBuilder,
	SeparatorSpacingSize,
	PermissionFlagsBits,
} = require("discord.js");
const { buscarEntrada } = require("../utils/auditoria");
const { ehWhitelistGlobal } = require("../utils/whitelistGlobal");
const { corLog } = require("../utils/coresLog");
const { obterConfigAntiNuke, consumirMarcaBot, marcarAcaoBot } = require("../utils/antinuke");
const snapshot = require("../utils/snapshotServidor");
const { enviarLogSeAtivo } = require("./eventosLogs");
require("../utils/functions");

const {
	snapCargos,
	snapCanais,
	emFila,
	guildAlvo,
	fotoCargo,
	fotoCanal,
	igual,
	protegivel,
	overwritesValidas,
	overwritesExistentes,
	chaveOverwrites,
	paraDiscord,
	mascaraPermissoes,
	opcoesCargo,
	CAMPOS_CARGO,
	CAMPOS_CANAL,
} = snapshot;

const MOTIVO = "[ANTI-NUKE] Reversão automática";
const ESPERA_EXCLUSAO_MS = 6000;
const ESPERA_EDICAO_MS = 5000;
const FOLGA_ENTRADA_MS = 3000;
const PUNICAO_DEDUP_MS = 30 * 1000;
const MAX_HISTORICO = 50;

const entradasUsadas = new Set();
const punidosRecentes = new Map();
const historico = [];
const contadores = { revertidos: 0, bloqueados: 0, punicoes: 0 };

const e = (nome) => (typeof emoji === "function" ? emoji(nome) || "" : "");

async function ehIsento(guild, cfg, userId, acao, sistema = "antinuke") {
	if (!userId) return false;
	if (userId === guild.ownerId || userId === guild.client.user.id) return true;
	if (await ehWhitelistGlobal(guild, userId, sistema)) return true;
	const wl = cfg?.whitelist || {};
	if ((wl.usuarios || []).some((u) => u.id === userId && (u.acoes || []).includes(acao))) {
		return true;
	}
	const cargos = (wl.cargos || []).filter((c) => (c.acoes || []).includes(acao)).map((c) => c.id);
	if (cargos.length === 0) return false;
	const membro =
		guild.members.cache.get(userId) || (await guild.members.fetch(userId).catch(() => null));
	return !!membro && cargos.some((id) => membro.roles.cache.has(id));
}

async function acharExecutor(guild, { tipo, alvoId, recebidoEm, edicao = false }) {
	if (!guild.members.me?.permissions.has(PermissionFlagsBits.ViewAuditLog)) return null;
	const entrada = await buscarEntrada(guild, {
		tipo,
		alvoId,
		janelaMs: 60 * 1000,
		esperarMs: edicao ? ESPERA_EDICAO_MS : ESPERA_EXCLUSAO_MS,
		filtro: (en) =>
			!entradasUsadas.has(en.id) &&
			en.createdTimestamp >= recebidoEm - FOLGA_ENTRADA_MS &&
			(!edicao || en.executorId !== guild.client.user.id),
	}).catch(() => null);
	if (!entrada) return null;
	entradasUsadas.add(entrada.id);
	if (entradasUsadas.size > 2000) entradasUsadas.delete(entradasUsadas.values().next().value);
	return entrada.executorId || null;
}

const NOMES_PUNICAO = {
	nenhuma: "Nenhuma",
	remover_cargos: "Cargos removidos",
	castigo: "Castigo",
	expulsar: "Expulsão",
	banir: "Banimento",
};

async function punir(guild, cfg, userId, motivo) {
	if (!userId || userId === guild.ownerId || userId === guild.client.user.id) return null;
	const tipo = cfg?.punicao?.tipo || "remover_cargos";
	if (tipo === "nenhuma") return "Nenhuma (só reverteu)";

	const agora = Date.now();
	for (const [id, quando] of punidosRecentes) {
		if (agora - quando > PUNICAO_DEDUP_MS) punidosRecentes.delete(id);
	}
	if (punidosRecentes.has(userId)) return "Já punido há instantes";
	punidosRecentes.set(userId, agora);

	const razao = `[ANTI-NUKE] ${motivo}`.slice(0, 500);
	const membro = await guild.members.fetch(userId).catch(() => null);
	let resultado;
	try {
		if (!membro) {
			if (tipo !== "banir") return "Autor não está mais no servidor";
			await guild.bans.create(userId, { reason: razao });
			resultado = NOMES_PUNICAO.banir;
		} else if (tipo === "remover_cargos") {
			const cargos = membro.roles.cache
				.filter((r) => r.id !== guild.id && !r.managed && r.editable)
				.map((r) => r.id);
			if (cargos.length) await membro.roles.remove(cargos, razao);
			const sobrou = membro.roles.cache.filter((r) => r.id !== guild.id && !cargos.includes(r.id)).size;
			resultado = `${NOMES_PUNICAO.remover_cargos} (${cargos.length})${sobrou ? `, ${sobrou} acima do bot ou gerenciado(s)` : ""}`;
		} else if (tipo === "castigo") {
			const minutos = Math.min(40320, Math.max(1, Number(cfg.punicao.castigo_minutos) || 60));
			await membro.timeout(minutos * 60 * 1000, razao);
			resultado = `${NOMES_PUNICAO.castigo} (${minutos} min)`;
		} else if (tipo === "expulsar") {
			await membro.kick(razao);
			resultado = NOMES_PUNICAO.expulsar;
		} else if (tipo === "banir") {
			await membro.ban({ reason: razao });
			resultado = NOMES_PUNICAO.banir;
		}
	} catch (erro) {
		resultado = `Falhou: ${erro.message}`;
	}
	contadores.punicoes++;
	await registrar(guild, "punicao_aplicada", {
		titulo: "Punição aplicada",
		executorId: userId,
		alvo: motivo,
		resultado,
	});
	return resultado;
}

const CORES_LOG = {
	cargo_restaurado: "saida",
	cargo_revertido: "atualizacao",
	canal_restaurado: "saida",
	canal_revertido: "atualizacao",
	criacao_bloqueada: "saida",
	punicao_aplicada: "punicao",
};

async function registrar(
	guild,
	chave,
	{ titulo, executorId, alvo, resultado, detalhes },
	{ sistema = "Anti-Nuke", historico: guardar = true } = {}
) {
	if (guardar) {
		historico.unshift({
			quando: new Date().toISOString(),
			tipo: chave,
			titulo,
			executorId: executorId || null,
			alvo,
			resultado: resultado || null,
		});
		historico.length = Math.min(historico.length, MAX_HISTORICO);
	}

	const linhas = [
		`**${e("staff")} Executor**`,
		executorId ? `<@${executorId}>\n\`${executorId}\`` : "`Desconhecido (sem registro de auditoria)`",
		"",
		`**${e("info")} Alvo**`,
		alvo,
	];
	if (detalhes) linhas.push("", `**${e("motivo")} Detalhes**`, detalhes);
	if (resultado) linhas.push("", `**${e("protecao")} Resultado**`, resultado);

	const container = new ContainerBuilder()
		.setAccentColor(corLog(CORES_LOG[chave] || "neutro"))
		.addTextDisplayComponents((t) => t.setContent(`## ${guild.name} - ${sistema}`))
		.addSeparatorComponents((s) => s.setSpacing(SeparatorSpacingSize.Small))
		.addTextDisplayComponents((t) => t.setContent(`### ${titulo}\n${linhas.join("\n")}`))
		.addSeparatorComponents((s) => s.setSpacing(SeparatorSpacingSize.Small))
		.addTextDisplayComponents((t) => t.setContent(`-# <t:${Math.floor(Date.now() / 1000)}:F>`));
	await enviarLogSeAtivo(guild.client, guild, `protecao.${chave}`, container).catch((erro) =>
		console.error(`[${sistema.toUpperCase()}] Erro ao enviar log:`, erro.message)
	);
}

const PRAZO_REVERSAO_MS = 5000;

async function reverterComPrazo(guild, executar, { chave, executorId, alvo }) {
	const tarefa = Promise.resolve()
		.then(executar)
		.then(
			() => null,
			(erro) => erro
		);
	const r = await Promise.race([
		tarefa,
		new Promise((ok) => setTimeout(() => ok("pendente"), PRAZO_REVERSAO_MS)),
	]);
	if (r !== "pendente") return r ? `Falha ao reverter: ${r.message}` : "Revertido";
	tarefa.then((erro) =>
		registrar(guild, chave, {
			titulo: erro ? "Reversão atrasada falhou" : "Reversão atrasada concluída",
			executorId,
			alvo,
			resultado: erro
				? `Falha ao reverter: ${erro.message}`
				: "Voltou ao que era assim que o limite do Discord liberou.",
		}).catch(() => {})
	);
	return "Na fila: o Discord só deixa renomear 2 vezes a cada 10 minutos, então volta sozinho assim que liberar";
}

async function aoEditarCargo(_oldRole, newRole) {
	const recebidoEm = Date.now();
	const guild = newRole.guild;
	await emFila(newRole.id, async () => {
		const snap = snapCargos.get(newRole.id);
		if (!snap) {
			snapCargos.set(newRole.id, fotoCargo(newRole));
			return;
		}
		const atual = fotoCargo(newRole, snap.membros);
		snap.posicao = atual.posicao;
		const difs = CAMPOS_CARGO.filter((c) => !igual(snap[c], atual[c]));
		if (difs.length === 0) return;
		const aceitar = () => snapCargos.set(newRole.id, atual);

		const cfg = await obterConfigAntiNuke(guild.id);
		if (consumirMarcaBot(newRole.id) || !cfg?.ativo || !cfg.protecoes?.cargo_editar) return aceitar();
		const executorId = await acharExecutor(guild, {
			tipo: AuditLogEvent.RoleUpdate,
			alvoId: newRole.id,
			recebidoEm,
			edicao: true,
		});
		if (!executorId || (await ehIsento(guild, cfg, executorId, "cargo_editar"))) return aceitar();

		const punicao = await punir(guild, cfg, executorId, `Editou o cargo ${snap.nome}`);
		let resultado;
		if (!newRole.editable) {
			resultado = "Não revertido: o cargo está acima do bot";
			aceitar();
		} else {
			const opcoes =
				newRole.id === guild.id
					? { permissions: mascaraPermissoes(guild, snap.permissoes) }
					: opcoesCargo(guild, snap);
			resultado = await reverterComPrazo(guild, () => newRole.edit({ ...opcoes, reason: MOTIVO }), {
				chave: "cargo_revertido",
				executorId,
				alvo: `<@&${newRole.id}>`,
			});
		}
		contadores.revertidos++;
		await registrar(guild, "cargo_revertido", {
			titulo: "Edição de cargo revertida",
			executorId,
			alvo: `<@&${newRole.id}>`,
			detalhes: `Campos alterados: ${difs.map((d) => `\`${d}\``).join(", ")}`,
			resultado: `${resultado}${punicao ? ` · Punição: ${punicao}` : ""}`,
		});
	});
}

async function aoCriarCargo(role) {
	const recebidoEm = Date.now();
	const guild = role.guild;
	if (!snapCargos.has(role.id)) snapCargos.set(role.id, fotoCargo(role));
	if (role.managed) return;
	await emFila(role.id, async () => {
		const cfg = await obterConfigAntiNuke(guild.id);
		if (!cfg?.ativo || !cfg.protecoes?.cargo_criar) return;
		const executorId = await acharExecutor(guild, { tipo: AuditLogEvent.RoleCreate, alvoId: role.id, recebidoEm });
		if (!executorId || (await ehIsento(guild, cfg, executorId, "cargo_criar"))) return;
		let resultado = "Cargo apagado";
		marcarAcaoBot(role.id);
		await role.delete(MOTIVO).catch((erro) => {
			resultado = `Falha ao apagar: ${erro.message}`;
		});
		contadores.bloqueados++;
		const punicao = await punir(guild, cfg, executorId, `Criou o cargo ${role.name}`);
		await registrar(guild, "criacao_bloqueada", {
			titulo: "Cargo criado sem permissão",
			executorId,
			alvo: `\`${role.name}\``,
			resultado: `${resultado}${punicao ? ` · Punição: ${punicao}` : ""}`,
		});
	});
}

async function aoEditarCanal(_old, canal) {
	if (!protegivel(canal) || !guildAlvo(canal.guild)) return;
	const recebidoEm = Date.now();
	const guild = canal.guild;
	await emFila(canal.id, async () => {
		const snap = snapCanais.get(canal.id);
		if (!snap) {
			snapCanais.set(canal.id, fotoCanal(canal));
			return;
		}
		const atual = fotoCanal(canal);
		snap.posicao = atual.posicao;
		const parentSumiu = snap.parentId && !guild.channels.cache.has(snap.parentId);
		if (!parentSumiu) snap.parentId = atual.parentId;

		const difs = Object.keys(CAMPOS_CANAL).filter((c) => !igual(snap[c], atual[c]));
		const esperadas = overwritesValidas(guild, snap.overwrites);
		const difOw =
			chaveOverwrites(esperadas) !== chaveOverwrites(overwritesExistentes(guild, atual.overwrites));
		if (difs.length === 0 && !difOw) return;

		const aceitarCampos = () => {
			for (const c of difs) snap[c] = atual[c];
		};
		const aceitarOw = () => {
			snap.overwrites = atual.overwrites;
		};

		const cfg = await obterConfigAntiNuke(guild.id);
		const protegeCampos = difs.length > 0 && !!cfg?.ativo && !!cfg.protecoes?.canal_editar;
		const protegeOw = difOw && !!cfg?.ativo && !!cfg.protecoes?.canal_permissoes;
		if (consumirMarcaBot(canal.id) || (!protegeCampos && !protegeOw)) {
			aceitarCampos();
			aceitarOw();
			return;
		}

		const tipos = [];
		if (difs.length) tipos.push(AuditLogEvent.ChannelUpdate);
		if (difOw) {
			tipos.push(
				AuditLogEvent.ChannelOverwriteCreate,
				AuditLogEvent.ChannelOverwriteUpdate,
				AuditLogEvent.ChannelOverwriteDelete
			);
		}
		const executorId = await acharExecutor(guild, { tipo: tipos, alvoId: canal.id, recebidoEm, edicao: true });
		if (!executorId) {
			aceitarCampos();
			aceitarOw();
			return;
		}
		const podeCampos = !protegeCampos || (await ehIsento(guild, cfg, executorId, "canal_editar"));
		const podeOw = !protegeOw || (await ehIsento(guild, cfg, executorId, "canal_permissoes"));
		if (podeCampos) aceitarCampos();
		if (podeOw) aceitarOw();
		if (podeCampos && podeOw) return;

		const edicao = { reason: MOTIVO };
		const revertidos = [];
		if (!podeCampos) {
			for (const c of difs) edicao[CAMPOS_CANAL[c]] = snap[c];
			revertidos.push(...difs);
		}
		if (!podeOw) {
			edicao.permissionOverwrites = paraDiscord(esperadas);
			revertidos.push("permissões");
		}
		const punicao = await punir(guild, cfg, executorId, `Editou o canal #${snap.nome}`);
		const resultado = await reverterComPrazo(guild, () => canal.edit(edicao), {
			chave: "canal_revertido",
			executorId,
			alvo: `<#${canal.id}>`,
		});
		contadores.revertidos++;
		await registrar(guild, "canal_revertido", {
			titulo: podeCampos ? "Permissões de canal revertidas" : "Edição de canal revertida",
			executorId,
			alvo: `<#${canal.id}>`,
			detalhes: `Revertido: ${revertidos.map((d) => `\`${d}\``).join(", ")}`,
			resultado: `${resultado}${punicao ? ` · Punição: ${punicao}` : ""}`,
		});
	});
}

async function aoCriarCanal(canal) {
	if (!protegivel(canal) || !guildAlvo(canal.guild)) return;
	const recebidoEm = Date.now();
	const guild = canal.guild;
	if (!snapCanais.has(canal.id)) snapCanais.set(canal.id, fotoCanal(canal));
	await emFila(canal.id, async () => {
		const cfg = await obterConfigAntiNuke(guild.id);
		if (!cfg?.ativo || !cfg.protecoes?.canal_criar) return;
		const executorId = await acharExecutor(guild, {
			tipo: AuditLogEvent.ChannelCreate,
			alvoId: canal.id,
			recebidoEm,
		});
		if (!executorId || (await ehIsento(guild, cfg, executorId, "canal_criar"))) return;
		let resultado = "Canal apagado";
		marcarAcaoBot(canal.id);
		await canal.delete(MOTIVO).catch((erro) => {
			resultado = `Falha ao apagar: ${erro.message}`;
		});
		contadores.bloqueados++;
		const punicao = await punir(guild, cfg, executorId, `Criou o canal #${canal.name}`);
		await registrar(guild, "criacao_bloqueada", {
			titulo: "Canal criado sem permissão",
			executorId,
			alvo: `\`#${canal.name}\``,
			resultado: `${resultado}${punicao ? ` · Punição: ${punicao}` : ""}`,
		});
	});
}

async function aoCriarFigurinha(sticker) {
	const guild = sticker.guild;
	if (!guildAlvo(guild)) return;
	const recebidoEm = Date.now();
	const cfg = await obterConfigAntiNuke(guild.id);
	if (!cfg?.ativo || !cfg.protecoes?.figurinha_criar) return;

	let executorId = sticker.user?.id || (await sticker.fetchUser().catch(() => null))?.id || null;
	if (!executorId) {
		executorId = await acharExecutor(guild, { tipo: AuditLogEvent.StickerCreate, alvoId: sticker.id, recebidoEm });
	}
	if (executorId && (await ehIsento(guild, cfg, executorId, "figurinha_criar"))) return;

	let resultado = "Figurinha apagada";
	await sticker.delete(MOTIVO).catch((erro) => {
		resultado = `Falha ao apagar: ${erro.message}`;
	});
	contadores.bloqueados++;
	const punicao = executorId ? await punir(guild, cfg, executorId, `Criou a figurinha ${sticker.name}`) : null;
	await registrar(guild, "criacao_bloqueada", {
		titulo: "Figurinha criada sem permissão",
		executorId,
		alvo: `\`${sticker.name}\``,
		resultado: `${resultado}${punicao ? ` · Punição: ${punicao}` : ""}`,
	});
}

function estadoAntiNuke() {
	const resumo = snapshot.resumoSnapshot();
	return {
		pronto: resumo.pronto,
		carregado_em: resumo.carregado_em,
		cargos_monitorados: resumo.cargos,
		canais_monitorados: resumo.canais + resumo.categorias,
		contadores: { ...contadores },
		historico: historico.slice(0, MAX_HISTORICO),
	};
}

let iniciado = false;
const seguro = (fn) => (...args) => {
	if (!snapshot.estado.pronto) return;
	Promise.resolve()
		.then(() => fn(...args))
		.catch((erro) => console.error("[ANTI-NUKE] Erro:", erro));
};

module.exports = {
	name: Events.ClientReady,
	once: true,
	estadoAntiNuke,
	ehIsento,
	acharExecutor,
	punir,
	registrar,
	async execute(client) {
		if (iniciado) return;
		iniciado = true;
		const guild = client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!guild) return;

		client.on(Events.GuildRoleCreate, seguro((role) => guildAlvo(role.guild) && aoCriarCargo(role)));
		client.on(Events.GuildRoleUpdate, seguro((o, n) => guildAlvo(n.guild) && aoEditarCargo(o, n)));
		client.on(Events.ChannelCreate, seguro(aoCriarCanal));
		client.on(Events.ChannelUpdate, seguro(aoEditarCanal));
		client.on(Events.GuildStickerCreate, (sticker) =>
			aoCriarFigurinha(sticker).catch((erro) => console.error("[ANTI-NUKE] Erro (figurinha):", erro))
		);

		await snapshot.garantirSnapshot(client, guild);
	},
};
