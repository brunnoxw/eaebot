const { Events, AuditLogEvent, ContainerBuilder, SeparatorSpacingSize } = require("discord.js");
const { corLog } = require("../utils/coresLog");
const { acoesmassaconfig } = require("../database/models/acoesmassaconfig");
const { enviarLogSeAtivo } = require("./eventosLogs");
const { ehWhitelistGlobal } = require("../utils/whitelistGlobal");
require("../utils/functions");

const TTL_CONFIG_MS = 60 * 1000;
const BLOQUEIO_MS = 60 * 1000;
const MAX_HISTORICO = 30;
const NOMES = { ban: "Ban em massa", kick: "Kick em massa", castigo: "Castigo em massa" };

let cacheConfig = null;
const registros = new Map();
const bloqueados = new Map();
const punidos = new Map();
const historico = [];

const e = (nome) => (typeof emoji === "function" ? emoji(nome) || "" : "");

async function obterConfig(guildID) {
	if (cacheConfig && cacheConfig.expira > Date.now() && cacheConfig.config?.guildID === guildID) return cacheConfig.config;
	const config = await acoesmassaconfig.findOne({ guildID }).lean();
	cacheConfig = { config, expira: Date.now() + TTL_CONFIG_MS };
	return config;
}
const invalidarConfig = () => {
	cacheConfig = null;
};

function tipoDaEntrada(entry) {
	if (entry.action === AuditLogEvent.MemberBanAdd) return "ban";
	if (entry.action === AuditLogEvent.MemberKick) return "kick";
	if (entry.action === AuditLogEvent.MemberUpdate) {
		const c = (entry.changes || []).find((x) => x.key === "communication_disabled_until");
		if (c?.new && !c.old) return "castigo";
	}
	return null;
}

async function ehIsento(guild, cfg, userId) {
	if (userId === guild.client.user.id || userId === guild.ownerId) return true;
	if (await ehWhitelistGlobal(guild, userId, "acoes_massa")) return true;
	if ((cfg.whitelist?.usuarios || []).includes(userId)) return true;
	const cargos = cfg.whitelist?.cargos || [];
	if (!cargos.length) return false;
	const membro = guild.members.cache.get(userId) || (await guild.members.fetch(userId).catch(() => null));
	return !!membro && cargos.some((id) => membro.roles.cache.has(id));
}

async function desfazer(guild, tipo, alvos) {
	let feitos = 0;
	for (const alvo of alvos) {
		try {
			if (tipo === "ban") {
				await guild.bans.remove(alvo, "[AÇÕES EM MASSA] Ban desfeito");
				feitos++;
			} else if (tipo === "castigo") {
				const m = await guild.members.fetch(alvo).catch(() => null);
				if (m) {
					await m.timeout(null, "[AÇÕES EM MASSA] Castigo desfeito");
					feitos++;
				}
			}
		} catch {}
	}
	return feitos;
}

async function punir(guild, cfg, userId, tipo) {
	const ultimo = punidos.get(userId);
	if (ultimo && Date.now() - ultimo < BLOQUEIO_MS) return "Já punido há instantes";
	punidos.set(userId, Date.now());
	const t = cfg.punicao?.tipo || "remover_cargos";
	if (t === "nenhuma") return "Nenhuma";
	const razao = `[AÇÕES EM MASSA] ${NOMES[tipo]}`;
	const membro = await guild.members.fetch(userId).catch(() => null);
	try {
		if (!membro) {
			if (t !== "banir") return "Autor não está mais no servidor";
			await guild.bans.create(userId, { reason: razao });
			return "Banido";
		}
		if (t === "remover_cargos") {
			const cargos = membro.roles.cache.filter((r) => r.id !== guild.id && !r.managed && r.editable).map((r) => r.id);
			if (cargos.length) await membro.roles.remove(cargos, razao);
			return `Cargos removidos (${cargos.length})`;
		}
		if (t === "castigo") {
			const minutos = Math.min(40320, Math.max(1, Number(cfg.punicao.castigo_minutos) || 60));
			await membro.timeout(minutos * 60 * 1000, razao);
			return `Castigo (${minutos} min)`;
		}
		if (t === "expulsar") {
			await membro.kick(razao);
			return "Expulso";
		}
		if (t === "banir") {
			await membro.ban({ reason: razao });
			return "Banido";
		}
	} catch (erro) {
		return `Falhou: ${erro.message}`;
	}
	return null;
}

