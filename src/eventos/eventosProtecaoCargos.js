const {
	Events,
	AuditLogEvent,
	EmbedBuilder,
	ContainerBuilder,
	TextDisplayBuilder,
	SeparatorBuilder,
	SeparatorSpacingSize,
	MessageFlags,
} = require("discord.js");
const cacheManager = require("../utils/cache");
const { corLog } = require("../utils/coresLog");
const { ehWhitelistGlobal } = require("../utils/whitelistGlobal");
const { protecaocargosavisos } = require("../database/models/protecaocargosavisos");
const { minutosParaExpirar, duracao, expirou } = require("../utils/tempoAvisos");
require("../utils/functions");

const violacoesRecentes = new Map();
const logsEnviados = new Set();

const corDefault = 0xffffff;

const convertHexToNumber = (hexString) => {
	if (!hexString) return corDefault;
	const cleanHex = hexString.replace("#", "");
	return Number.parseInt(cleanHex, 16);
};

const pegarCorEmbed = async (client) => {
	return await cacheManager.getEmbedColor();
};

async function verificarProtecaoCargos(
	client,
	guild,
	targetMemberId,
	cargosAdicionados,
	executor,
	executorMember,
	cfg
) {
	try {
		if (executor.id === client.user.id) {
			return null;
		}

		const devs = process.env.DEVS
			? process.env.DEVS.split(",").map((id) => id.trim())
			: [];
		if (devs.includes(executor.id)) {
			return null;
		}
		if ((cfg.isentos || []).includes(executor.id)) {
			return null;
		}
		if (await ehWhitelistGlobal(guild, executor.id, "protecao_cargos")) {
			return null;
		}

		const cargosProtegidosAdicionados = cargosAdicionados.filter((cargoID) =>
			cfg.cargos_protegidos.includes(cargoID)
		);
		if (cargosProtegidosAdicionados.length === 0) return null;
		const cargosAdmin = cfg.cargos_admin || [];
		const temCargoAdmin = executorMember.roles.cache.some((role) =>
			cargosAdmin.includes(role.id)
		);
		if (temCargoAdmin) {
			return null;
		}
		const cargosParaRemover = [];
		const violacoes = [];
		for (const cargoID of cargosProtegidosAdicionados) {
			const cargoObj = guild.roles.cache.get(cargoID);
			const configsDoExecutor = cfg.cargos_configurados.filter((config) =>
				executorMember.roles.cache.has(config.cargoID)
			);
			const temPermissao = configsDoExecutor.some(
				(config) =>
					config.pode_adicionar?.includes(cargoID)
			);
			if (!temPermissao) {
				cargosParaRemover.push(cargoID);
				violacoes.push({
					cargo: cargoObj?.name || cargoID,
					cargoID: cargoID,
				});
			}
		}
		if (cargosParaRemover.length === 0) return null;
		return { cargosParaRemover, violacoes, executor };
	} catch (error) {
		console.error("[PROTECAO-CARGOS] Erro ao verificar proteção:", error);
		return null;
	}
}
async function enviarLog(
	client,
	guild,
	cfg,
	executor,
	targetMember,
	violacoes,
	cargosRemovidos,
	detectadoVia,
	punicao = null
) {
	if (!cfg.canal_logs) return;
	const canalLog = guild.channels.cache.get(cfg.canal_logs);
	if (!canalLog || !canalLog.isTextBased()) return;

	const logKey = `${executor.id}-${targetMember.id}-${cargosRemovidos.join(",")}-${Date.now()}`;
	const logKeyBase = `${executor.id}-${targetMember.id}-${cargosRemovidos.join(",")}`;

	const agora = Date.now();
	const logsRecentes = Array.from(logsEnviados).filter(
		(key) =>
			key.startsWith(logKeyBase) &&
			agora - Number.parseInt(key.split("-").pop()) < 30000
	);

	if (logsRecentes.length > 0) {
		console.log("[PROTECAO-CARGOS] Log duplicada evitada:", logKeyBase);
		return;
	}

	logsEnviados.add(logKey);

	const logsAntigos = Array.from(logsEnviados).filter(
		(key) => agora - Number.parseInt(key.split("-").pop()) > 300000
	);
	for (const key of logsAntigos) logsEnviados.delete(key);

	try {
		const container = new ContainerBuilder()
			.setAccentColor(corLog("removeu"))
			.addTextDisplayComponents((textDisplay) =>
				textDisplay.setContent(`## ${guild.name} - Proteção de Cargos`)
			)
			.addSeparatorComponents((separator) =>
				separator.setSpacing(SeparatorSpacingSize.Small)
			)
			.addTextDisplayComponents((textDisplay) =>
				textDisplay.setContent(
					[
						`**${emoji("staff")} Executor**`,
						`${executor}`,
						`\`${executor.username}\``,
						"",
						`**${emoji("users")} Membro**`,
						`${targetMember}`,
						`\`${targetMember.user.username}\``,
						"",
						`**${emoji("motivo")} Motivo:**`,
						"`Usuário não tem permissão para adicionar o(s) cargo(s)`",
					].join("\n")
				)
			)
			.addSeparatorComponents((separator) =>
				separator.setSpacing(SeparatorSpacingSize.Small)
			)
			.addTextDisplayComponents((textDisplay) =>
				textDisplay.setContent(
					`**${emoji("protecao")} Cargos Protegidos**\n` +
						`${violacoes.map((v) => `<@&${v.cargoID}>`).join(", ") || "Nenhum"}`
				)
			)
			.addSeparatorComponents((separator) =>
				separator.setSpacing(SeparatorSpacingSize.Small)
			);
		if (punicao) {
			container
				.addTextDisplayComponents((textDisplay) =>
					textDisplay.setContent(`**${emoji("alerta")} Avisos**\n${punicao}`)
				)
				.addSeparatorComponents((separator) =>
					separator.setSpacing(SeparatorSpacingSize.Small)
				);
		}
		container.addTextDisplayComponents((textDisplay) =>
			textDisplay.setContent(`-# ${emoji("info")} Detectado via: ${detectadoVia}`)
		);

		await canalLog.send({
			components: [container],
			flags: MessageFlags.IsComponentsV2,
			allowedMentions: { parse: [] },
		});
	} catch (err) {
		console.error("[PROTECAO-CARGOS] Erro ao enviar log:", err);
	}
}

