const { Events } = require("discord.js");
const Whitelist = require("../database/models/whitelist");
const { aoSairDoServidor: ticketsAoSair } = require("./eventosTickets");
const { aoSairDono } = require("../utils/familiaDono");

async function limparVerificacao(guild, userID) {
	const config = await Whitelist.findOne({ guildID: guild.id }).lean();
	if (!config) return;
	const soMarcado = config.configuracoes?.somenteUsuarioMarcado;
	const presos = (config.pedidos || []).filter(
		(p) => p.status === "pendente" && (p.userID === userID || (soMarcado && p.usuarioMarcado === userID))
	);
	if (!presos.length) return;
	await Whitelist.updateOne({ _id: config._id }, { $pull: { pedidos: { _id: { $in: presos.map((p) => p._id) }, status: "pendente" } } });
	for (const { channelId, messageId } of presos) {
		if (!channelId || !messageId) continue;
		await guild.channels.cache.get(channelId)?.messages?.delete(messageId).catch(() => {});
	}
}

module.exports = {
	name: Events.GuildMemberRemove,
	async execute(client, member) {
		const tarefas = await Promise.allSettled([limparVerificacao, ticketsAoSair, aoSairDono].map((fn) => fn(member.guild, member.id)));
		for (const t of tarefas) if (t.status === "rejected") console.error("[SAÍDA]", t.reason);
	},
};
