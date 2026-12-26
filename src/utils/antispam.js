const { ChannelType, PermissionFlagsBits } = require("discord.js");
require("./functions");
const { ehIsentoProtecao } = require("./protecaoIsentos");
const { ehWhitelistGlobal } = require("./whitelistGlobal");
const { reservarPunicao } = require("./punicaoRecente");

const DURACAO_MUTE_MS = 5 * 60 * 1000;
const CAMINHO = "protecao.protecao_chat.anti_spam";
const NOME_CARGO = "Mutado";

const criandoCargo = new Map();
const historico = new Map();
const timersDesmute = new Map();

const log = (texto) =>
	global.modo_verbose && console.log(verbose("ANTI-RAID(SPAM)", texto));

const servidorModel = (client) => client.database.servidor;

async function bloquearCanais(guild, cargo) {
	for (const canal of guild.channels.cache.values()) {
		if (canal.isThread?.() || !canal.permissionOverwrites) continue;
		const ehVoz =
			canal.type === ChannelType.GuildVoice ||
			canal.type === ChannelType.GuildStageVoice;
		await canal.permissionOverwrites
			.edit(
				cargo,
				{
					SendMessages: false,
					SendMessagesInThreads: false,
					CreatePublicThreads: false,
					CreatePrivateThreads: false,
					AddReactions: false,
					...(ehVoz || canal.type === ChannelType.GuildCategory
						? { Speak: false }
						: {}),
				},
				{ reason: "[Anti-Raid] Bloqueio do cargo de mute." }
			)
			.catch(() => {});
	}
}

async function obterCargoMute(client, guild, servidor) {
	const id = servidor?.protecao?.protecao_chat?.anti_spam?.cargo_mute;
	const configurado = id ? guild.roles.cache.get(id) : null;
	if (configurado) return configurado;

	if (criandoCargo.has(guild.id)) return criandoCargo.get(guild.id);

	const tarefa = (async () => {
		const me = guild.members.me;
		if (!me?.permissions.has(PermissionFlagsBits.ManageRoles)) {
			throw new Error("sem permissão de Gerenciar Cargos");
		}
		let cargo = guild.roles.cache.find(
			(r) => r.name === NOME_CARGO && !r.managed && r.editable
		);
		if (cargo) {
			log(`Reaproveitando o cargo ${destaque(cargo.name)} (${cargo.id}).`);
		} else {
			cargo = await guild.roles.create({
				name: NOME_CARGO,
				color: 0x808080,
				permissions: [],
				reason: "[Anti-Raid] Cargo de mute criado automaticamente.",
			});
			log(`Cargo de mute criado: ${destaque(cargo.id)}`);
		}
		await bloquearCanais(guild, cargo);
		await servidorModel(client).updateOne(
			{ guildID: guild.id },
			{ $set: { [`${CAMINHO}.cargo_mute`]: cargo.id } }
		);
		return cargo;
	})();

	criandoCargo.set(guild.id, tarefa);
	try {
		return await tarefa;
	} finally {
		criandoCargo.delete(guild.id);
	}
}

async function registrarMute(client, guildId, userId) {
	const modelo = servidorModel(client);
	await modelo.updateOne(
		{ guildID: guildId },
		{ $pull: { [`${CAMINHO}.usuarios_mutados`]: { id: userId } } }
	);
	await modelo.updateOne(
		{ guildID: guildId },
		{
			$push: {
				[`${CAMINHO}.usuarios_mutados`]: { id: userId, timestamp: Date.now() },
			},
		}
	);
}

async function removerRegistroMute(client, guildId, userId) {
	await servidorModel(client).updateOne(
		{ guildID: guildId },
		{ $pull: { [`${CAMINHO}.usuarios_mutados`]: { id: userId } } }
	);
}

function agendarDesmute(client, member, cargo) {
	const chave = `${member.guild.id}_${member.id}`;
	clearTimeout(timersDesmute.get(chave));
	timersDesmute.set(
		chave,
		setTimeout(async () => {
			timersDesmute.delete(chave);
			const atual = await member.guild.members
				.fetch(member.id)
				.catch(() => null);
			if (atual?.roles.cache.has(cargo.id)) {
				await atual.roles
					.remove(cargo, "[Anti-Raid] Desmutado automaticamente.")
					.catch(() => {});
				log(`Mute removido de ${destaque(atual.user.username)} (${atual.id}).`);
			}
			await removerRegistroMute(client, member.guild.id, member.id).catch(
				() => {}
			);
		}, DURACAO_MUTE_MS)
	);
}

