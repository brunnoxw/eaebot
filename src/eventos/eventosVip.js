const textoBot = require("../utils/textos").registrar("VIP (botões)", {
	eventosvip__voce_nao_pode_gerenciar: "{emoji:erro} Você não pode gerenciar o VIP de outro usuário!",
	eventosvip__configuracao_vip_nao_encontrada: "{emoji:erro} Configuração VIP não encontrada!",
	eventosvip__voce_nao_possui_vip: "{emoji:erro} Você não possui VIP ativo!",
	eventosvip__voce_possui_uma_call: "{emoji:erro} Você já possui uma call VIP criada!",
	eventosvip__categoria_vip_nao_configurada: "{emoji:erro} Categoria VIP não configurada! Contate a administração.",
	eventosvip__voce_possui_cargo_vip: "{emoji:erro} Você já possui um cargo VIP criado!",
	eventosvip__tipo_vip_nao_encontrado: "{emoji:erro} Tipo VIP não encontrado! Contate a administração.",
	eventosvip__voce_nao_possui_uma: "{emoji:erro} Você não possui uma call VIP para deletar!",
	eventosvip__voce_nao_possui_cargo: "{emoji:erro} Você não possui um cargo VIP para deletar!",
});

const {
	EmbedBuilder,
	ChannelType,
	PermissionsBitField,
	MessageFlags,
} = require("discord.js");
const UserVip = require("../database/models/uservip");
const { corLog } = require("../utils/coresLog");
const INTERVALO_VERIFICACAO = 3600000;
function iniciarVerificacaoVips(client) {
	console.log("[🤖] Sistema de verificação VIP iniciado");
	setTimeout(() => verificarVipsExpirados(client), 10000);
	setInterval(() => verificarVipsExpirados(client), INTERVALO_VERIFICACAO);
}
module.exports = {
	name: "interactionCreate",
	async execute(client, interaction) {
		if (!interaction.isButton() && !interaction.isStringSelectMenu()) return;
		const { customId } = interaction;
		if (customId.startsWith("meuvip_")) {
			await handleVipInteraction(interaction);
		}
	},
	iniciarVerificacaoVips,
};
async function handleVipInteraction(interaction) {
	const { customId, client } = interaction;
	try {
		if (customId.startsWith("meuvip_create_call_")) {
			const userId = customId.replace("meuvip_create_call_", "");
			await createMyVipCall(interaction, client, userId);
		} else if (customId.startsWith("meuvip_create_role_")) {
			const userId = customId.replace("meuvip_create_role_", "");
			await createMyVipRole(interaction, client, userId);
		} else if (customId.startsWith("meuvip_delete_call_")) {
			const userId = customId.replace("meuvip_delete_call_", "");
			await deleteMyVipCall(interaction, client, userId);
		} else if (customId.startsWith("meuvip_delete_role_")) {
			const userId = customId.replace("meuvip_delete_role_", "");
			await deleteMyVipRole(interaction, client, userId);
		}
	} catch (error) {
		console.error("Erro no evento VIP:", error);
		if (!interaction.replied && !interaction.deferred) {
			const errorEmbed = new EmbedBuilder()
				.setTitle("Erro no Sistema VIP")
				.setDescription("Ocorreu um erro ao processar a interação VIP.")
				.setColor(0xff7a7a)
				.setTimestamp();
			try {
				await interaction.reply({
					embeds: [errorEmbed],
					flags: MessageFlags.Ephemeral,
				});
			} catch (replyError) {
				console.error("Erro ao responder interação:", replyError);
			}
		}
	}
}
async function createMyVipCall(interaction, client, userId) {
	try {
		if (interaction.user.id !== userId) {
			return interaction.reply({
				content: textoBot("eventosvip__voce_nao_pode_gerenciar"),
				flags: MessageFlags.Ephemeral,
			});
		}
		await interaction.deferReply({ flags: MessageFlags.Ephemeral });
		const vipData = await client.database.vip.findOne({
			guildID: interaction.guild.id,
		});
		if (!vipData) {
			return interaction.editReply({
				content: textoBot("eventosvip__configuracao_vip_nao_encontrada"),
			});
		}
		const userVip = await UserVip.findOne({
			userID: userId,
			guildID: interaction.guild.id,
			ativo: true,
		});
		if (!userVip) {
			return interaction.editReply({
				content: textoBot("eventosvip__voce_nao_possui_vip"),
			});
		}
		if (userVip.call && userVip.call.id) {
			return interaction.editReply({
				content: textoBot("eventosvip__voce_possui_uma_call"),
			});
		}
		const tipoVip = vipData.tiposVip.find((t) => t.nome === userVip.tipoVip);
		if (!tipoVip || !tipoVip.categoria) {
			return interaction.editReply({
				content: textoBot("eventosvip__categoria_vip_nao_configurada"),
			});
		}
		const member = await interaction.guild.members.fetch(userId);
		const canal = await interaction.guild.channels.create({
			name: `💎 VIP | ${member.user.username}`,
			type: ChannelType.GuildVoice,
			parent: tipoVip.categoria,
			permissionOverwrites: [
				{
					id: interaction.guild.id,
					deny: [PermissionsBitField.Flags.ViewChannel],
				},
				{
					id: userId,
					allow: [
						PermissionsBitField.Flags.ViewChannel,
						PermissionsBitField.Flags.Connect,
						PermissionsBitField.Flags.Speak,
						PermissionsBitField.Flags.Stream,
						PermissionsBitField.Flags.MoveMembers,
						PermissionsBitField.Flags.MuteMembers,
						PermissionsBitField.Flags.DeafenMembers,
					],
				},
			],
			userLimit: 10,
		});
		userVip.call = {
			id: canal.id,
			nome: canal.name,
		};
		await userVip.save();
		const successEmbed = new EmbedBuilder()
			.setTitle("Call VIP Criada!")
			.setDescription(`Sua call VIP foi criada com sucesso!`)
			.addFields([
				{ name: "Canal", value: `${canal}`, inline: true },
				{ name: "Limite", value: "10 pessoas", inline: true },
			])
			.setColor(0xffffff)
			.setTimestamp();
		await interaction.editReply({ embeds: [successEmbed] });
		if (vipData.configuracoes.canalLogs) {
			try {
				const logChannel = interaction.guild.channels.cache.get(
					vipData.configuracoes.canalLogs
				);
				if (logChannel) {
					const logEmbed = new EmbedBuilder()
						.setTitle("Call VIP Criada")
						.setDescription(
							`**Usuário:** ${member.user.tag}\n**Canal:** ${canal}`
						)
						.setColor(corLog("criou"))
						.setTimestamp();
					await logChannel.send({ embeds: [logEmbed] });
				}
			} catch (error) {
				console.error("Erro ao enviar log:", error);
			}
		}
	} catch (error) {
		console.error("Erro ao criar call VIP:", error);
		if (!interaction.replied && !interaction.deferred) {
			await interaction.reply({
				content: `Erro ao criar call VIP: ${error.message}`,
				flags: MessageFlags.Ephemeral,
			});
		} else {
			await interaction.editReply({
				content: `Erro ao criar call VIP: ${error.message}`,
			});
		}
	}
}
async function createMyVipRole(interaction, client, userId) {
	try {
		if (interaction.user.id !== userId) {
			return interaction.reply({
				content: textoBot("eventosvip__voce_nao_pode_gerenciar"),
				flags: MessageFlags.Ephemeral,
			});
		}
		await interaction.deferReply({ flags: MessageFlags.Ephemeral });
		const vipData = await client.database.vip.findOne({
			guildID: interaction.guild.id,
		});
		if (!vipData) {
			return interaction.editReply({
				content: textoBot("eventosvip__configuracao_vip_nao_encontrada"),
			});
		}
		const userVip = await UserVip.findOne({
			userID: userId,
			guildID: interaction.guild.id,
			ativo: true,
		});
		if (!userVip) {
			return interaction.editReply({
				content: textoBot("eventosvip__voce_nao_possui_vip"),
			});
		}
		if (userVip.cargo && userVip.cargo.id) {
			return interaction.editReply({
				content: textoBot("eventosvip__voce_possui_cargo_vip"),
			});
		}
		const tipoVip = vipData.tiposVip.find((t) => t.nome === userVip.tipoVip);
		if (!tipoVip) {
			return interaction.editReply({
				content: textoBot("eventosvip__tipo_vip_nao_encontrado"),
			});
		}
		const member = await interaction.guild.members.fetch(userId);
		const cargo = await interaction.guild.roles.create({
			name: `💎 ${member.user.username}`,
			color: tipoVip.cor || "#FFD700",
			hoist: true,
			mentionable: false,
			reason: `Cargo VIP criado por ${member.user.tag}`,
		});
		await member.roles.add(cargo);
		if (tipoVip.cargoSeparador) {
			try {
				const separadorRole = interaction.guild.roles.cache.get(
					tipoVip.cargoSeparador
				);
				if (separadorRole) {
					await cargo.setPosition(separadorRole.position - 1);
				}
			} catch (error) {
				console.error("Erro ao posicionar cargo:", error);
			}
		}
		userVip.cargo = {
			id: cargo.id,
			nome: cargo.name,
			emoji: "💎",
		};
		await userVip.save();
		const successEmbed = new EmbedBuilder()
			.setTitle("Cargo VIP Criado!")
			.setDescription(`Seu cargo VIP foi criado com sucesso!`)
			.addFields([
				{ name: "Cargo", value: `${cargo}`, inline: true },
				{ name: "Cor", value: cargo.hexColor, inline: true },
			])
			.setColor(cargo.color)
			.setTimestamp();
		await interaction.editReply({ embeds: [successEmbed] });
		if (vipData.configuracoes.canalLogs) {
			try {
				const logChannel = interaction.guild.channels.cache.get(
					vipData.configuracoes.canalLogs
				);
				if (logChannel) {
					const logEmbed = new EmbedBuilder()
						.setTitle("Cargo VIP Criado")
						.setDescription(
							`**Usuário:** ${member.user.tag}\n**Cargo:** ${cargo}`
						)
						.setColor(corLog("criou"))
						.setTimestamp();
					await logChannel.send({ embeds: [logEmbed] });
				}
			} catch (error) {
				console.error("Erro ao enviar log:", error);
			}
		}
	} catch (error) {
		console.error("Erro ao criar cargo VIP:", error);
		if (!interaction.replied && !interaction.deferred) {
			await interaction.reply({
				content: `Erro ao criar cargo VIP: ${error.message}`,
				flags: MessageFlags.Ephemeral,
			});
		} else {
			await interaction.editReply({
				content: `Erro ao criar cargo VIP: ${error.message}`,
			});
		}
	}
}
async function deleteMyVipCall(interaction, client, userId) {
	try {
		if (interaction.user.id !== userId) {
			return interaction.reply({
				content: textoBot("eventosvip__voce_nao_pode_gerenciar"),
				flags: MessageFlags.Ephemeral,
			});
		}
		await interaction.deferReply({ flags: MessageFlags.Ephemeral });
		const userVip = await UserVip.findOne({
			userID: userId,
			guildID: interaction.guild.id,
			ativo: true,
		});
		if (!userVip || !userVip.call || !userVip.call.id) {
			return interaction.editReply({
				content: textoBot("eventosvip__voce_nao_possui_uma"),
			});
		}
		const canal = interaction.guild.channels.cache.get(userVip.call.id);
		if (canal) {
			await canal.delete("Call VIP deletada pelo usuário");
		}
		userVip.call = {
			id: null,
			nome: null,
		};
		await userVip.save();
		const successEmbed = new EmbedBuilder()
			.setTitle("Call VIP Deletada!")
			.setDescription("Sua call VIP foi deletada com sucesso!")
			.setColor(0xffffff)
			.setTimestamp();
		await interaction.editReply({ embeds: [successEmbed] });
	} catch (error) {
		console.error("Erro ao deletar call VIP:", error);
		await interaction.editReply({
			content: `Erro ao deletar call VIP: ${error.message}`,
		});
	}
}
async function deleteMyVipRole(interaction, client, userId) {
	try {
		if (interaction.user.id !== userId) {
			return interaction.reply({
				content: textoBot("eventosvip__voce_nao_pode_gerenciar"),
				flags: MessageFlags.Ephemeral,
			});
		}
		await interaction.deferReply({ flags: MessageFlags.Ephemeral });
		const userVip = await UserVip.findOne({
			userID: userId,
			guildID: interaction.guild.id,
			ativo: true,
		});
		if (!userVip || !userVip.cargo || !userVip.cargo.id) {
			return interaction.editReply({
				content: textoBot("eventosvip__voce_nao_possui_cargo"),
			});
		}
		const cargo = interaction.guild.roles.cache.get(userVip.cargo.id);
		if (cargo) {
			await cargo.delete("Cargo VIP deletado pelo usuário");
		}
		userVip.cargo = {
			id: null,
			nome: null,
			emoji: null,
		};
		await userVip.save();
		const successEmbed = new EmbedBuilder()
			.setTitle("Cargo VIP Deletado!")
			.setDescription("Seu cargo VIP foi deletado com sucesso!")
			.setColor(0xffffff)
			.setTimestamp();
		await interaction.editReply({ embeds: [successEmbed] });
	} catch (error) {
		console.error("Erro ao deletar cargo VIP:", error);
		await interaction.editReply({
			content: `Erro ao deletar cargo VIP: ${error.message}`,
		});
	}
}
async function verificarVipsExpirados(client) {
	const { verificarVips } = require("../utils/vip");
	for (const guild of client.guilds.cache.values()) {
		await verificarVips(guild).catch((error) => console.error(`[VIP] Erro ao verificar ${guild.name}:`, error));
	}
}
module.exports.iniciarVerificacaoVips = iniciarVerificacaoVips;