async function registrarAviso(guildID, userID, avisosCfg) {
	const maximo = Math.max(1, Number(avisosCfg.maximo) || 3);
	const expiraMin = minutosParaExpirar(avisosCfg);
	const agora = new Date();
	const atual = await protecaocargosavisos.findOne({ guildID, userID }).lean();
	const avisos = !atual || expirou(atual.ultimo_aviso, expiraMin, agora.getTime()) ? 1 : (atual.avisos || 0) + 1;
	await protecaocargosavisos.updateOne(
		{ guildID, userID },
		{ $set: { avisos, ultimo_aviso: agora } },
		{ upsert: true }
	);
	return { avisos, maximo, expiraMin, estourou: avisos > maximo };
}

async function avisarPorDM(executor, guild, targetMember, violacoes, aviso) {
	const cargos = violacoes.map((v) => `**${v.cargo}**`).join(", ") || "um cargo protegido";
	const plural = violacoes.length > 1;
	const linhas = aviso.estourou
		? [
				`${emoji("erro")} Você deu ${plural ? "os cargos" : "o cargo"} ${cargos} para ${targetMember} em **${guild.name}** sem ter permissão de novo.`,
				`Você passou de **${aviso.maximo}** ${aviso.maximo === 1 ? "aviso" : "avisos"} e perdeu seus cargos.`,
			]
		: [
				`${emoji("alerta")} Você deu ${plural ? "os cargos" : "o cargo"} ${cargos} para ${targetMember} em **${guild.name}** sem ter permissão, e ${plural ? "eles foram removidos" : "ele foi removido"}.`,
				aviso.avisos >= aviso.maximo
					? `Aviso **${aviso.avisos}/${aviso.maximo}**. Este é o seu último aviso: no próximo, você perde seus cargos.`
					: `Aviso **${aviso.avisos}/${aviso.maximo}**. Se passar de ${aviso.maximo} avisos, você perde seus cargos.`,
				...(aviso.expiraMin > 0 ? [`Os avisos zeram após ${duracao(aviso.expiraMin)} sem novos erros.`] : []),
			];
	const container = new ContainerBuilder()
		.setAccentColor(corLog(aviso.estourou ? "punicao" : "atualizacao"))
		.addTextDisplayComponents((textDisplay) =>
			textDisplay.setContent(linhas.map((linha) => `-# ${linha}`).join("\n"))
		);
	await executor
		.send({ components: [container], flags: MessageFlags.IsComponentsV2 })
		.catch(() => {});
}

async function removerCargosAutor(guild, cfg, executorMember) {
	const modo = cfg.punicao_cargos?.modo === "selecionados" ? "selecionados" : "todos_exceto";
	const lista = new Set(cfg.punicao_cargos?.cargos || []);
	const cargos = executorMember.roles.cache
		.filter((role) => role.id !== guild.id && !role.managed && role.editable)
		.filter((role) => (modo === "selecionados" ? lista.has(role.id) : !lista.has(role.id)))
		.map((role) => role.id);
	if (cargos.length === 0) return;
	await executorMember.roles
		.remove(cargos, "[PROTEÇÃO DE CARGOS] Tentou adicionar cargo sem permissão")
		.catch((err) => {
			console.error("[PROTECAO-CARGOS] Erro ao remover cargos do autor:", err);
		});
}

