const { PermissionFlagsBits } = require("discord.js");

async function publicarPainel(guild, onde, payload) {
	const canal = guild.channels.cache.get(onde?.canal);
	if (!canal?.isTextBased()) throw new Error("Escolha o canal do painel e salve antes de publicar.");
	const falta = [
		[PermissionFlagsBits.ViewChannel, "Ver canal"],
		[PermissionFlagsBits.SendMessages, "Enviar mensagens"],
		[PermissionFlagsBits.ReadMessageHistory, "Ver histórico"],
	].filter(([p]) => !canal.permissionsFor(guild.members.me)?.has(p));
	if (falta.length) throw new Error(`O bot não tem em #${canal.name}: ${falta.map(([, n]) => n).join(", ")}.`);

	const antiga = onde.message_id ? await canal.messages.fetch(onde.message_id).catch(() => null) : null;
	if (antiga?.editable) return antiga.edit({ ...payload, attachments: [] });
	return canal.send(payload);
}

async function apagarPainel(guild, onde) {
	if (!onde?.canal || !onde.message_id) return;
	const msg = await guild.channels.cache.get(onde.canal)?.messages?.fetch(onde.message_id).catch(() => null);
	await msg?.delete().catch(() => {});
}

module.exports = { publicarPainel, apagarPainel };
