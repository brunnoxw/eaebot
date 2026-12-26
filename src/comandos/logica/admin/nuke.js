const textoBot = require("../../../utils/textos").registrar("Nuke", {
	nuke__comando_nuke_esta_desativado: "> {emoji:erro} O comando de nuke está `desativado`, use a Dashboard para ativar o sistema.",
	nuke__voce_nao_tem_permissao: "> {emoji:erro} Você não tem permissão para usar o comando de nuke.",
	nuke__este_canal_nao_esta: "> {emoji:erro} Este canal não está dentro de uma categoria, não pode ser nukado.",
	nuke__canal_nao_pode_ser: "> {emoji:erro} O canal não pode ser nukado, pois não está dentro de uma categoria permitida. Use a `Dashboard` para configurar.",
	nuke__erro_nukar_canal: "> {emoji:erro} Erro ao nukar o canal.",
});

const { PermissionFlagsBits, MessageFlags, ContainerBuilder } =
	require("discord.js");
const { marcarAcaoBot } = require("../../../utils/antinuke");
const { resposta } = require("../../../utils/respostas");
const { ehWhitelistGlobal } = require("../../../utils/whitelistGlobal");
require("../../../utils/functions");

const criarContainer = async (client, mensagem) => {
	const configBot =
		(await client.database.bot.findOne({
			botId: process.env.ID_BOT,
		})) || (await client.database.bot.findOne({}));
	const cor = configBot?.cor_embed || "#FFFFFF";
	return new ContainerBuilder()
		.setAccentColor(parseInt(cor.replace("#", ""), 16))
		.addTextDisplayComponents((t) => t.setContent(mensagem));
};

module.exports = {
	name: "nuke",
	aliases: ["nk"],
	description: "Recria um canal",
	userPermissions: [],
	botPermissions: PermissionFlagsBits.Administrator,
	category: "Admin",
	cooldown: 10,
	dev: false,

	run: async (client, message) => {
		let config = await client.database.nukeconfig.findOne({
			guildID: message.guild.id,
		});

		if (!config) {
			config = new client.database.nukeconfig({
				guildID: message.guild.id,
			});
			await config.save();
		}

		if (!config.ativo) {
			return message
				.reply({
					components: [
						await criarContainer(
							client,
							textoBot("nuke__comando_nuke_esta_desativado")
						),
					],
					flags: MessageFlags.IsComponentsV2,
				})
				.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 30000));
		}

		const temPermCargo = message.member.roles.cache.some((r) =>
			config.perm.cargos_permitidos.includes(r.id)
		);
		const temPermUsuario = config.perm.usuarios_permitidos.includes(
			message.member.id
		);

		const temWhitelistGlobal = await ehWhitelistGlobal(message.guild, message.member.id, "comandos");

		if (!temPermCargo && !temPermUsuario && !temWhitelistGlobal) {
			return message
				.reply({
					components: [
						await criarContainer(
							client,
							textoBot("nuke__voce_nao_tem_permissao")
						),
					],
					flags: MessageFlags.IsComponentsV2,
				})
				.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 15000));
		}

		if (config.verificar_categoria) {
			const categoria = message.channel.parent?.id;

			if (!categoria) {
				return message
					.reply({
						components: [
							await criarContainer(
								client,
								textoBot("nuke__este_canal_nao_esta")
							),
						],
						flags: MessageFlags.IsComponentsV2,
					})
					.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 15000));
			}

			if (!config.categorias_nukes_permitidos.includes(categoria)) {
				return message
					.reply({
						components: [
							await criarContainer(
								client,
								textoBot("nuke__canal_nao_pode_ser")
							),
						],
						flags: MessageFlags.IsComponentsV2,
					})
					.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 15000));
			}
		}

		try {
			const clonado = await message.channel.clone({
				reason: `Canal nukado por ${message.author.tag}`,
			});
			marcarAcaoBot(message.channel.id);
			await message.channel.delete();
			await clonado.send(
				await resposta(
					"nuke_sucesso",
					{
						executor: `<@${message.author.id}>`,
						executor_nome: message.member?.displayName || message.author.username,
						canal: `<#${clonado.id}>`,
					},
					{ guild: message.guild }
				)
			);
		} catch {
			message
				.reply({
					components: [
						await criarContainer(
							client,
							textoBot("nuke__erro_nukar_canal")
						),
					],
					flags: MessageFlags.IsComponentsV2,
				})
				.catch(() => {});
		}
	},
};
