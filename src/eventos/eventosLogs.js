const {
	Events,
	AuditLogEvent,
	ContainerBuilder,
	SeparatorSpacingSize,
	MessageFlags,
	PermissionsBitField,
} = require("discord.js");
const { log } = require("../terminal");
const { buscarEntrada } = require("../utils/auditoria");
const { lerMarca } = require("../utils/autoria");
const { detectarDesconexao } = require("../utils/desconexoes");
const {
	mudancaSilencio,
	detectarSilencio,
	detectarMovimento,
	prepararMovimentos,
} = require("../utils/acoesVoz");
let LOG_CHANNEL_ID = "1424253191523926036";
const corDefault = 0xffffff;
const convertHexToNumber = (hexString) => {
	if (!hexString) return corDefault;
	const cleanHex = hexString.replace("#", "");
	return Number.parseInt(cleanHex, 16);
};
const setLogChannel = (channelId) => {
	LOG_CHANNEL_ID = channelId;
	loggedMissingChannels.clear();
	loggedPermissionErrors.clear();
};
const sendLogContainer = async (guild, container) => {
	try {
		const channel = guild.channels.cache.get(LOG_CHANNEL_ID);
		if (!channel) {
			if (!loggedMissingChannels.has(guild.id)) {
				log.aviso(
					"logs",
					`O canal de logs (${LOG_CHANNEL_ID}) não existe mais. Escolha outro no painel`
				);
				loggedMissingChannels.add(guild.id);
			}
			return;
		}
		if (
			!channel
				.permissionsFor(guild.members.me)
				.has(["SendMessages", "EmbedLinks"])
		) {
			if (!loggedPermissionErrors.has(guild.id)) {
				log.aviso(
					"logs",
					`Sem permissão para enviar logs em #${channel.name}`
				);
				loggedPermissionErrors.add(guild.id);
			}
			return;
		}
		const containerJSON = container.toJSON();
		await channel.send({
			components: [containerJSON],
			flags: MessageFlags.IsComponentsV2,
			allowedMentions: { parse: [] },
		});
	} catch (error) {
		if (error.code === 50001) {
			if (!loggedPermissionErrors.has(guild.id)) {
				log.aviso(
					"logs",
					`O bot não enxerga o canal de logs`
				);
				loggedPermissionErrors.add(guild.id);
			}
		} else if (error.code === 10003) {
			if (!loggedMissingChannels.has(guild.id)) {
				log.aviso(
					"logs",
					`O canal de logs não existe mais. Escolha outro no painel`
				);
				loggedMissingChannels.add(guild.id);
			}
		} else {
			console.error(`[LOGS] Erro ao enviar log para ${guild.name}:`, error);
		}
	}
};
const loggedMissingChannels = new Set();
const loggedPermissionErrors = new Set();
const loggedAuditErrors = new Set();
const disconnectCache = new Map();
const cacheManager = require("../utils/cache");
const { corLog } = require("../utils/coresLog");
const cleanOldDisconnectCache = () => {
	const tenMinutesAgo = Date.now() - 10 * 60 * 1000;
	let removedCount = 0;
	for (const [key, value] of disconnectCache.entries()) {
		if (value.timestamp && value.timestamp < tenMinutesAgo) {
			disconnectCache.delete(key);
			removedCount++;
		}
	}
	if (removedCount > 0) {
		console.log(
			`[LOGS] Removidas ${removedCount} entradas antigas do cache de desconectados`
		);
	}
};
const pegarCorEmbed = async (client) => {
	return await cacheManager.getEmbedColor();
};
const continuaNoServidor = async (member) =>
	member.guild.members.cache.has(member.id) ||
	member.guild.members
		.fetch({ user: member.id, force: true })
		.then(() => true)
		.catch(() => false);
