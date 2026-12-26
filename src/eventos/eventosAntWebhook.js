const { Events, AuditLogEvent } = require("discord.js");
const { buscarEntrada } = require("../utils/auditoria");
const { ehWhitelistGlobal } = require("../utils/whitelistGlobal");
module.exports = {
	name: Events.WebhooksUpdate,
	async execute(client, channel) {
		if (!channel.guild) return;
		await new Promise((resolve) => setTimeout(resolve, 1000));
		let servidor = await client.database.servidor.findOne({
			guildID: channel.guild.id,
		});
		if (!servidor) {
			servidor = new client.database.servidor({
				guildID: channel.guild.id,
				protecao: {
					anti_webhook: {
						ativo: false,
						permissoes: {
							cargos_permitidos: [],
							usuarios_permitidos: [],
						},
					},
				},
			});
			await servidor.save();
		}
		if (!servidor?.protecao?.anti_webhook?.ativo) return;
		const entry = await buscarEntrada(channel.guild, {
			tipo: [AuditLogEvent.WebhookCreate, AuditLogEvent.WebhookUpdate],
			janelaMs: 5000,
		}).catch(() => null);
		const actionType = entry?.action === AuditLogEvent.WebhookCreate ? "create" : "update";
		if (!entry || Date.now() - entry.createdTimestamp > 5000) return;
		const { executor } = entry;
		if (!executor || executor.bot || executor.id === client.user.id) return;
		const { cargos_permitidos, usuarios_permitidos } =
			servidor.protecao.anti_webhook.permissoes;
		const membro = await channel.guild.members
			.fetch(executor.id)
			.catch(() => null);
		if (!membro) return;
		const temPermissao =
			membro.roles.cache.some((role) => cargos_permitidos.includes(role.id)) ||
			usuarios_permitidos.includes(executor.id) ||
			(await ehWhitelistGlobal(channel.guild, executor.id, "protecao_servidor"));
		if (temPermissao) return;
		let membroKickado = false;
		if (membro.kickable) {
			membroKickado = await membro
				.kick(
					`[Anti-Webhook] ${actionType === "create" ? "Criação" : "Edição"} não autorizada.`
				)
				.then(() => true)
				.catch(() => false);
		}
		if (actionType === "create") {
			const webhooks = await channel.guild.fetchWebhooks().catch(() => null);
			if (webhooks) {
				const webhook = webhooks.find((w) => w.id === entry.targetId);
				if (webhook) {
					const webhookDeletado = await webhook.delete().catch(() => false);
					if (!webhookDeletado) {
						console.error(
							`[Anti-Webhook] Falha ao deletar webhook criado por ${executor.tag} (${executor.id})`
						);
					} else {
						console.log(
							`[Anti-Webhook] Webhook deletado com sucesso! Criado por ${executor.tag} (${executor.id})`
						);
					}
				}
			}
		} else if (actionType === "update") {
			let webhookRevertido = false;
			const webhooks = await channel.guild.fetchWebhooks().catch(() => null);
			if (webhooks) {
				const webhook = webhooks.find((w) => w.id === entry.targetId);
				if (webhook && entry.changes) {
					const updates = {};
					for (const change of entry.changes) {
						console.log(
							`[Anti-Webhook Debug] Mudança detectada - Key: ${change.key}, Old: ${change.old}, New: ${change.new}`
						);
						if (change.key === "name" && change.old !== undefined) {
							updates.name = change.old;
						}
						if (change.key === "avatar") {
							updates.avatar = change.old;
							console.log(
								`[Anti-Webhook Debug] Avatar antigo: ${change.old}, Avatar novo: ${change.new}`
							);
						}
						if (change.key === "channel_id" && change.old) {
							const canalAntigo = await channel.guild.channels
								.fetch(change.old)
								.catch(() => null);
							if (canalAntigo) updates.channel = canalAntigo;
						}
					}
					console.log(
						"[Anti-Webhook Debug] Updates a serem aplicados:",
						updates
					);
					if (Object.keys(updates).length > 0) {
						webhookRevertido = await webhook.edit(updates).catch((err) => {
							console.error(
								"[Anti-Webhook Debug] Erro ao editar webhook:",
								err
							);
							return false;
						});
						if (webhookRevertido) {
							console.log(
								`[Anti-Webhook] Webhook revertido com sucesso! Editado por ${executor.tag} (${executor.id})`
							);
						}
					}
					if (!webhookRevertido && webhook) {
						const webhookDeletado = await webhook.delete().catch(() => false);
						if (!webhookDeletado) {
							console.error(
								`[Anti-Webhook] Falha ao reverter E deletar webhook editado por ${executor.tag} (${executor.id})`
							);
						} else {
							console.log(
								`[Anti-Webhook] Webhook deletado (não foi possível reverter). Editado por ${executor.tag} (${executor.id})`
							);
						}
					}
				}
			}
		}
		console.log(
			`[Anti-Webhook] Ação: ${actionType === "create" ? "Criação" : "Edição"} | Executor: ${executor.tag} (${executor.id}) | Kickado: ${membroKickado}`
		);
	},
};
