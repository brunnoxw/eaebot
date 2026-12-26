const client = require("../index");
const voiceTrackingFamilia = require("./voiceStateUpdateFamilia");
module.exports = {
	name: "voiceStateUpdate",
	execute: async (oldState, newState) => {
		try {
			await checkFamiliaCallRecord(oldState, newState);
			await voiceTrackingFamilia.execute(oldState, newState);
		} catch (error) {
			console.error("Erro no evento voiceStateUpdate:", error);
		}
	},
};
async function checkFamiliaCallRecord(oldState, newState) {
	if (oldState.channelId === newState.channelId) return;
	const Familia = client.database.familia;
	if (oldState.channel) {
		await updateCallRecord(oldState.channel);
	}
	if (newState.channel) {
		await updateCallRecord(newState.channel);
	}
}
async function updateCallRecord(channel) {
	try {
		const Familia = client.database.familia;
		const familia = await Familia.findOne({ "call.id": channel.id });
		if (!familia) return;
		const membrosAtuais = channel.members.size;
		const recordAtual = familia.recordCall || 0;
		if (membrosAtuais > recordAtual) {
			await Familia.updateOne(
				{ _id: familia._id },
				{ $set: { recordCall: membrosAtuais } }
			);
			console.log(
				`🏆 Novo record para família ${familia.nome || familia.ownerID}: ${membrosAtuais} membros!`
			);
			const FamiliaConfig = client.database.familiaconfig;
			const config = await FamiliaConfig.obterConfig(channel.guild.id);
		}
	} catch (error) {
		console.error("Erro ao atualizar record da call:", error);
	}
}
