const { Events, AuditLogEvent } = require("discord.js");
const { buscarEntrada } = require("../utils/auditoria");

async function getAuditLogEntry(guild, action, alvoId) {
	try {
		return await buscarEntrada(guild, { tipo: action, alvoId });
	} catch (error) {
		console.error("[CASTIGO] Erro ao buscar audit log:", error.message);
		return null;
	}
}

module.exports = {
	name: Events.GuildMemberUpdate,
	async execute(client, oldMember, newMember) {
		try {
			if (!newMember?.guild || !client?.database) return;

			let config = await client.database.castigoconfig.findOne({
				guildID: newMember.guild.id,
			});

			if (!config) {
				config = new client.database.castigoconfig({
					guildID: newMember.guild.id,
					ativo: false,
					cargos_perm_castigo: [],
					cargo_suporte: "",
					logs: {
						ativo: false,
						canal_logs: "",
						webhook_logs_castigo: "",
					},
				});
				await config.save();
			}

			if (!config.ativo) return;

			if (
				newMember.communicationDisabledUntil &&
				(!oldMember.communicationDisabledUntil ||
					oldMember.communicationDisabledUntil.getTime() !==
						newMember.communicationDisabledUntil.getTime())
			) {
				const auditLogEntry = await getAuditLogEntry(
					newMember.guild,
					AuditLogEvent.MemberUpdate,
					newMember.id
				);
				const executor = auditLogEntry?.executor;

				if (executor?.id === client.user.id) return;

				const castigoNaDB = await client.database.castigo.findOne({
					guildID: newMember.guild.id,
					membroID: newMember.id,
					finalizado: false,
				});

				if (!castigoNaDB) {
					try {
						await new Promise((resolve) => setTimeout(resolve, 1000));
						await newMember.timeout(
							null,
							"Castigo manual removido automaticamente pelo sistema"
						);
					} catch (error) {
						console.error(
							"[CASTIGO] Erro ao remover timeout manual:",
							error.message
						);
					}
				}
			}

			if (
				oldMember.communicationDisabledUntil &&
				!newMember.communicationDisabledUntil
			) {
				const auditLogEntry = await getAuditLogEntry(
					newMember.guild,
					AuditLogEvent.MemberUpdate,
					newMember.id
				);
				const executor = auditLogEntry?.executor;

				if (executor?.id === client.user.id) return;

				const castigo = await client.database.castigo.findOne({
					guildID: newMember.guild.id,
					membroID: newMember.id,
					finalizado: false,
				});

				if (castigo) {
					const tempoRestante = castigo.data_fim.getTime() - Date.now();

					if (tempoRestante > 0) {
						try {
							await new Promise((resolve) => setTimeout(resolve, 1000));
							await newMember.timeout(
								tempoRestante,
								`Castigo reaplicado automaticamente | ${castigo.motivo}`
							);
						} catch (error) {
							console.error(
								"[CASTIGO] Erro ao reaplicar castigo:",
								error.message
							);
						}
					} else {
						castigo.finalizado = true;
						await castigo.save();
					}
				}
			}
		} catch (error) {
			console.error("[CASTIGO] Erro crítico no evento:", error.message);
		}
	},
};