async function punir(client, message, servidor, acao, motivo) {
	if (!reservarPunicao(message.guild.id, message.author.id, "protecao")) return false;
	const member = message.member;
	const autor = message.author;
	const razao = `[Anti-Raid] ${motivo}.`;
	const avisar = (texto) =>
		message.channel.send({ content: texto }).catch(() => {});

	if (acao === "warn") {
		await avisar(`${autor}, pare com isso: **${motivo}**.`);
		return true;
	}
	if (acao === "kick") {
		if (!member.kickable) return false;
		await member.kick(razao);
		await avisar(`**${autor.username}** foi expulso por **${motivo}**.`);
		return true;
	}
	if (acao === "ban") {
		if (!member.bannable) return false;
		await member.ban({ reason: razao, deleteMessageSeconds: 60 * 60 });
		await avisar(`**${autor.username}** foi banido por **${motivo}**.`);
		return true;
	}

	if (member.moderatable) {
		try {
			await member.timeout(DURACAO_MUTE_MS, razao);
			await registrarMute(client, message.guild.id, member.id);
			await avisar(
				`${autor}, você foi colocado de **castigo (5 minutos)** por **${motivo}**.`
			);
			return true;
		} catch (err) {
			log(`Erro ao castigar: ${destaque(err.message)}, usando o cargo de mute...`);
		}
	}
	try {
		const cargo = await obterCargoMute(client, message.guild, servidor);
		await member.roles.add(cargo, razao);
		await registrarMute(client, message.guild.id, member.id);
		agendarDesmute(client, member, cargo);
		await avisar(
			`${autor}, você foi **mutado** por **5 minutos** por **${motivo}**.`
		);
		return true;
	} catch (err) {
		log(
			`Não consegui mutar ${destaque(member.user.username)} (${member.id}): ${destaque(err.message)}`
		);
		return false;
	}
}

const isento = (member) =>
	!member ||
	member.id === member.guild.ownerId ||
	member.permissions.has(PermissionFlagsBits.Administrator);

async function verificarMensagem(client, message, servidor) {
	const protecao = servidor?.protecao;
	if (!protecao?.ativo) return false;
	const chat = protecao.protecao_chat || {};
	const member = message.member;
	if (isento(member) || ehIsentoProtecao(protecao, message.author)) return false;
	if (await ehWhitelistGlobal(message.guild, message.author.id, "protecao_servidor")) return false;

	if (chat.anti_spam?.ativo) {
		const max = Math.max(2, Number(chat.anti_spam.max_mensagens) || 5);
		const janela = Math.max(1, Number(chat.anti_spam.tempo_limite) || 10) * 1000;
		const chave = `${message.guild.id}_${message.author.id}`;
		const agora = Date.now();
		const lista = (historico.get(chave) || []).filter((t) => agora - t < janela);
		lista.push(agora);
		historico.set(chave, lista);
		setTimeout(() => {
			const atual = historico.get(chave);
			if (atual?.every((t) => Date.now() - t >= janela))
				historico.delete(chave);
		}, janela + 500);

		if (lista.length >= max) {
			historico.delete(chave);
			await punir(
				client,
				message,
				servidor,
				chat.anti_spam.acao || "mute",
				"Spam"
			).catch((e) => log(`Erro ao punir spam: ${destaque(e.message)}`));
			return true;
		}
	}

	if (chat.anti_mencao?.ativo) {
		const max = Math.max(1, Number(chat.anti_mencao.max_mencoes) || 3);
		const mencoes =
			message.mentions.users.filter((u) => u.id !== message.author.id).size +
			message.mentions.roles.size;
		if (message.mentions.everyone || mencoes > max) {
			await punir(
				client,
				message,
				servidor,
				chat.anti_mencao.acao || "mute",
				message.mentions.everyone ? "Menção a @everyone/@here" : "Menção em massa"
			).catch((e) => log(`Erro ao punir menção: ${destaque(e.message)}`));
			return true;
		}
	}
	return false;
}

async function verificarMutesExpirados(client, guild) {
	const servidor = await servidorModel(client).findOne({ guildID: guild.id });
	const config = servidor?.protecao?.protecao_chat?.anti_spam;
	const mutados = config?.usuarios_mutados || [];
	if (!mutados.length) return;
	const cargo = config.cargo_mute ? guild.roles.cache.get(config.cargo_mute) : null;
	const agora = Date.now();
	for (const mutado of mutados) {
		if (!mutado?.id) continue;
		if (agora - (mutado.timestamp || 0) < DURACAO_MUTE_MS) continue;
		if (cargo) {
			const member = await guild.members.fetch(mutado.id).catch(() => null);
			if (member?.roles.cache.has(cargo.id)) {
				await member.roles
					.remove(cargo, "[Anti-Raid] Desmutado automaticamente.")
					.catch(() => {});
				log(`Mute removido de ${destaque(member.user.username)} (${member.id}).`);
			}
		}
		await removerRegistroMute(client, guild.id, mutado.id).catch(() => {});
	}
}

module.exports = {
	DURACAO_MUTE_MS,
	obterCargoMute,
	verificarMensagem,
	verificarMutesExpirados,
	removerRegistroMute,
};
