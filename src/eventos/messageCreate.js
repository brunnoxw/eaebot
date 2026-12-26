const { Events, PermissionFlagsBits } = require("discord.js");
const { verificarMensagem } = require("../utils/antispam");
const configBot = require("../utils/configBot");
const { comoAutor } = require("../utils/autoria");

const APAGAR_COMANDO_MS = 5000;

module.exports = {
	name: Events.MessageCreate,
	async execute(client, message) {
		if (message.author.bot || !message.guild || !message.id) return;

		const servidor = await client.database.servidor.findOne({
			guildID: message.guild.id,
		});
		if (!servidor) return;

		if (await verificarMensagem(client, message, servidor)) return;
		const botConfig = await client.database.bot.obterConfig(client.user.id);
		const prefix = botConfig.prefixo || "!";
		const mentionprefix = new RegExp(
			`^(<@!?${client.user.id}>|${escapeRegex(prefix)})\\s*`
		);
		if (!mentionprefix.test(message.content)) return;

		const [, nprefix] = message.content.match(mentionprefix);

		const args = message.content.slice(nprefix.length).trim().split(/ +/);
		const cmd = args.shift()?.toLowerCase();

		if (!cmd?.length) {
			if (nprefix.includes(client.user.id)) {
				return message
					.reply({
						content: `Bot desenvolvido especialmente para o servidor \`${message.guild.name}\``,
					})
					.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 20000));
			}
			return;
		}

		const command =
			client.mcommands.get(cmd) ||
			client.mcommands.find((c) => c.aliases?.includes(cmd));
		if (!command) return;

		const checkPerms = async (member, perms, label) => {
			if (!member.permissions.has(perms || [])) {
				const keys = [].concat(perms || []);
				const translated = await Promise.all(
					keys.map(async (p) =>
						traduzir_pt(await getKeyByValue(PermissionFlagsBits, p))
					)
				);
				const final =
					translated.length > 2
						? `${translated.slice(0, -1).join(", ")} ou ${translated.slice(-1)}`
						: translated.join(" ou ");
				await message.reply({
					content: `${label} precisa de \`${final}\` para usar o comando \`${command.name}\`.`,
				});
				return true;
			}
		};

		const member = message.member;
		const bot = message.guild.members.me;
		const devs = (process.env.DEVS || "").split(",").map((id) => id.trim());

		const rbacCmd = await require("../dashboard/rbac").podeUsarComando(
			client,
			message.author.id,
			command,
			"msg"
		);
		if (!rbacCmd.ok) {
			return message
				.reply({ content: `${rbacCmd.motivo}` })
				.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 10000))
				.catch(() => {});
		}

		if (!(rbacCmd.liberado && command.painelLibera) && (await checkPerms(member, command.userPermissions, "Você"))) return;
		if (await checkPerms(bot, command.botPermissions, "Eu")) return;

		const restante = devs.includes(message.author.id) ? 0 : cooldown(message, command);
		if (restante) {
			return message
				.reply({
					content: `-# ${message.author}, aguarde **${restante.toFixed()}** segundos`,
				})
				.catch(() => {});
		}

		try {
			await comoAutor(message.author, "bot", () => command.run(client, message, args, prefix, devs));
		} catch (err) {
			console.error(`[COMANDO] Erro em ${prefix}${command.name}:`, err);
			await message.reply({ content: "Ocorreu um erro ao processar o comando." }).catch(() => {});
		}
		if (configBot.apagarComando()) {
			setTimeout(() => message.delete().catch(() => {}), APAGAR_COMANDO_MS);
		}
	},
};
