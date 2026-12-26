const { Events, AuditLogEvent, ContainerBuilder, SeparatorSpacingSize, MessageFlags } = require("discord.js");
const { buscarEntrada } = require("../utils/auditoria");
const { corLog } = require("../utils/coresLog");
const { bans } = require("../database/models/banconfig");
const { obterLimites, verificarLimite } = require("../utils/limiteBans");
const { enviarLogSeAtivo } = require("./eventosLogs");
require("../utils/functions");

const e = (nome) => (typeof emoji === "function" ? emoji(nome) || "" : "");

async function punirExcesso(guild, doc, membro, motivo) {
	const tipo = doc.punicao_excesso?.tipo || "nenhuma";
	if (tipo === "nenhuma") return null;
	try {
		if (tipo === "remover_cargos") {
			const cargos = membro.roles.cache.filter((r) => r.id !== guild.id && !r.managed && r.editable).map((r) => r.id);
			if (cargos.length) await membro.roles.remove(cargos, motivo);
			return `Cargos removidos (${cargos.length})`;
		}
		if (tipo === "castigo") {
			const minutos = Math.min(40320, Math.max(1, Number(doc.punicao_excesso.castigo_minutos) || 60));
			await membro.timeout(minutos * 60 * 1000, motivo);
			return `Castigo (${minutos} min)`;
		}
	} catch (erro) {
		return `Falhou: ${erro.message}`;
	}
	return null;
}

async function aoBanir(client, ban) {
	const guild = ban.guild;
	if (guild.id !== process.env.ID_SERVIDOR) return;
	const entrada = await buscarEntrada(guild, {
		tipo: AuditLogEvent.MemberBanAdd,
		alvoId: ban.user.id,
		janelaMs: 30 * 1000,
		esperarMs: 6000,
	});
	const executorId = entrada?.executorId;
	if (!executorId || executorId === client.user.id) return;
	const executor = await guild.members.fetch(executorId).catch(() => null);
	if (!executor || executor.user.bot) return;

	const doc = await obterLimites(guild.id);
	if (doc.bans_manuais?.contar === false) return;
	const motivo = (entrada.reason || "Ban feito pelo Discord").slice(0, 500);
	const situacao = await verificarLimite(executor);

	if (situacao.pode || doc.bans_manuais?.bloquear === false) {
		await bans.create({ guildID: guild.id, executorID: executorId, membroID: ban.user.id, motivo, origem: "discord" });
		return;
	}

	const porque =
		situacao.motivo === "sem_cargo"
			? "não tem cargo com permissão de banir"
			: `passou do limite de ${situacao.limite} bans do ciclo`;
	await bans.create({
		guildID: guild.id,
		executorID: executorId,
		membroID: ban.user.id,
		motivo,
		origem: "discord",
		desfeito: true,
		data_unban: new Date(),
		desbanido_por: client.user.id,
	});
	let resultado = "Ban desfeito";
	await guild.bans.remove(ban.user.id, `[LIMITE DE BANS] ${executor.user.username} ${porque}`).catch((erro) => {
		resultado = `Não deu para desfazer o ban: ${erro.message}`;
	});
	const punicao = await punirExcesso(guild, doc, executor, `[LIMITE DE BANS] Tentou banir: ${porque}`);

	await executor
		.send({
			components: [
				new ContainerBuilder()
					.setAccentColor(corLog("punicao"))
					.addTextDisplayComponents((t) =>
						t.setContent(
							`-# ${e("erro")} Seu ban em **${ban.user.username}** no servidor **${guild.name}** foi desfeito: você ${porque}.${
								situacao.renova_em ? ` Seu limite renova <t:${Math.floor(situacao.renova_em / 1000)}:R>.` : ""
							}`
						)
					),
			],
			flags: MessageFlags.IsComponentsV2,
		})
		.catch(() => {});

	const container = new ContainerBuilder()
		.setAccentColor(corLog("punicao"))
		.addTextDisplayComponents((t) => t.setContent(`## ${guild.name} - Limite de Bans`))
		.addSeparatorComponents((s) => s.setSpacing(SeparatorSpacingSize.Small))
		.addTextDisplayComponents((t) =>
			t.setContent(
				[
					"### Ban bloqueado",
					`**${e("staff")} Staff**\n<@${executorId}>\n\`${executor.user.username}\``,
					"",
					`**${e("users")} Membro**\n<@${ban.user.id}>\n\`${ban.user.username}\``,
					"",
					`**${e("motivo")} Por quê**\n${porque[0].toUpperCase()}${porque.slice(1)}${
						situacao.limite !== null ? ` (${situacao.usados}/${situacao.limite})` : ""
					}`,
					"",
					`**${e("protecao")} Resultado**\n${resultado}${punicao ? ` · Punição: ${punicao}` : ""}`,
				].join("\n")
			)
		)
		.addSeparatorComponents((s) => s.setSpacing(SeparatorSpacingSize.Small))
		.addTextDisplayComponents((t) => t.setContent(`-# <t:${Math.floor(Date.now() / 1000)}:F>`));
	await enviarLogSeAtivo(client, guild, "protecao.limite_bans", container).catch(() => {});
}

async function aoDesbanir(client, ban) {
	const guild = ban.guild;
	if (guild.id !== process.env.ID_SERVIDOR) return;
	const entrada = await buscarEntrada(guild, {
		tipo: AuditLogEvent.MemberBanRemove,
		alvoId: ban.user.id,
		janelaMs: 30 * 1000,
		esperarMs: 6000,
	});
	if (!entrada?.executorId || entrada.executorId === client.user.id) return;
	await bans.findOneAndUpdate(
		{ guildID: guild.id, membroID: ban.user.id, data_unban: null },
		{ $set: { data_unban: new Date(), desbanido_por: entrada.executorId } },
		{ sort: { data: -1 } }
	);
}

let iniciado = false;

module.exports = {
	name: Events.ClientReady,
	once: true,
	async execute(client) {
		if (iniciado) return;
		iniciado = true;
		client.on(Events.GuildBanAdd, (ban) =>
			aoBanir(client, ban).catch((erro) => console.error("[LIMITE-BANS] Erro no ban:", erro))
		);
		client.on(Events.GuildBanRemove, (ban) =>
			aoDesbanir(client, ban).catch((erro) => console.error("[LIMITE-BANS] Erro no desban:", erro))
		);
	},
};
