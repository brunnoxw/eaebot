const textoBot = require("../../../utils/textos").registrar("Lock", {
	lock__canal_invalido: "> {emoji:erro} Escolha um canal de texto ou de anúncios.",
	lock__sem_acesso: "> {emoji:erro} Você não tem acesso a esse canal.",
	lock__falta_permissao: "> {emoji:erro} Preciso de **Gerenciar canais** e **Gerenciar cargos** em {canal}.",
	lock__ja_trancado: "> {emoji:lock} {canal} já está trancado.",
	lock__ja_aberto: "> {emoji:unlock} {canal} já está aberto.",
	lock__trancado: "> {emoji:lock} {canal} foi trancado.",
	lock__destrancado: "> {emoji:unlock} {canal} foi destrancado.",
	lock__erro: "> {emoji:erro} Não consegui mudar o canal: {erro}",
});

const { ChannelType, PermissionFlagsBits: P } = require("discord.js");
const { paraV2 } = require("../../../utils/componentesV2");
const { resposta } = require("../../../utils/respostas");
const { trancar, destrancar } = require("../../../utils/trancarCanal");

const TIPOS = [ChannelType.GuildText, ChannelType.GuildAnnouncement];
const AVISO_MS = 15_000;

function separarCanal(message, args) {
	const id = args[0]?.match(/^(?:<#)?(\d{17,20})>?$/)?.[1];
	return { canal: id ? message.guild.channels.cache.get(id) : message.channel, motivo: (id ? args.slice(1) : args).join(" ").trim().slice(0, 400) };
}

async function mudar(message, args, fechar) {
	const { guild, member } = message;
	const { canal, motivo } = separarCanal(message, args);
	const avisar = async (texto) => {
		const msg = await message.reply({ ...paraV2(texto), allowedMentions: { parse: [] } });
		setTimeout(() => msg.delete().catch(() => {}), AVISO_MS);
	};
	if (!canal || !TIPOS.includes(canal.type)) return avisar(textoBot("lock__canal_invalido"));
	const vars = { canal: `<#${canal.id}>` };
	if (!canal.permissionsFor(member)?.has(P.ViewChannel)) return avisar(textoBot("lock__sem_acesso"));
	if (!canal.permissionsFor(guild.members.me)?.has([P.ViewChannel, P.ManageChannels, P.ManageRoles])) return avisar(textoBot("lock__falta_permissao", vars));
	let mudou;
	try {
		mudou = await (fechar ? trancar : destrancar)(canal, motivo || `Canal ${fechar ? "trancado" : "destrancado"}`);
	} catch (erro) {
		console.error("[LOCK] Erro ao mudar o canal:", erro);
		return avisar(textoBot("lock__erro", { erro: erro.message }));
	}
	if (!mudou) return avisar(textoBot(fechar ? "lock__ja_trancado" : "lock__ja_aberto", vars));
	const mensagem = await resposta(
		fechar ? "canal_trancado" : "canal_destrancado",
		{ ...vars, executor: `<@${member.id}>`, executor_nome: member.displayName, motivo: motivo || "Nenhum motivo informado" },
		{ guild }
	);
	if (canal.id === message.channel.id) return message.reply(mensagem);
	await canal.send(mensagem).catch(() => {});
	return avisar(textoBot(fechar ? "lock__trancado" : "lock__destrancado", vars));
}

const base = {
	userPermissions: [P.ManageChannels],
	painelLibera: true,
	botPermissions: [P.ManageChannels, P.ManageRoles],
	category: "Admin",
	cooldown: 3,
	dev: false,
};

module.exports = {
	mudar,
	lock: { ...base, name: "lock", aliases: ["trancar"], description: "Tranca um canal: os membros param de mandar mensagem", run: (client, message, args) => mudar(message, args, true) },
	unlock: { ...base, name: "unlock", aliases: ["destrancar"], description: "Destranca um canal trancado", run: (client, message, args) => mudar(message, args, false) },
};
