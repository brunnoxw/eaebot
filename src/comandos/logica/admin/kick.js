const textoBot = require("../../../utils/textos").registrar("Kick", {
	kick__desligado: "> {emoji:erro} O comando de kick está desligado. Ligue na **Dashboard**, em Bans & Blacklists → Kick.",
	kick__sem_permissao: "> {emoji:erro} Seu cargo não pode expulsar membros.",
	kick__sem_membro: "> {emoji:erro} Diga quem vai ser expulso.\n-# {prefix}kick `<@usuário> <motivo>`",
	kick__nao_encontrado: "> {emoji:erro} Não achei esse membro no servidor.",
	kick__bot: "> {emoji:erro} Não dá para expulsar bots por este comando.",
	kick__a_si_mesmo: "> {emoji:erro} Você não pode expulsar a si mesmo.",
	kick__dono: "> {emoji:erro} O dono do servidor não pode ser expulso.",
	kick__hierarquia: "> {emoji:erro} O cargo dessa pessoa é igual ou maior que o seu.",
	kick__protegido: "> {emoji:erro} Essa pessoa tem Anti-Ban, então também não pode ser expulsa.",
	kick__bot_abaixo: "> {emoji:erro} O cargo dessa pessoa está acima do meu. Suba o meu cargo na lista do servidor.",
	kick__limite: "> {emoji:erro} Você já usou seus `{limite}` kicks.{renova}",
	kick__renova: "\n-# Seu limite renova {quando}.",
	kick__erro: "> {emoji:erro} Não consegui expulsar: {erro}",
	kick__expirou: "> {emoji:relogio} Ninguém confirmou a tempo. O kick foi cancelado.",
});

const { PermissionFlagsBits } = require("discord.js");
const { kicks } = require("../../../database/models/kickconfig");
const { protecaoAntiBan } = require("../../../utils/antiBan");
const { paraV2 } = require("../../../utils/componentesV2");
const { obterConfig, verificarLimiteKick } = require("../../../utils/limiteKicks");
const { resposta } = require("../../../utils/respostas");
const V2 = require("../../../utils/mensagensV2");

const CONFIRMAR_MS = 30_000;
const AVISO_MS = 15_000;
const SEM_MOTIVO = "Nenhum motivo informado";

async function impedimento(executor, alvo, config) {
	const { guild } = alvo;
	if (alvo.user.bot) return textoBot("kick__bot");
	if (alvo.id === executor.id) return textoBot("kick__a_si_mesmo");
	if (alvo.id === guild.ownerId) return textoBot("kick__dono");
	if (executor.id !== guild.ownerId && executor.roles.highest.comparePositionTo(alvo.roles.highest) <= 0) return textoBot("kick__hierarquia");
	if (await protecaoAntiBan(executor, alvo)) return textoBot("kick__protegido");
	if (!alvo.kickable) return textoBot("kick__bot_abaixo");
	const limite = await verificarLimiteKick(executor, config);
	if (limite.motivo === "sem_cargo") return textoBot("kick__sem_permissao");
	if (limite.motivo === "limite") {
		const renova = limite.renova_em ? textoBot("kick__renova", { quando: `<t:${Math.floor(limite.renova_em / 1000)}:R>` }) : "";
		return textoBot("kick__limite", { limite: limite.limite, renova });
	}
	return null;
}

async function expulsar(executor, alvo, motivo, config, vars) {
	const registro = await kicks.create({ guildID: alvo.guild.id, executorID: executor.id, membroID: alvo.id, motivo });
	const dm = config.avisar_dm ? await alvo.send(await resposta("kick_dm", vars, { guild: alvo.guild })).catch(() => null) : null;
	try {
		await alvo.kick(motivo);
	} catch (erro) {
		await kicks.deleteOne({ _id: registro._id });
		await dm?.delete().catch(() => {});
		throw erro;
	}
}

module.exports = {
	name: "kick",
	aliases: ["expulsar"],
	description: "Expulsa um membro do servidor",
	userPermissions: [PermissionFlagsBits.SendMessages],
	botPermissions: [PermissionFlagsBits.KickMembers],
	category: "Admin",
	cooldown: 5,
	dev: false,
	impedimento,
	expulsar,
	run: async (client, message, args, prefix) => {
		const { guild } = message;
		const avisar = async (texto) => {
			const msg = await message.reply({ ...paraV2(texto), allowedMentions: { parse: [] } });
			setTimeout(() => msg.delete().catch(() => {}), AVISO_MS);
		};
		const config = await obterConfig(guild.id);
		if (!config.ativo) return avisar(textoBot("kick__desligado"));
		const executor = message.member;
		if ((await verificarLimiteKick(executor, config)).motivo === "sem_cargo") return avisar(textoBot("kick__sem_permissao"));
		if (!args[0]) return avisar(textoBot("kick__sem_membro", { prefix }));
		const alvoID = args[0].match(/^(?:<@!?)?(\d{17,20})>?$/)?.[1];
		const alvo = alvoID ? await guild.members.fetch(alvoID).catch(() => null) : null;
		if (!alvo) return avisar(textoBot("kick__nao_encontrado"));
		const bloqueio = await impedimento(executor, alvo, config);
		if (bloqueio) return avisar(bloqueio);

		const motivo = args.slice(1).join(" ").trim().slice(0, 400) || SEM_MOTIVO;
		const vars = { ...V2.varsUsuario(alvo.user, alvo), executor: `<@${executor.id}>`, executor_nome: executor.displayName, motivo };
		const acoes = { confirmar: { customId: `kick:sim:${alvo.id}` }, cancelar: { customId: `kick:nao:${alvo.id}` } };
		const pergunta = await message.reply(await resposta("kick_confirmar", vars, { guild, acoes }));
		const trocar = (payload) => pergunta.edit({ ...payload, allowedMentions: { parse: [] } }).catch(() => {});

		const clique = await pergunta.awaitMessageComponent({ time: CONFIRMAR_MS, filter: (i) => i.user.id === executor.id }).catch(() => null);
		if (!clique) {
			await trocar(paraV2(textoBot("kick__expirou")));
			setTimeout(() => pergunta.delete().catch(() => {}), AVISO_MS);
			return;
		}
		await clique.deferUpdate().catch(() => {});
		if (clique.customId.startsWith("kick:nao")) return pergunta.delete().catch(() => {});

		const [agora, quem, membro] = await Promise.all([obterConfig(guild.id), guild.members.fetch({ user: executor.id, force: true }).catch(() => null), guild.members.fetch({ user: alvo.id, force: true }).catch(() => null)]);
		const problema = !agora.ativo ? textoBot("kick__desligado") : !quem ? textoBot("kick__sem_permissao") : !membro ? textoBot("kick__nao_encontrado") : await impedimento(quem, membro, agora);
		if (problema) return trocar(paraV2(problema));
		try {
			await expulsar(quem, membro, motivo, agora, vars);
		} catch (erro) {
			console.error("[KICK] Erro ao expulsar:", erro);
			return trocar(paraV2(textoBot("kick__erro", { erro: erro.message })));
		}
		const { usados, limite } = await verificarLimiteKick(quem, agora);
		return trocar(await resposta("kick_sucesso", { ...vars, uso: limite === null ? "sem limite" : `${usados}/${limite}` }, { guild }));
	},
};