async function tratarViolacao(
	guild,
	cfg,
	executor,
	executorMember,
	targetMember,
	cargosAindaPresentes,
	violacoes,
	detectadoVia
) {
	await targetMember.roles
		.remove(cargosAindaPresentes, `[PROTEÇÃO DE CARGOS] ${executor.tag} não tem permissão`)
		.catch((err) => {
			console.error("[PROTECAO-CARGOS] Erro ao remover cargo:", err);
		});

	const agora = Date.now();
	for (const [chave, quando] of violacoesRecentes) {
		if (agora - quando > 10000) violacoesRecentes.delete(chave);
	}
	const chave = `${guild.id}-${executor.id}-${targetMember.id}-${[...cargosAindaPresentes].sort().join(",")}`;
	if (violacoesRecentes.has(chave)) return;
	violacoesRecentes.set(chave, agora);

	const violacoesFiltradas = violacoes.filter((violacao) =>
		cargosAindaPresentes.includes(violacao.cargoID)
	);

	let punicao = null;
	if (cfg.remover_cargos_autor && executorMember) {
		if (cfg.avisos?.ativo !== false) {
			const aviso = await registrarAviso(guild.id, executor.id, cfg.avisos || {}).catch((err) => {
				console.error("[PROTECAO-CARGOS] Erro ao registrar aviso:", err);
				return null;
			});
			if (aviso?.estourou) {
				await removerCargosAutor(guild, cfg, executorMember);
				await protecaocargosavisos
					.updateOne({ guildID: guild.id, userID: executor.id }, { $set: { avisos: 0 } })
					.catch(() => {});
				punicao = `Passou de ${aviso.maximo} ${aviso.maximo === 1 ? "aviso" : "avisos"}: cargos do executor removidos.`;
			} else if (aviso) {
				punicao = `Aviso ${aviso.avisos}/${aviso.maximo} enviado por DM.`;
			}
			if (aviso) await avisarPorDM(executor, guild, targetMember, violacoesFiltradas, aviso);
		} else {
			await removerCargosAutor(guild, cfg, executorMember);
			punicao = "Cargos do executor removidos.";
		}
	}

	await enviarLog(
		guild.client,
		guild,
		cfg,
		executor,
		targetMember,
		violacoesFiltradas,
		cargosAindaPresentes,
		detectadoVia,
		punicao
	);
}

const IDADE_MAXIMA_ENTRADA_MS = 2 * 60 * 1000;

async function processarEntradaAuditoria(client, entry, guild) {
	if (entry.action !== AuditLogEvent.MemberRoleUpdate) return;
	if (!guild || guild.id !== process.env.ID_SERVIDOR) return;
	if (Date.now() - entry.createdTimestamp > IDADE_MAXIMA_ENTRADA_MS) return;
	if (!entry.executorId || !entry.targetId) return;

	const cargosAdicionados = (entry.changes || [])
		.filter((change) => change.key === "$add" && Array.isArray(change.new))
		.flatMap((change) => change.new.map((role) => role.id));
	if (cargosAdicionados.length === 0) return;

	const cfg = await client.database.protecaocargosconfig.findOne({ guildID: guild.id });
	if (!cfg?.ativo || !cfg.cargos_protegidos?.length) return;
	if (!cargosAdicionados.some((id) => cfg.cargos_protegidos.includes(id))) return;

	const executorMember = await guild.members.fetch(entry.executorId).catch(() => null);
	if (!executorMember) return;
	const executor = executorMember.user;

	const resultado = await verificarProtecaoCargos(
		client,
		guild,
		entry.targetId,
		cargosAdicionados,
		executor,
		executorMember,
		cfg
	);
	if (!resultado) return;
	const { cargosParaRemover, violacoes } = resultado;

	let targetMember = await guild.members.fetch(entry.targetId).catch(() => null);
	if (!targetMember) return;
	if (!cargosParaRemover.every((id) => targetMember.roles.cache.has(id))) {
		targetMember =
			(await guild.members.fetch({ user: entry.targetId, force: true }).catch(() => null)) ||
			targetMember;
	}
	const cargosAindaPresentes = cargosParaRemover.filter((id) =>
		targetMember.roles.cache.has(id)
	);
	if (cargosAindaPresentes.length === 0) return;

	await tratarViolacao(
		guild,
		cfg,
		executor,
		executorMember,
		targetMember,
		cargosAindaPresentes,
		violacoes,
		"Registro de Auditoria"
	);
}

module.exports = {
	name: "clientReady",
	once: true,
	async execute(client) {
		client.on(Events.GuildAuditLogEntryCreate, (entry, guild) => {
			processarEntradaAuditoria(client, entry, guild).catch((error) => {
				console.error("[PROTECAO-CARGOS] Erro ao processar proteção de cargos:", error);
			});
		});
	},
};
