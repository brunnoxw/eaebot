const { log } = require("../terminal");
const { Events, AuditLogEvent } = require("discord.js");
const { configPanela, panelaMembros } = require("../database/models/panela");
const { enviarLogPanela } = require("../utils/logsPanela");
const { buscarEntrada } = require("../utils/auditoria");
const { saiuDoServidor } = require("../utils/saiuDoServidor");
const TIPOS = ["admin", "primeira_dama", "pd_posse", "anti_ban"];

const tiposAtivos = (config) => TIPOS.filter((tipo) => config?.[tipo]?.ativo);
const saiJunto = (config, tipo) => config[tipo].remover_ao_sair ?? tipo !== "admin";

async function tirarCargosDe(guild, executorID, tipos) {
	for (const tipoPanela of tipos) {
		const registros = await panelaMembros.find({ guildID: guild.id, executorID, tipo_panela: tipoPanela });
		for (const { _id, membroID, roleID } of registros) {
			const { deletedCount } = await panelaMembros.deleteOne({ _id });
			if (!deletedCount) continue;
			if (await panelaMembros.findOne({ guildID: guild.id, membroID, roleID, tipo_panela: tipoPanela })) continue;
			const membro = await guild.members.fetch(membroID).catch(() => null);
			if (!membro?.roles.cache.has(roleID)) continue;
			try {
				await membro.roles.remove(roleID, "Cargo da cúpula removido: quem deu saiu do servidor");
				await enviarLogPanela(guild, { tipo: "cargo_autor_saiu", executor: { id: executorID }, membro: membro.user, roleID, tipoPanela });
			} catch (erro) {
				console.error(`[Panela] Erro ao tirar o cargo de ${membroID}:`, erro.message);
			}
		}
	}
}

async function conferirAutores(guild, config) {
	const tipos = tiposAtivos(config).filter((tipo) => saiJunto(config, tipo));
	if (!tipos.length) return;
	const autores = await panelaMembros.distinct("executorID", { guildID: guild.id, tipo_panela: { $in: tipos } });
	for (const id of autores) {
		if (await saiuDoServidor(guild, id)) await tirarCargosDe(guild, id, tipos);
	}
}