const getAuditLogEntry = async (guild, type, alvoId) => {
	try {
		if (!guild?.members.me?.permissions.has("ViewAuditLog")) {
			if (guild && !loggedAuditErrors.has(`${guild.id}_no_audit_permission`)) {
				log.aviso(
					"logs",
					`Sem a permissão Ver Registro de Auditoria, as logs não mostram quem fez a ação`
				);
				loggedAuditErrors.add(`${guild.id}_no_audit_permission`);
			}
			return null;
		}
		return await buscarEntrada(guild, { tipo: type, alvoId });
	} catch (error) {
		console.error(`[LOGS] Erro ao buscar audit log para ${guild?.name}:`, error.message);
		return null;
	}
};
const cortarTexto = (texto, max = 200) => {
	const t = String(texto || "").replace(/`/g, "'");
	return t.length > max ? `${t.slice(0, max)}…` : t;
};

function resumoPermissoes(permissoes) {
	if (permissoes.has(PermissionsBitField.Flags.Administrator)) return "`Administrator`";
	const lista = permissoes.toArray();
	if (lista.length === 0) return "`Nenhuma`";
	return `\`${lista.slice(0, 6).join(", ")}\`${lista.length > 6 ? ` e mais ${lista.length - 6}` : ""}`;
}

function descreverMudancasCanal(antes, depois) {
	const campos = [];
	const comparar = (rotulo, a, b, formatar = (v) => `\`${v}\``) => {
		if ((a ?? null) !== (b ?? null)) campos.push(`**${rotulo}**\n${formatar(a)} → ${formatar(b)}`);
	};
	comparar("Nome", antes.name, depois.name);
	comparar("Tópico", antes.topic || null, depois.topic || null, (v) => (v ? `\`${cortarTexto(v)}\`` : "`vazio`"));
	comparar("NSFW", !!antes.nsfw, !!depois.nsfw, (v) => (v ? "`Sim`" : "`Não`"));
	comparar("Modo lento", antes.rateLimitPerUser || 0, depois.rateLimitPerUser || 0, (v) => (v ? `\`${v}s\`` : "`desligado`"));
	comparar("Bitrate", antes.bitrate, depois.bitrate, (v) => (v ? `\`${Math.round(v / 1000)} kbps\`` : "`padrão`"));
	comparar("Limite de usuários", antes.userLimit, depois.userLimit, (v) => (v ? `\`${v}\`` : "`sem limite`"));
	comparar("Região", antes.rtcRegion, depois.rtcRegion, (v) => `\`${v || "automática"}\``);
	comparar("Categoria", antes.parentId, depois.parentId, (v) => (v ? `<#${v}>` : "`Sem categoria`"));

	const permissoes = [];
	const velhas = antes.permissionOverwrites?.cache || new Map();
	const novas = depois.permissionOverwrites?.cache || new Map();
	const alvo = (o) => (o.type === 0 ? `<@&${o.id}>` : `<@${o.id}>`);
	const diff = (a, b) => b.toArray().filter((p) => !a.has(p));
	for (const [id, nova] of novas) {
		const velha = velhas.get(id);
		if (!velha) {
			permissoes.push(`${emoji("add")} ${alvo(nova)} adicionado${nova.allow.bitfield ? ` · permitido: \`${nova.allow.toArray().join(", ")}\`` : ""}${nova.deny.bitfield ? ` · negado: \`${nova.deny.toArray().join(", ")}\`` : ""}`);
			continue;
		}
		if (velha.allow.bitfield === nova.allow.bitfield && velha.deny.bitfield === nova.deny.bitfield) continue;
		const partes = [];
		const liberou = diff(velha.allow, nova.allow);
		const negou = diff(velha.deny, nova.deny);
		const neutro = [...diff(nova.allow, velha.allow), ...diff(nova.deny, velha.deny)].filter(
			(p) => !nova.allow.has(p) && !nova.deny.has(p)
		);
		if (liberou.length) partes.push(`${emoji("certo")} \`${liberou.join(", ")}\``);
		if (negou.length) partes.push(`${emoji("erro")} \`${negou.join(", ")}\``);
		if (neutro.length) partes.push(`${emoji("rem")} \`${neutro.join(", ")}\``);
		permissoes.push(`${emoji("edit")} ${alvo(nova)} ${partes.join(" ")}`);
	}
	for (const [id, velha] of velhas) if (!novas.has(id)) permissoes.push(`${emoji("trash")} ${alvo(velha)} removido`);
	if (permissoes.length > 12) permissoes.splice(12, permissoes.length, `… e mais ${permissoes.length - 12} mudanças`);
	return { campos, permissoes };
}

async function verificarLogConfig(client, guildId, logPath) {
	try {
		let servidor = await client.database.servidor.findOne({ guildID: guildId });
		if (!servidor) {
			servidor = new client.database.servidor({ guildID: guildId });
			await servidor.save();
		}
		const pathParts = logPath.split(".");
		let config = servidor.protecao.logs_servidor;
		for (const part of pathParts) {
			config = config?.[part];
			if (!config) return { ativo: false, channelID: null };
		}
		return {
			ativo: config?.ativo || false,
			channelID: config?.channelID || null,
		};
	} catch (error) {
		return { ativo: false, channelID: null };
	}
}
async function enviarLogSeAtivo(client, guild, logPath, containerBuilder) {
	const config = await verificarLogConfig(client, guild.id, logPath);
	if (!config.ativo || !config.channelID) {
		return false;
	}
	setLogChannel(config.channelID);
	await sendLogContainer(guild, containerBuilder);
	return true;
}
const MAX_CARGOS_NA_LOG = 30;
const listarCargos = (ids) =>
	ids.slice(0, MAX_CARGOS_NA_LOG).map((id) => `<@&${id}>`).join(", ") +
	(ids.length > MAX_CARGOS_NA_LOG ? ` e mais ${ids.length - MAX_CARGOS_NA_LOG}` : "");

async function enviarLogCargos(client, guild, { alvoId, adicionados, removidos, executor, motivo }) {
	const usuario = await client.users.fetch(alvoId).catch(() => null);
	let info = "";
	if (adicionados.length) info += `${emoji("certo")} **Cargos Adicionados**\n${listarCargos(adicionados)}\n\n`;
	if (removidos.length) info += `${emoji("erro")} **Cargos Removidos**\n${listarCargos(removidos)}\n\n`;
	info += `${emoji("staff")} **Alterado por**\n${
		executor ? `<@${executor.id}>${executor.username ? `\n\`${executor.username}\`` : ""}` : "`Desconhecido`"
	}\n\n`;
	if (motivo) info += `${emoji("texto")} **Motivo**\n${cortarTexto(motivo)}\n\n`;
	info += `${emoji("relogio")} **Horário**\n<t:${Math.floor(Date.now() / 1000)}:F>`;
	const tom = adicionados.length && removidos.length ? "atualizacao" : adicionados.length ? "entrada" : "saida";
	const container = new ContainerBuilder()
		.setAccentColor(corLog(tom))
		.addTextDisplayComponents((t) => t.setContent(`## ${guild.name} - Cargos Alterados`))
		.addSeparatorComponents((s) => s.setSpacing(SeparatorSpacingSize.Small))
		.addSectionComponents((section) =>
			section
				.addTextDisplayComponents((t) =>
					t.setContent(
						`${emoji("users")} **Membro**\n<@${alvoId}>${usuario ? `\n\`${usuario.username}\`` : ""}\n\n${info}`
					)
				)
				.setThumbnailAccessory((thumb) =>
					thumb
						.setDescription("Avatar do usuário")
						.setURL(usuario?.displayAvatarURL() || client.rest.cdn.defaultAvatar(0))
				)
		);
	const caminhos = [
		adicionados.length ? "membros.cargo_adicionado" : null,
		removidos.length ? "membros.cargo_removido" : null,
	].filter(Boolean);
	const canais = new Set();
	for (const caminho of caminhos) {
		const { ativo, channelID } = await verificarLogConfig(client, guild.id, caminho);
		if (!ativo || !channelID || canais.has(channelID)) continue;
		canais.add(channelID);
		await enviarLogSeAtivo(client, guild, caminho, container);
	}
}

const LOGS_SILENCIO = {
	mute: { chave: "voz.mutado_desmutado", sim: "Membro Silenciado", nao: "Membro Dessilenciado" },
	deaf: { chave: "voz.ensurdecido", sim: "Membro Ensurdecido", nao: "Membro Desensurdecido" },
};

async function enviarLogSilencio(client, oldState, { campo, valor, canalId, member }) {
	const { guild } = oldState;
	const { chave, sim, nao } = LOGS_SILENCIO[campo];
	const executor = await detectarSilencio(oldState, campo, valor);
	const container = new ContainerBuilder()
		.setAccentColor(corLog(valor ? "saida" : "entrada"))
		.addTextDisplayComponents((t) => t.setContent(`## ${guild.name} - ${valor ? sim : nao}`))
		.addSeparatorComponents((s) => s.setSpacing(SeparatorSpacingSize.Small))
		.addSectionComponents((section) =>
			section
				.addTextDisplayComponents((t) =>
					t.setContent(
						[
							`${emoji("users")} **Membro**\n<@${member.id}>\n\`${member.user.username}\``,
							`${emoji("staff")} **Feito por**\n${
								executor
									? `<@${executor.id}>${executor.username ? `\n\`${executor.username}\`` : ""}`
									: "`Desconhecido`"
							}`,
							`${emoji("voice")} **Call**\n<#${canalId}>`,
							`${emoji("relogio")} **Horário**\n<t:${Math.floor(Date.now() / 1000)}:F>`,
						].join("\n\n")
					)
				)
				.setThumbnailAccessory((thumb) =>
					thumb.setDescription("Avatar do usuário").setURL(member.user.displayAvatarURL())
				)
		);
	await enviarLogSeAtivo(client, guild, chave, container);
}

module.exports = {
	name: "clientReady",
	once: true,
	setLogChannel,
	verificarLogConfig,
	enviarLogSeAtivo,
	async execute(client) {
		console.log("Sistema de logs carregado!");
		setInterval(() => {
			loggedMissingChannels.clear();
			loggedPermissionErrors.clear();
			loggedAuditErrors.clear();
			console.log("[LOGS] Cache de erros limpo!");
		}, 3600000);
		setInterval(() => {
			cleanOldDisconnectCache();
		}, 300000);
		let servidor = await client.database.servidor.findOne({
			guildID: process.env.ID_SERVIDOR,
		});
		if (!servidor) {
			servidor = new client.database.servidor({
				guildID: process.env.ID_SERVIDOR,
			});
			await servidor.save();
		}
		prepararMovimentos(client.guilds.cache.get(process.env.ID_SERVIDOR));
		client.on(Events.VoiceStateUpdate, async (oldState, newState) => {
			const origem = oldState.channelId;
			const destino = newState.channelId;
			const movimento =
				origem && destino && origem !== destino ? detectarMovimento(oldState, destino) : null;
			if (oldState.member?.user.bot || newState.member?.user.bot) return;
			const member = oldState.member || newState.member;
			const guild = oldState.guild || newState.guild;
			try {
				if (!oldState.channelId && newState.channelId) {
					const container = new ContainerBuilder()
						.setAccentColor(corLog("entrada"))
						.addTextDisplayComponents((textDisplay) =>
							textDisplay.setContent(`## ${guild.name} - Entrou em call`)
						)
						.addSeparatorComponents((separator) =>
							separator.setSpacing(SeparatorSpacingSize.Small)
						)
						.addSectionComponents((section) =>
							section
								.addTextDisplayComponents((textDisplay) =>
									textDisplay.setContent(
										`${emoji("users")} **Membro**\n${member.user}\n\`${
											member.user.username
										}\`\n\n${emoji("info")} **Informação**\nEntrou na call <#${
											newState.channelId
										}>`
									)
								)
								.setThumbnailAccessory((thumbnail) =>
									thumbnail
										.setDescription("Avatar do usuário")
										.setURL(
											member.user.displayAvatarURL({ dynamic: true } || null)
										)
								)
						);
					await enviarLogSeAtivo(
						guild.client,
						guild,
						"voz.entrou_call",
						container
					);
				} else if (oldState.channelId && !newState.channelId) {
					const container = new ContainerBuilder()
						.setAccentColor(corLog("saida"))
						.addTextDisplayComponents((textDisplay) =>
							textDisplay.setContent(`## ${guild.name} - Saiu de call`)
						)
						.addSeparatorComponents((separator) =>
							separator.setSpacing(SeparatorSpacingSize.Small)
						)
						.addSectionComponents((section) =>
							section
								.addTextDisplayComponents((textDisplay) =>
									textDisplay.setContent(
										`${emoji("users")} **Membro**\n<@${member.id}>\n\`${
											member.user.username
										}\`\n\n${emoji("info")} **Informação**\nSaiu da call <#${
											oldState.channelId
										}>`
									)
								)
								.setThumbnailAccessory((thumbnail) =>
									thumbnail
										.setDescription("Avatar do usuário")
										.setURL(member.user.displayAvatarURL({ dynamic: true }))
								)
						);
					await enviarLogSeAtivo(
						guild.client,
						guild,
						"voz.saiu_call",
						container
					);
				} else if (movimento) {
					const actionExecutor = await movimento;
					const wasMoved = !!actionExecutor;
					let infoText = `Mudou da call <#${origem}> para <#${destino}>`;
					if (wasMoved) {
						infoText =
							`${emoji("info")} **Informação**\n\n${emoji(
								"staff"
							)} **Movido por**\n<@${actionExecutor.id}>${
								actionExecutor.username ? `\n\`${actionExecutor.username}\`` : ""
							}\n\n${infoText}`;
					}
					const container = new ContainerBuilder()
						.setAccentColor(corLog("atualizacao"))
						.addTextDisplayComponents((textDisplay) =>
							textDisplay.setContent(
								`## ${guild.name} - ${
									wasMoved ? "Movido Entre Calls" : "Mudou de Call"
								}`
							)
						)
						.addSeparatorComponents((separator) =>
							separator.setSpacing(SeparatorSpacingSize.Small)
						)
						.addSectionComponents((section) =>
							section
								.addTextDisplayComponents((textDisplay) =>
									textDisplay.setContent(
										`${emoji("users")} **Membro**\n<@${member.id}>\n\`${
											member.user.username
										}\`\n\n${infoText}`
									)
								)
								.setThumbnailAccessory((thumbnail) =>
									thumbnail
										.setDescription("Avatar do usuário")
										.setURL(member.user.displayAvatarURL({ dynamic: true }))
								)
						);
					await enviarLogSeAtivo(
						guild.client,
						guild,
						"voz.movido_call",
						container
					);
				}
			} catch (error) {
				console.error("❌ Erro ao registrar eventos de voz:", error);
			}
		});
		client.on(Events.GuildMemberAdd, async (member) => {
			console.log("GuildMemberAdd evento disparado!");
			console.log(`${member.user.tag} entrou no servidor`);
			const container = new ContainerBuilder()
				.setAccentColor(corLog("entrada"))
				.addTextDisplayComponents((textDisplay) =>
					textDisplay.setContent(`## ${member.guild.name} - Membro Entrou`)
				)
				.addSeparatorComponents((separator) =>
					separator.setSpacing(SeparatorSpacingSize.Small)
				)
				.addSectionComponents((section) =>
					section
						.addTextDisplayComponents((textDisplay) =>
							textDisplay.setContent(
								`${emoji("users")} **Membro**\n<@${member.id}>\n\`${
									member.user.username
								}\`\n\n${emoji("data")}**Conta Criada**\n<t:${Math.floor(
									member.user.createdTimestamp / 1000
								)}:R>`
							)
						)
						.setThumbnailAccessory((thumbnail) =>
							thumbnail
								.setDescription("Avatar do usuário")
								.setURL(member.user.displayAvatarURL({ dynamic: true }))
						)
				);
			await enviarLogSeAtivo(
				member.client,
				member.guild,
				"membros.membro_entrou",
				container
			);
		});
		client.on(Events.GuildMemberRemove, async (member) => {
			console.log("GuildMemberRemove evento disparado!");
			const auditLogEntry = await getAuditLogEntry(
				member.guild,
				AuditLogEvent.MemberKick,
				member.id
			);
			if (
				auditLogEntry &&
				auditLogEntry.targetId === member.id &&
				Date.now() - auditLogEntry.createdTimestamp < 5000
			) {
				const executor = auditLogEntry.executor;
				const marca = lerMarca(auditLogEntry.reason);
				const reason = marca.motivo || "`Nenhum motivo fornecido`";
				const autor = marca.autorID ? await member.client.users.fetch(marca.autorID).catch(() => executor) : executor;
				log.info(
					"moderação",
					`${member.user.tag} foi expulso por ${
						autor?.tag || "`Desconhecido`"
					}`
				);
				const container = new ContainerBuilder()
					.setAccentColor(corLog("saida"))
					.addTextDisplayComponents((textDisplay) =>
						textDisplay.setContent(`## ${member.guild.name} - Membro Expulso`)
					)
					.addSeparatorComponents((separator) =>
						separator.setSpacing(SeparatorSpacingSize.Small)
					)
					.addSectionComponents((section) =>
						section
							.addTextDisplayComponents((textDisplay) =>
								textDisplay.setContent(
									`${emoji("users")} **Membro**\n<@${member.id}>\n\`${
										member.user.username
									}\`\n\n${emoji("staff")} **Expulso por**\n<@${
										autor.id
									}>\n\`${autor.username}\`\n\n${emoji(
										"motivo"
									)} **Motivo**\n${reason}`
								)
							)
							.setThumbnailAccessory((thumbnail) =>
								thumbnail
									.setDescription("Avatar do usuário")
									.setURL(member.user.displayAvatarURL({ dynamic: true }))
							)
					);
				await enviarLogSeAtivo(
					member.client,
					member.guild,
					"moderacao.membro_expulso",
					container
				);
			} else {
				if (await continuaNoServidor(member)) {
					console.log(`${member.user.tag} não saiu: continua no servidor (solicitação aprovada)`);
					return;
				}
				console.log(`${member.user.tag} saiu do servidor`);
				const container = new ContainerBuilder()
					.setAccentColor(corLog("saida"))
					.addTextDisplayComponents((textDisplay) =>
						textDisplay.setContent(`## ${member.guild.name} - Membro Saiu`)
					)
					.addSeparatorComponents((separator) =>
						separator.setSpacing(SeparatorSpacingSize.Small)
					)
					.addSectionComponents((section) =>
						section
							.addTextDisplayComponents((textDisplay) =>
								textDisplay.setContent(
									`${emoji("users")} **Membro**\n<@${member.id}>\n\`${
										member.user.username
									}\``
								)
							)
							.setThumbnailAccessory((thumbnail) =>
								thumbnail
									.setDescription("Avatar do usuário")
									.setURL(member.user.displayAvatarURL({ dynamic: true }))
							)
					);
				await enviarLogSeAtivo(
					member.client,
					member.guild,
					"membros.membro_saiu",
					container
				);
			}
		});
		client.on(Events.GuildBanAdd, async (ban) => {
			console.log("GuildBanAdd evento disparado!");
			const auditLogEntry = await getAuditLogEntry(
				ban.guild,
				AuditLogEvent.MemberBanAdd,
				ban.user.id
			);
			const executor = auditLogEntry ? auditLogEntry.executor : null;
			const reason =
				auditLogEntry?.reason
					? auditLogEntry.reason
					: "`Nenhum motivo fornecido`";
			log.info(
				"moderação",
				`${ban.user.tag} foi banido${executor ? ` por ${executor.tag}` : ""}`
			);
			const container = new ContainerBuilder()
				.setAccentColor(corLog("saida"))
				.addTextDisplayComponents((textDisplay) =>
					textDisplay.setContent(`## ${ban.guild.name} - Membro Banido`)
				)
				.addSeparatorComponents((separator) =>
					separator.setSpacing(SeparatorSpacingSize.Small)
				)
				.addSectionComponents((section) =>
					section
						.addTextDisplayComponents((textDisplay) =>
							textDisplay.setContent(
								`${emoji("users")} **Membro**\n<@${ban.user.id}>\n\`${
									ban.user.username
								}\`\n\n${emoji("staff")} **Banido por**\n${
									executor
										? `<@${executor.id}>\n\`${executor.username}\``
										: "`Desconhecido`"
								}\n\n${emoji("texto")} **Motivo**\n${reason}\n\n${emoji(
									"relogio"
								)} **Horário**\n<t:${Math.floor(Date.now() / 1000)}:F>`
							)
						)
						.setThumbnailAccessory((thumbnail) =>
							thumbnail
								.setDescription("Avatar do usuário")
								.setURL(ban.user.displayAvatarURL({ dynamic: true }))
						)
				);
			await enviarLogSeAtivo(
				ban.client,
				ban.guild,
				"moderacao.membro_banido",
				container
			);
		});
		client.on(Events.GuildBanRemove, async (ban) => {
			console.log("GuildBanRemove evento disparado!");
			const auditLogEntry = await getAuditLogEntry(
				ban.guild,
				AuditLogEvent.MemberBanRemove,
				ban.user.id
			);
			const executor = auditLogEntry ? auditLogEntry.executor : null;
			log.info(
				"moderação",
				`${ban.user.tag} foi desbanido${executor ? ` por ${executor.tag}` : ""}`
			);
			const container = new ContainerBuilder()
				.setAccentColor(corLog("entrada"))
				.addTextDisplayComponents((textDisplay) =>
					textDisplay.setContent(`## ${ban.guild.name} - Membro Desbanido`)
				)
				.addSeparatorComponents((separator) =>
					separator.setSpacing(SeparatorSpacingSize.Small)
				)
				.addSectionComponents((section) =>
					section
						.addTextDisplayComponents((textDisplay) =>
							textDisplay.setContent(
								`${emoji("users")} **Membro**\n<@${ban.user.id}>\n\`${
									ban.user.username
								}\`\n\n${emoji("staff")} **Desbanido por**\n${
									executor
										? `<@${executor.id}>\n\`${executor.username}\``
										: "`Desconhecido`"
								}\n\n${emoji("relogio")} **Horário**\n<t:${Math.floor(
									Date.now() / 1000
								)}:F>`
							)
						)
						.setThumbnailAccessory((thumbnail) =>
							thumbnail
								.setDescription("Avatar do usuário")
								.setURL(ban.user.displayAvatarURL({ dynamic: true }))
						)
				);
			await enviarLogSeAtivo(
				ban.client,
				ban.guild,
				"moderacao.membro_desbanido",
				container
			);
		});
		client.on(Events.GuildMemberUpdate, async (oldMember, newMember) => {
			const timeoutAntes = (oldMember.communicationDisabledUntilTimestamp || 0) > Date.now();
			const timeoutDepois = (newMember.communicationDisabledUntilTimestamp || 0) > Date.now();
			const semEstadoAnterior = oldMember.partial;
			const entradaTimeout =
				timeoutDepois && !timeoutAntes
					? await buscarEntrada(newMember.guild, {
							tipo: AuditLogEvent.MemberUpdate,
							alvoId: newMember.id,
							filtro: (e) => e.changes?.some((c) => c.key === "communication_disabled_until" && c.new),
						}).catch(() => null)
					: null;
			if (timeoutDepois && !timeoutAntes && (!semEstadoAnterior || entradaTimeout)) {
				const auditLogEntry = entradaTimeout;
				const executor = auditLogEntry ? auditLogEntry.executor : null;
				const reason =
					auditLogEntry?.reason
						? auditLogEntry.reason
						: "Nenhum motivo fornecido";
				log.info(
					"moderação",
					`${newMember.user.tag} recebeu timeout${
						executor ? ` por ${executor.tag}` : ""
					}`
				);
				const container = new ContainerBuilder()
					.setAccentColor(corLog("saida"))
					.addTextDisplayComponents((textDisplay) =>
						textDisplay.setContent(
							`## ${newMember.guild.name} - Membro em Timeout`
						)
					)
					.addSeparatorComponents((separator) =>
						separator.setSpacing(SeparatorSpacingSize.Small)
					)
					.addSectionComponents((section) =>
						section
							.addTextDisplayComponents((textDisplay) =>
								textDisplay.setContent(
									`${emoji("users")} **Membro**\n<@${newMember.id}>\n\`${
										newMember.user.username
									}\`\n\n${emoji("staff")} **Aplicado por**\n${
										executor
											? `<@${executor.id}>\n\`${executor.username}\``
											: "`Desconhecido`"
									}\n\n${emoji("relogio")} **Até**\n<t:${Math.floor(
										newMember.communicationDisabledUntil.getTime() / 1000
									)}:F>\n\n${emoji("texto")} **Motivo**\n${reason}`
								)
							)
							.setThumbnailAccessory((thumbnail) =>
								thumbnail
									.setDescription("Avatar do usuário")
									.setURL(newMember.user.displayAvatarURL({ dynamic: true }))
							)
					);
				await enviarLogSeAtivo(
					newMember.client,
					newMember.guild,
					"moderacao.membro_em_timeout",
					container
				);
			} else if (timeoutAntes && !timeoutDepois) {
				log.info("moderação", `${newMember.user.tag} teve o timeout removido`);
				const container = new ContainerBuilder()
					.setAccentColor(corLog("entrada"))
					.addTextDisplayComponents((textDisplay) =>
						textDisplay.setContent(
							`## ${newMember.guild.name} - Timeout Removido`
						)
					)
					.addSeparatorComponents((separator) =>
						separator.setSpacing(SeparatorSpacingSize.Small)
					)
					.addSectionComponents((section) =>
						section
							.addTextDisplayComponents((textDisplay) =>
								textDisplay.setContent(
									`${emoji("users")} **Membro**\n<@${newMember.id}>\n\`${
										newMember.user.username
									}\`\n\n${emoji("relogio")} **Horário**\n<t:${Math.floor(
										Date.now() / 1000
									)}:F>`
								)
							)
							.setThumbnailAccessory((thumbnail) =>
								thumbnail
									.setDescription("Avatar do usuário")
									.setURL(newMember.user.displayAvatarURL({ dynamic: true }))
							)
					);
				await enviarLogSeAtivo(
					newMember.client,
					newMember.guild,
					"moderacao.membro_em_timeout",
					container
				);
			}
			const { guild } = newMember;
			if (semEstadoAnterior || guild.members.me?.permissions.has("ViewAuditLog")) return;
			const antes = oldMember.roles.cache;
			const depois = newMember.roles.cache;
			const adicionados = [...depois.keys()].filter((id) => !antes.has(id));
			const removidos = [...antes.keys()].filter((id) => !depois.has(id));
			if (adicionados.length || removidos.length) {
				await enviarLogCargos(client, guild, { alvoId: newMember.id, adicionados, removidos }).catch(
					(error) => console.error("❌ Erro ao registrar cargos do membro:", error)
				);
			}
		});
		const entradasDeCargo = new Set();
		client.on(Events.GuildAuditLogEntryCreate, async (entry, guild) => {
			if (entry.action !== AuditLogEvent.MemberRoleUpdate || !entry.targetId) return;
			if (entradasDeCargo.has(entry.id)) return;
			entradasDeCargo.add(entry.id);
			if (entradasDeCargo.size > 1000) entradasDeCargo.delete(entradasDeCargo.values().next().value);
			const idsDe = (chave) =>
				(entry.changes || [])
					.filter((c) => c.key === chave && Array.isArray(c.new))
					.flatMap((c) => c.new.map((cargo) => cargo.id));
			const adicionados = idsDe("$add");
			const removidos = idsDe("$remove");
			if (!adicionados.length && !removidos.length) return;
			try {
				const executor =
					entry.executor ||
					(entry.executorId
						? (await client.users.fetch(entry.executorId).catch(() => null)) || { id: entry.executorId }
						: null);
				await enviarLogCargos(client, guild, {
					alvoId: entry.targetId,
					adicionados,
					removidos,
					executor,
					motivo: entry.reason,
				});
			} catch (error) {
				console.error("❌ Erro ao registrar cargos do membro:", error);
			}
		});
		client.on(Events.VoiceStateUpdate, (oldState, newState) => {
			const member = newState.member || oldState.member;
			if (!member || member.user.bot) return;
			for (const campo of Object.keys(LOGS_SILENCIO)) {
				const valor = mudancaSilencio(oldState, newState, campo);
				if (valor === null) continue;
				enviarLogSilencio(client, oldState, { campo, valor, canalId: newState.channelId, member }).catch(
					(error) => console.error("❌ Erro ao registrar mute/ensurdecer:", error)
				);
			}
		});
		client.on(Events.ChannelCreate, async (channel) => {
			console.log("ChannelCreate evento disparado!");
			try {
				const auditLogEntry = await getAuditLogEntry(
					channel.guild,
					AuditLogEvent.ChannelCreate,
					channel.id
				);
				const executor = auditLogEntry ? auditLogEntry.executor : null;
				log.info(
					"servidor",
					`Canal ${channel.name} foi criado${
						executor ? ` por ${executor.tag}` : ""
					}`
				);
				const channelType =
					channel.type === 0 ? "Texto" : channel.type === 2 ? "Voz" : "Outro";
				const container = new ContainerBuilder()
					.setAccentColor(corLog("entrada"))
					.addTextDisplayComponents((textDisplay) =>
						textDisplay.setContent(
							`## ${channel.guild.name} - Canal Criado\n\n  ${emoji(
								"channel"
							)} **Canal**\n${channel.name} (<#${channel.id}>)\n\n${emoji(
								"info"
							)} **Tipo**\n${channelType}\n\n${emoji(
								"staff"
							)} **Criado por**\n${
								executor ? `<@${executor.id}>` : "`Desconhecido`"
							}\n\n${emoji("relogio")} **Horário**\n<t:${Math.floor(
								Date.now() / 1000
							)}:F>`
						)
					)
					.addSeparatorComponents((separator) =>
						separator.setSpacing(SeparatorSpacingSize.Small)
					);
				await enviarLogSeAtivo(
					channel.client,
					channel.guild,
					"geral.log_canal_criado",
					container
				);
			} catch (error) {
				console.error("❌ Erro ao registrar canal criado:", error);
			}
		});
		client.on(Events.ChannelDelete, async (channel) => {
			console.log("ChannelDelete evento disparado!");
			try {
				const auditLogEntry = await getAuditLogEntry(
					channel.guild,
					AuditLogEvent.ChannelDelete,
					channel.id
				);
				const executor = auditLogEntry ? auditLogEntry.executor : null;
				log.info(
					"servidor",
					`Canal ${channel.name || "Desconhecido"} foi deletado${
						executor ? ` por ${executor.tag}` : ""
					}`
				);
				const channelType =
					channel.type === 0 ? "Texto" : channel.type === 2 ? "Voz" : "Outro";
				const channelName = channel.name || "`Canal Desconhecido`";
				const guildName = channel.guild?.name || "`Servidor Desconhecido`";
				const container = new ContainerBuilder()
					.setAccentColor(corLog("saida"))
					.addTextDisplayComponents((textDisplay) =>
						textDisplay.setContent(
							`## ${guildName} - Canal Deletado\n\n${emoji(
								"channel"
							)} **Canal**\n${channelName}\n\n${emoji(
								"info"
							)} **Tipo**\n${channelType}\n\n${emoji(
								"staff"
							)} **Deletado por**\n${
								executor ? `<@${executor.id}>` : "`Desconhecido`"
							}\n\n${emoji("relogio")} **Horário**\n<t:${Math.floor(
								Date.now() / 1000
							)}:F>`
						)
					)
					.addSeparatorComponents((separator) =>
						separator.setSpacing(SeparatorSpacingSize.Small)
					);
				await enviarLogSeAtivo(
					channel.client,
					channel.guild,
					"geral.log_canal_deletado",
					container
				);
			} catch (error) {
				console.error("❌ Erro ao registrar canal deletado:", error);
			}
		});
		client.on(Events.ChannelUpdate, async (oldChannel, newChannel) => {
			try {
				if (!newChannel.guild || newChannel.isThread?.()) return;
				const mudancas = descreverMudancasCanal(oldChannel, newChannel);
				if (mudancas.campos.length === 0 && mudancas.permissoes.length === 0) return;
				const tipos = [];
				if (mudancas.campos.length) tipos.push(AuditLogEvent.ChannelUpdate);
				if (mudancas.permissoes.length) {
					tipos.push(
						AuditLogEvent.ChannelOverwriteCreate,
						AuditLogEvent.ChannelOverwriteUpdate,
						AuditLogEvent.ChannelOverwriteDelete
					);
				}
				const entrada = await getAuditLogEntry(newChannel.guild, tipos, newChannel.id);
				const executor = entrada?.executor || null;
				const corpo = [
					`## ${newChannel.guild.name} - Canal Atualizado`,
					"",
					`${emoji("channel")} **Canal**\n${newChannel.name} (<#${newChannel.id}>)`,
					"",
					`${emoji("staff")} **Atualizado por**\n${executor ? `<@${executor.id}>` : "`Desconhecido`"}`,
					"",
					...mudancas.campos.flatMap((m) => [m, ""]),
				];
				if (mudancas.permissoes.length) {
					corpo.push(`${emoji("protecao")} **Permissões**`, ...mudancas.permissoes, "");
				}
				corpo.push(`${emoji("relogio")} **Horário**\n<t:${Math.floor(Date.now() / 1000)}:F>`);
				const container = new ContainerBuilder()
					.setAccentColor(corLog("atualizacao"))
					.addTextDisplayComponents((textDisplay) => textDisplay.setContent(corpo.join("\n").slice(0, 3900)))
					.addSeparatorComponents((separator) => separator.setSpacing(SeparatorSpacingSize.Small));
				await enviarLogSeAtivo(newChannel.client, newChannel.guild, "geral.log_canal_atualizado", container);
			} catch (error) {
				console.error("❌ Erro ao registrar canal atualizado:", error);
			}
		});
		client.on(Events.GuildRoleCreate, async (role) => {
			try {
				const entrada = await getAuditLogEntry(role.guild, AuditLogEvent.RoleCreate, role.id);
				const executor = entrada?.executor || null;
				const container = new ContainerBuilder()
					.setAccentColor(corLog("entrada"))
					.addTextDisplayComponents((textDisplay) =>
						textDisplay.setContent(
							[
								`## ${role.guild.name} - Cargo Criado`,
								"",
								`${emoji("flag")} **Cargo**\n${role.name} (<@&${role.id}>)`,
								"",
								`${emoji("cor")} **Cor**\n\`${role.hexColor}\``,
								"",
								`${emoji("info")} **Permissões**\n${resumoPermissoes(role.permissions)}`,
								"",
								`${emoji("staff")} **Criado por**\n${executor ? `<@${executor.id}>` : "`Desconhecido`"}`,
								"",
								`${emoji("relogio")} **Horário**\n<t:${Math.floor(Date.now() / 1000)}:F>`,
							].join("\n")
						)
					)
					.addSeparatorComponents((separator) => separator.setSpacing(SeparatorSpacingSize.Small));
				await enviarLogSeAtivo(role.client, role.guild, "geral.log_cargo_criado", container);
			} catch (error) {
				console.error("❌ Erro ao registrar cargo criado:", error);
			}
		});
		client.on(Events.GuildRoleDelete, async (role) => {
			try {
				const entrada = await getAuditLogEntry(role.guild, AuditLogEvent.RoleDelete, role.id);
				const executor = entrada?.executor || null;
				const container = new ContainerBuilder()
					.setAccentColor(corLog("saida"))
					.addTextDisplayComponents((textDisplay) =>
						textDisplay.setContent(
							[
								`## ${role.guild.name} - Cargo Deletado`,
								"",
								`${emoji("flag")} **Cargo**\n\`${role.name}\``,
								"",
								`${emoji("cor")} **Cor**\n\`${role.hexColor}\``,
								"",
								`${emoji("info")} **Permissões**\n${resumoPermissoes(role.permissions)}`,
								"",
								`${emoji("staff")} **Deletado por**\n${executor ? `<@${executor.id}>` : "`Desconhecido`"}`,
								"",
								`${emoji("relogio")} **Horário**\n<t:${Math.floor(Date.now() / 1000)}:F>`,
							].join("\n")
						)
					)
					.addSeparatorComponents((separator) => separator.setSpacing(SeparatorSpacingSize.Small));
				await enviarLogSeAtivo(role.client, role.guild, "geral.log_cargo_deletado", container);
			} catch (error) {
				console.error("❌ Erro ao registrar cargo deletado:", error);
			}
		});
		client.on(Events.GuildUpdate, async (oldGuild, newGuild) => {
			try {
				const campos = [];
				const comparar = (rotulo, antes, depois) => {
					if ((antes ?? null) !== (depois ?? null)) {
						campos.push(`**${rotulo}**\n\`${antes ?? "nenhum"}\` → \`${depois ?? "nenhum"}\``);
					}
				};
				comparar("Nome", oldGuild.name, newGuild.name);
				comparar("Descrição", oldGuild.description, newGuild.description);
				comparar("URL personalizada", oldGuild.vanityURLCode, newGuild.vanityURLCode);
				comparar("Nível de verificação", oldGuild.verificationLevel, newGuild.verificationLevel);
				comparar("Filtro de conteúdo", oldGuild.explicitContentFilter, newGuild.explicitContentFilter);
				comparar("Notificações padrão", oldGuild.defaultMessageNotifications, newGuild.defaultMessageNotifications);
				if (oldGuild.icon !== newGuild.icon) campos.push("**Ícone**\nAlterado");
				if (oldGuild.banner !== newGuild.banner) campos.push("**Banner**\nAlterado");
				if (oldGuild.splash !== newGuild.splash) campos.push("**Fundo do convite**\nAlterado");
				if (oldGuild.afkChannelId !== newGuild.afkChannelId) {
					campos.push(`**Canal AFK**\n${oldGuild.afkChannelId ? `<#${oldGuild.afkChannelId}>` : "nenhum"} → ${newGuild.afkChannelId ? `<#${newGuild.afkChannelId}>` : "nenhum"}`);
				}
				if (oldGuild.systemChannelId !== newGuild.systemChannelId) {
					campos.push(`**Canal do sistema**\n${oldGuild.systemChannelId ? `<#${oldGuild.systemChannelId}>` : "nenhum"} → ${newGuild.systemChannelId ? `<#${newGuild.systemChannelId}>` : "nenhum"}`);
				}
				if (oldGuild.ownerId !== newGuild.ownerId) {
					campos.push(`**Dono**\n<@${oldGuild.ownerId}> → <@${newGuild.ownerId}>`);
				}
				if (campos.length === 0) return;
				const entrada = await getAuditLogEntry(newGuild, AuditLogEvent.GuildUpdate, newGuild.id);
				const executor = entrada?.executor || null;
				const container = new ContainerBuilder()
					.setAccentColor(corLog("atualizacao"))
					.addTextDisplayComponents((textDisplay) =>
						textDisplay.setContent(
							[
								`## ${newGuild.name} - Servidor Atualizado`,
								"",
								`${emoji("staff")} **Atualizado por**\n${executor ? `<@${executor.id}>` : "`Desconhecido`"}`,
								"",
								...campos.flatMap((c) => [c, ""]),
								`${emoji("relogio")} **Horário**\n<t:${Math.floor(Date.now() / 1000)}:F>`,
							].join("\n")
						)
					)
					.addSeparatorComponents((separator) => separator.setSpacing(SeparatorSpacingSize.Small));
				await enviarLogSeAtivo(newGuild.client, newGuild, "geral.log_atualizacao_servidor", container);
			} catch (error) {
				console.error("❌ Erro ao registrar atualização do servidor:", error);
			}
		});
		client.on(Events.GuildRoleUpdate, async (oldRole, newRole) => {
			console.log("GuildRoleUpdate evento disparado!");
			try {
				const roleLog = await getAuditLogEntry(
					newRole.guild,
					AuditLogEvent.RoleUpdate,
					newRole.id
				);
				if (!roleLog || Date.now() - roleLog.createdTimestamp > 5000) return;
				const updater = roleLog.executor;
				let changes = "";
				if (oldRole.name !== newRole.name) {
					changes += `${emoji("texto")} **Nome**\n\`${oldRole.name}\` → \`${
						newRole.name
					}\`\n\n`;
				}
				if (oldRole.hexColor !== newRole.hexColor) {
					changes += `${emoji("cor")} **Cor**\n\`${oldRole.hexColor}\` → \`${
						newRole.hexColor
					}\`\n\n`;
				}
				if (!oldRole.permissions.equals(newRole.permissions)) {
					const oldPerms = oldRole.permissions.toArray();
					const newPerms = newRole.permissions.toArray();
					const addedPerms = newPerms.filter(
						(perm) => !oldPerms.includes(perm)
					);
					const removedPerms = oldPerms.filter(
						(perm) => !newPerms.includes(perm)
					);
					if (addedPerms.length > 0) {
						changes += `${emoji("add")} **Permissões Adicionadas**\n\`${addedPerms.join(
							", "
						)}\`\n\n`;
					}
					if (removedPerms.length > 0) {
						changes += `${emoji("rem")} **Permissões Removidas**\n\`${removedPerms.join(
							", "
						)}\`\n\n`;
					}
				}
				if (oldRole.mentionable !== newRole.mentionable) {
					changes += `${emoji("flag")} **Mencionável**\n\`${
						oldRole.mentionable
							? `${emoji("certo")} Sim`
							: `${emoji("erro")} Não`
					}\` → \`${
						newRole.mentionable
							? `${emoji("certo")} Sim`
							: `${emoji("erro")} Não`
					}\`\n\n`;
				}
				if (oldRole.hoist !== newRole.hoist) {
					changes += `${emoji("pin")} **Mostrado Separadamente**\n\`${
						oldRole.hoist ? `${emoji("certo")} Sim` : `${emoji("erro")} Não`
					}\` → \`${
						newRole.hoist ? `${emoji("certo")} Sim` : `${emoji("erro")} Não`
					}\`\n\n`;
				}
				if (oldRole.position !== newRole.position) {
					changes += `${emoji("position")} **Posição**\n\`${
						oldRole.position
					}\` → \`${newRole.position}\`\n\n`;
				}
				if (changes.length === 0) return;
				changes += `${emoji("relogio")} **Horário**\n<t:${Math.floor(
					Date.now() / 1000
				)}:F>`;
				const container = new ContainerBuilder()
					.setAccentColor(corLog("atualizacao"))
					.addSeparatorComponents((separator) =>
						separator.setSpacing(SeparatorSpacingSize.Small)
					)
					.addTextDisplayComponents((textDisplay) =>
						textDisplay.setContent(
							`## ${newRole.guild.name} - Cargo Atualizado\n\n${emoji(
								"flag"
							)} **Cargo**\n${newRole.name} (<@&${newRole.id}>)\n\n${emoji(
								"staff"
							)} **Atualizado por**\n${
								updater ? `<@${updater.id}>` : "`Desconhecido`"
							}\n\n${changes}`
						)
					);
				await enviarLogSeAtivo(
					newRole.client,
					newRole.guild,
					"geral.log_cargo_atualizado",
					container
				);
			} catch (error) {
				console.error("❌ Erro ao registrar atualização de cargo:", error);
			}
		});
		client.on(Events.VoiceStateUpdate, async (oldState, newState) => {
			if (
				oldState.channelId &&
				!newState.channelId &&
				!oldState.member?.user.bot
			) {
				try {
					const member = oldState.member;
					const guild = oldState.guild;
					const executor = await detectarDesconexao(oldState);
					if (
						executor &&
						!executor?.bot &&
						executor.id !== member.id
					) {
						const container = new ContainerBuilder()
							.setAccentColor(corLog("saida"))
							.addTextDisplayComponents((textDisplay) =>
								textDisplay.setContent(`## ${guild.name} - Membro Desconectado`)
							)
							.addSeparatorComponents((separator) =>
								separator.setSpacing(SeparatorSpacingSize.Small)
							)
							.addSectionComponents((section) =>
								section
									.addTextDisplayComponents((textDisplay) =>
										textDisplay.setContent(
											`${emoji("users")} **Membro**\n<@${member.id}>\n\`${
												member.user.username
											}\`\n\n${emoji("staff")} **Desconectado por**\n<@${
												executor.id
											}>\n\`${executor.username}\`\n\n${emoji(
												"voice"
											)} **Canal de Origem**\n<#${
												oldState.channelId
											}>\n\n${emoji("relogio")} **Horário**\n<t:${Math.floor(
												Date.now() / 1000
											)}:F>`
										)
									)
									.setThumbnailAccessory((thumbnail) =>
										thumbnail
											.setDescription("Avatar do usuário")
											.setURL(member.user.displayAvatarURL({ dynamic: true }))
									)
							);
						const enviado = await enviarLogSeAtivo(
							client,
							guild,
							"voz.desconectado_call",
							container
						);
					} else {
					}
				} catch (error) {
					console.error("❌ Erro ao registrar desconexão de voz:", error);
				}
			}
		});
	},
};