async function registrarLog(guild, dados) {
	historico.unshift({ quando: new Date().toISOString(), ...dados });
	historico.length = Math.min(historico.length, MAX_HISTORICO);
	const container = new ContainerBuilder()
		.setAccentColor(corLog("punicao"))
		.addTextDisplayComponents((t) => t.setContent(`## ${guild.name} - Ações em Massa`))
		.addSeparatorComponents((s) => s.setSpacing(SeparatorSpacingSize.Small))
		.addTextDisplayComponents((t) =>
			t.setContent(
				[
					`### ${NOMES[dados.tipo]} detectado`,
					`**${e("staff")} Autor**\n<@${dados.executorId}>\n\`${dados.executorId}\``,
					"",
					`**${e("info")} O que fez**\n${dados.quantidade} ${dados.tipo === "ban" ? "ban(s)" : dados.tipo === "kick" ? "kick(s)" : "castigo(s)"} em ${dados.janela}s`,
					"",
					`**${e("protecao")} Resultado**\n${dados.resultado}`,
				].join("\n")
			)
		)
		.addSeparatorComponents((s) => s.setSpacing(SeparatorSpacingSize.Small))
		.addTextDisplayComponents((t) => t.setContent(`-# <t:${Math.floor(Date.now() / 1000)}:F>`));
	await enviarLogSeAtivo(guild.client, guild, "protecao.acoes_em_massa", container).catch(() => {});
}

async function aoRegistrarAuditoria(client, entry, guild) {
	if (!guild || guild.id !== process.env.ID_SERVIDOR) return;
	const tipo = tipoDaEntrada(entry);
	if (!tipo || !entry.executorId || !entry.targetId) return;
	const cfg = await obterConfig(guild.id);
	if (!cfg?.ativo || cfg[tipo]?.ativo === false) return;
	if (await ehIsento(guild, cfg, entry.executorId)) return;

	const chave = `${entry.executorId}:${tipo}`;
	const regra = cfg[tipo];
	const desfazerAtivo = tipo !== "kick" && regra.desfazer !== false;

	if ((bloqueados.get(chave) || 0) > Date.now()) {
		if (desfazerAtivo) await desfazer(guild, tipo, [entry.targetId]);
		return;
	}

	const agora = Date.now();
	const janelaMs = Math.max(5, Number(regra.janela_segundos) || 10) * 1000;
	const lista = (registros.get(chave) || []).filter((r) => agora - r.t <= janelaMs);
	lista.push({ alvo: entry.targetId, t: agora });
	registros.set(chave, lista);
	if (lista.length < Math.max(1, Number(regra.limite) || 5)) return;

	registros.delete(chave);
	bloqueados.set(chave, agora + BLOQUEIO_MS);
	const punicao = await punir(guild, cfg, entry.executorId, tipo);
	const desfeitos = desfazerAtivo ? await desfazer(guild, tipo, lista.map((r) => r.alvo)) : 0;
	const partes = [`Punição: ${punicao}`];
	if (tipo === "kick") partes.push("Kick não tem como desfazer");
	else if (desfazerAtivo) partes.push(`${desfeitos} de ${lista.length} desfeito(s)`);
	await registrarLog(guild, {
		tipo,
		executorId: entry.executorId,
		quantidade: lista.length,
		janela: Math.round(janelaMs / 1000),
		resultado: partes.join(" · "),
	});
}

setInterval(() => {
	const agora = Date.now();
	for (const [k, ate] of bloqueados) if (ate <= agora) bloqueados.delete(k);
	for (const [k, quando] of punidos) if (agora - quando > BLOQUEIO_MS) punidos.delete(k);
	for (const [k, lista] of registros) if (!lista.length || agora - lista[lista.length - 1].t > 3600 * 1000) registros.delete(k);
}, 60 * 1000).unref?.();

let iniciado = false;

module.exports = {
	name: Events.ClientReady,
	once: true,
	invalidarConfig,
	historicoAcoesMassa: () => historico.slice(),
	async execute(client) {
		if (iniciado) return;
		iniciado = true;
		client.on(Events.GuildAuditLogEntryCreate, (entry, guild) =>
			aoRegistrarAuditoria(client, entry, guild).catch((erro) => console.error("[AÇÕES EM MASSA] Erro:", erro))
		);
	},
};
