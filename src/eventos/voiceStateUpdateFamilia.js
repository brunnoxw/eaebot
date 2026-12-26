const { Events } = require("discord.js");
const Familia = require("../database/models/familia");
const familiaCallCache = new Map();
async function atualizarTempoFamilia(familiaId, membrosAtuais) {
	try {
		const familia = await Familia.findById(familiaId);
		if (!familia) return;
		const agora = new Date();
		const cache = familiaCallCache.get(familiaId);
		if (cache && cache.membrosAtuais > 0 && cache.ultimaAtualizacao) {
			const tempoDecorrido = Math.floor(
				(agora - cache.ultimaAtualizacao) / 1000
			);
			familia.tempoTotalCall += tempoDecorrido;
			if (familia.tempoTotalCall > familia.recordTempo) {
				familia.recordTempo = familia.tempoTotalCall;
			}
		}
		familia.membrosAtuaisCall = membrosAtuais;
		familia.ultimaAtualizacaoTempo = membrosAtuais > 0 ? agora : null;
		await familia.save();
		familiaCallCache.set(familiaId, {
			membrosAtuais,
			ultimaAtualizacao: membrosAtuais > 0 ? agora : null,
		});
	} catch (error) {
		console.error(
			`[TRACKING] Erro ao atualizar tempo da família ${familiaId}:`,
			error
		);
	}
}
function contarMembrosCall(channel) {
	if (!channel) return 0;
	return channel.members.filter((m) => !m.user.bot).size;
}
module.exports = {
	name: Events.VoiceStateUpdate,
	async execute(oldState, newState) {
		try {
			const guild = newState.guild || oldState.guild;
			if (!guild) return;
			const oldChannel = oldState.channel;
			const newChannel = newState.channel;
			if (oldChannel?.id === newChannel?.id) return;
			const channelsToCheck = new Set();
			if (oldChannel) channelsToCheck.add(oldChannel.id);
			if (newChannel) channelsToCheck.add(newChannel.id);
			for (const channelId of channelsToCheck) {
				const channel = guild.channels.cache.get(channelId);
				if (!channel) continue;
				const familia = await Familia.findOne({ "call.id": channelId });
				if (!familia) continue;
				const membrosAtuais = contarMembrosCall(channel);
				if (membrosAtuais > familia.recordCall) {
					familia.recordCall = membrosAtuais;
					await familia.save();
				}
				await atualizarTempoFamilia(familia._id.toString(), membrosAtuais);
			}
		} catch (error) {
			console.error("[TRACKING] Erro no voiceStateUpdate:", error);
		}
	},
	async inicializarTracking(client) {
		try {
			console.log("[TRACKING] Inicializando sistema de tracking...");
			const familias = await Familia.find({ "call.id": { $ne: null } });
			for (const familia of familias) {
				const guild = client.guilds.cache.first();
				if (!guild) continue;
				const channel = guild.channels.cache.get(familia.call.id);
				if (!channel) {
					familia.membrosAtuaisCall = 0;
					familia.ultimaAtualizacaoTempo = null;
					await familia.save();
					continue;
				}
				const membrosAtuais = contarMembrosCall(channel);
				familia.membrosAtuaisCall = membrosAtuais;
				familia.ultimaAtualizacaoTempo = membrosAtuais > 0 ? new Date() : null;
				await familia.save();
				familiaCallCache.set(familia._id.toString(), {
					membrosAtuais,
					ultimaAtualizacao: membrosAtuais > 0 ? new Date() : null,
				});
			}
			console.log(
				`[TRACKING] Sistema inicializado com ${familias.length} famílias`
			);
		} catch (error) {
			console.error("[TRACKING] Erro ao inicializar tracking:", error);
		}
	},
	async atualizarTodosTempos() {
		try {
			const familiasAtivas = await Familia.find({
				membrosAtuaisCall: { $gt: 0 },
			});
			for (const familia of familiasAtivas) {
				await atualizarTempoFamilia(
					familia._id.toString(),
					familia.membrosAtuaisCall
				);
			}
		} catch (error) {
			console.error("[TRACKING] Erro ao atualizar tempos:", error);
		}
	},
};