module.exports = {
	name: "clientReady",
	once: true,
	async execute(client) {
		console.log("[Panela] Sistema de panela carregado!");
		client.on(Events.GuildMemberUpdate, async (oldMember, newMember) => {
			try {
				const userID = newMember.id;
				const guildID = newMember.guild.id;
				const config = await configPanela.findOne({ guildID: guildID });
				if (!config) return;
				const tiposPanela = ["admin", "primeira_dama", "pd_posse", "anti_ban"];
				const mudouCargoPanela = tiposPanela.some((tipo) => {
					const roleID = config[tipo]?.ativo && config[tipo].cargo_principal;
					return (
						roleID &&
						oldMember.roles.cache.has(roleID) !== newMember.roles.cache.has(roleID)
					);
				});
				if (!mudouCargoPanela) return;
				const roleLog = await buscarEntrada(newMember.guild, {
					tipo: AuditLogEvent.MemberRoleUpdate,
					alvoId: userID,
				});
				if (!roleLog) return;
				const { executor } = roleLog;
				if (!executor || executor.id === client.user.id) return;
				for (const tipo of tiposPanela) {
					const tipoPanela = config[tipo];
					if (!tipoPanela || !tipoPanela.ativo) continue;
					const roleID = tipoPanela.cargo_principal;
					if (!roleID) continue;
					const hadRole = oldMember.roles.cache.has(roleID);
					const hasRole = newMember.roles.cache.has(roleID);
					if (hadRole && !hasRole) {
						const registroDB = await panelaMembros.findOne({
							guildID: guildID,
							membroID: userID,
							roleID: roleID,
							tipo_panela: tipo,
						});
						if (registroDB) {
							await newMember.roles.add(
								roleID,
								"Cargo protegido - readicionado automaticamente"
							);
							log.info(
								"panela",
								`Devolvi um cargo da panela para ${newMember.user.username} (${tipo})`
							);
							await enviarLogPanela(newMember.guild, {
								tipo: "cargo_readicionado",
								executor: executor,
								membro: newMember.user,
								roleID: roleID,
								tipoPanela: tipo,
							});
						}
					} else if (!hadRole && hasRole) {
						const registroDB = await panelaMembros.findOne({
							guildID: guildID,
							membroID: userID,
							roleID: roleID,
							tipo_panela: tipo,
						});
						if (!registroDB) {
							await newMember.roles.remove(
								roleID,
								"Cargo adicionado sem autorização"
							);
							log.info(
								"panela",
								`Tirei de ${newMember.user.username} um cargo dado sem autorização (${tipo})`
							);
							await enviarLogPanela(newMember.guild, {
								tipo: "cargo_nao_autorizado",
								executor: executor,
								membro: newMember.user,
								roleID: roleID,
								tipoPanela: tipo,
							});
						}
					}
				}
			} catch (error) {
				console.error("[Panela] Erro ao monitorar mudanças de cargos:", error);
			}
		});
		console.log("[Panela] Sistema de verificação periódica iniciado");
		setInterval(async () => {
			try {
				const guild = client.guilds.cache.get(process.env.ID_SERVIDOR);
				if (!guild) return;
				const config = await configPanela.findOne({ guildID: guild.id });
				if (!config) return;
				const tiposPanela = ["admin", "primeira_dama", "pd_posse", "anti_ban"];
				await conferirAutores(guild, config);
				for (const tipo of tiposPanela) {
					const tipoPanela = config[tipo];
					if (!tipoPanela || !tipoPanela.ativo) continue;
					const roleID = tipoPanela.cargo_principal;
					if (!roleID) continue;
					const role = guild.roles.cache.get(roleID);
					if (!role) continue;
					for (const [memberID, member] of role.members) {
						const registroDB = await panelaMembros.findOne({
							guildID: guild.id,
							membroID: memberID,
							roleID: roleID,
							tipo_panela: tipo,
						});
						if (!registroDB) {
							await member.roles.remove(
								roleID,
								"Verificação periódica - cargo não autorizado"
							);
							log.info(
								"panela",
								`Tirei de ${member.user.username} um cargo dado sem autorização (${tipo})`
							);
							await enviarLogPanela(guild, { tipo: "cargo_nao_autorizado", membro: member.user, roleID, tipoPanela: tipo });
						}
					}
				}
				const todosMembros = await panelaMembros.find({ guildID: guild.id });
				for (const registro of todosMembros) {
					const member = guild.members.cache.get(registro.membroID);
					if (!member) continue;
					const tipoPanela = config[registro.tipo_panela];
					if (!tipoPanela || !tipoPanela.ativo) continue;
					if (!member.roles.cache.has(registro.roleID)) {
						await member.roles.add(
							registro.roleID,
							"Verificação periódica - cargo ausente"
						);
						log.info(
							"panela",
							`Devolvi um cargo da panela para ${member.user.username} (${registro.tipo_panela})`
						);
						await enviarLogPanela(guild, { tipo: "cargo_readicionado", membro: member.user, roleID: registro.roleID, tipoPanela: registro.tipo_panela });
					}
				}
			} catch (error) {
				console.error("[Panela] Erro na verificação periódica:", error);
			}
		}, 30000);
		client.on(Events.GuildBanAdd, async (ban) => {
			try {
				const userID = ban.user.id;
				const guildID = ban.guild.id;
				await tirarCargosDe(ban.guild, userID, tiposAtivos(await configPanela.findOne({ guildID })));
				const resultado = await panelaMembros.deleteMany({
					guildID: guildID,
					$or: [{ membroID: userID }, { executorID: userID }],
				});
				if (resultado.deletedCount > 0) {
					console.log(
						`[Panela] ${resultado.deletedCount} registros removidos do usuário banido ${userID}`
					);
				}
			} catch (error) {
				console.error(
					"[Panela] Erro ao remover registros de usuário banido:",
					error
				);
			}
		});
		client.on(Events.GuildMemberRemove, async (member) => {
			try {
				const userID = member.id;
				const guildID = member.guild.id;
				const resultado = await panelaMembros.deleteMany({
					guildID: guildID,
					membroID: userID,
				});
				if (resultado.deletedCount > 0) {
					console.log(
						`[Panela] ${resultado.deletedCount} registros removidos do membro que saiu ${userID}`
					);
				}
				const config = await configPanela.findOne({ guildID });
				await tirarCargosDe(member.guild, userID, tiposAtivos(config).filter((tipo) => saiJunto(config, tipo)));
			} catch (error) {
				console.error(
					"[Panela] Erro ao remover registros de membro que saiu:",
					error
				);
			}
		});
	},
};
