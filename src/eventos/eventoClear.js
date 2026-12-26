const { Events, PermissionFlagsBits } = require("discord.js");
const { comoAutor } = require("../utils/autoria");
module.exports = {
	name: Events.MessageCreate,
	execute: (client, message) => comoAutor(message.author, "bot", () => limparProprias(client, message)),
};

async function limparProprias(client, message) {
		if (message.author.bot || !message.guild || !message.id) return;
		const clearConfig = await client.database.clearconfig.findOne({
			guildID: message.guild.id,
		});
		if (!clearConfig || !clearConfig.ativo) return;
		const botConfig = await client.database.bot.findOne({
			botId: client.user.id,
		});
		const prefix = botConfig?.prefixo || "!";
		const content = message.content.trim();
		let shouldClear = false;
		if (clearConfig.usarPrefix && content === `${prefix}cl`) {
			shouldClear = true;
		}
		if (
			clearConfig.frasesCustomizadas &&
			clearConfig.frasesCustomizadas.length > 0
		) {
			const fraseEncontrada = clearConfig.frasesCustomizadas.some(
				(frase) =>
					content === frase || content.toLowerCase() === frase.toLowerCase()
			);
			if (fraseEncontrada) {
				shouldClear = true;
			}
		}
		if (!shouldClear) return;
		if (
			!message.guild.members.me.permissions.has(
				PermissionFlagsBits.ManageMessages
			)
		) {
			return;
		}
		try {
			console.log(
				`🔍 Iniciando busca de mensagens do usuário ${message.author.tag}...`
			);
			const firstFetch = await message.channel.messages.fetch({ limit: 100 });
			const firstUserMessages = firstFetch.filter(
				(msg) =>
					msg.author.id === message.author.id &&
					(clearConfig.apagarMensagem || msg.id !== message.id)
			);
			if (firstUserMessages.size === 0) {
				return;
			}
			let totalDeleted = 0;
			try {
				const deleted = await message.channel.bulkDelete(
					firstUserMessages,
					true
				);
				totalDeleted = deleted.size;
				console.log(
					`⚡ ${totalDeleted} mensagens deletadas INSTANTANEAMENTE via bulkDelete`
				);
			} catch (error) {
				console.log(
					"⚠️ BulkDelete falhou no primeiro lote, deletando individualmente..."
				);
				for (const msg of firstUserMessages.values()) {
					try {
						await msg.delete();
						totalDeleted++;
					} catch (err) {
						console.error("Erro ao deletar mensagem:", err.message);
					}
				}
				console.log(
					`⚡ ${totalDeleted} mensagens deletadas INSTANTANEAMENTE (individual)`
				);
			}
			if (totalDeleted < 100) {
				console.log(
					`🔄 Buscando mais mensagens... (${totalDeleted}/100 deletadas)`
				);
				const userMessages = new Map();
				firstUserMessages.forEach((msg) => userMessages.set(msg.id, msg));
				let lastMessageId = firstFetch.last()?.id;
				let tentativas = 1;
				const maxTentativas = 10;
				let tentativasSemEncontrar = 0;
				const maxTentativasSemEncontrar = 3;
				while (
					userMessages.size < 100 &&
					tentativas < maxTentativas &&
					lastMessageId
				) {
					const fetchedMessages = await message.channel.messages.fetch({
						limit: 100,
						before: lastMessageId,
					});
					if (fetchedMessages.size === 0) {
						console.log("📭 Não há mais mensagens para buscar no canal");
						break;
					}
					const newUserMessages = fetchedMessages.filter(
						(msg) => msg.author.id === message.author.id
					);
					if (newUserMessages.size > 0) {
						tentativasSemEncontrar = 0;
						const needed = 100 - userMessages.size;
						const toDelete = Array.from(newUserMessages.values()).slice(
							0,
							needed
						);
						try {
							const deleted = await message.channel.bulkDelete(toDelete, true);
							totalDeleted += deleted.size;
							toDelete.forEach((msg) => userMessages.set(msg.id, msg));
							console.log(
								`📦 Lote ${tentativas + 1}: +${
									deleted.size
								} mensagens deletadas (total: ${totalDeleted})`
							);
						} catch (error) {
							console.log(
								`⚠️ BulkDelete falhou no lote ${
									tentativas + 1
								}, deletando individualmente...`
							);
							for (const msg of toDelete) {
								try {
									await msg.delete();
									totalDeleted++;
									userMessages.set(msg.id, msg);
								} catch (err) {
									console.error("Erro ao deletar mensagem:", err.message);
								}
							}
							console.log(
								`📦 Lote ${
									tentativas + 1
								}: deletado individualmente (total: ${totalDeleted})`
							);
						}
					} else {
						tentativasSemEncontrar++;
						console.log(
							`⚠️ Lote ${
								tentativas + 1
							}: Nenhuma mensagem do usuário encontrada (${tentativasSemEncontrar}/${maxTentativasSemEncontrar})`
						);
						if (tentativasSemEncontrar >= maxTentativasSemEncontrar) {
							console.log(
								`❌ Cancelando busca: ${maxTentativasSemEncontrar} tentativas sem encontrar mensagens do usuário. Total deletado: ${totalDeleted}`
							);
							break;
						}
					}
					lastMessageId = fetchedMessages.last()?.id;
					tentativas++;
					if (userMessages.size >= 100) {
						console.log(
							`✅ Limite de 100 mensagens do usuário alcançado! Total deletado: ${totalDeleted}`
						);
						break;
					}
					if (fetchedMessages.size < 100) {
						console.log(
							`📭 Fim das mensagens do canal alcançado. Total deletado: ${totalDeleted}`
						);
						break;
					}
				}
				console.log(
					`✅ Processo finalizado! ${totalDeleted} mensagens deletadas no total.`
				);
			} else {
				console.log(
					`✅ 100 mensagens deletadas no primeiro lote! Processo finalizado.`
				);
			}
		} catch (error) {
			console.error("Erro no eventoClear:", error);
		}
}
