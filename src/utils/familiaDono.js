const textoBot = require("./textos").registrar("Família (dono saiu)", {
	familiadono__passou: "A família **{familia}** passou para o sub-dono, porque o dono saiu do servidor.",
	familiadono__sem_sub: "O dono da família **{familia}** saiu do servidor e não há sub-dono que possa assumir. A call e o cargo continuam como estão. Para apagar, use a página Família no painel.",
});
const Familia = require("../database/models/familia");
const FamiliaConfig = require("../database/models/familiaconfig");
const { containerLog, payloadV2 } = require("./componentesV2");
const { corLog } = require("./coresLog");
const { saiuDoServidor } = require("./saiuDoServidor");

const PERMISSOES_DONO = { ViewChannel: true, Connect: true, ManageChannels: true, MoveMembers: true };

async function avisarStaff(guild, familia, { texto, cor, novoDono, antigo }) {
	const config = await FamiliaConfig.findOne({ guildID: guild.id }).lean();
	const canal = guild.channels.cache.get(config?.canalLogs);
	if (!canal?.isTextBased()) return false;
	const nome = familia.nome || guild.roles.cache.get(familia.cargo?.id)?.name || "Sem nome";
	return canal
		.send(
			payloadV2(
				containerLog({
					cor: corLog(cor),
					titulo: novoDono ? "Família com novo dono" : "Família sem dono",
					descricao: textoBot(texto, { familia: nome }),
					campos: [
						{ nome: "Dono que saiu:", valor: `<@${antigo}>` },
						...(novoDono ? [{ nome: "Novo dono:", valor: `<@${novoDono}>` }] : []),
					],
					rodape: guild.name,
					timestamp: true,
				})
			)
		)
		.then(() => true, () => false);
}

async function escolherSubDono(guild, familia) {
	for (const id of familia.subOwners || []) {
		if (id === familia.ownerID) continue;
		const membro = await guild.members.fetch(id).catch(() => null);
		if (!membro || membro.user.bot) continue;
		if (await Familia.exists({ ownerID: id })) continue;
		return membro;
	}
	return null;
}

async function passarFamilia(guild, familia) {
	const antigo = familia.ownerID;
	const novo = await escolherSubDono(guild, familia);
	if (!novo) {
		if (familia.avisadoSemDono === antigo) return;
		const avisou = await avisarStaff(guild, familia, { texto: "familiadono__sem_sub", cor: "removeu", antigo });
		if (avisou) await Familia.updateOne({ _id: familia._id }, { $set: { avisadoSemDono: antigo } });
		return;
	}
	const { modifiedCount } = await Familia.updateOne(
		{ _id: familia._id, ownerID: antigo },
		{ $set: { ownerID: novo.id, avisadoSemDono: null }, $pull: { subOwners: novo.id } }
	);
	if (!modifiedCount) return;
	const erro = (oQue) => (e) => console.error(`[FAMILIA] Erro ao ${oQue}:`, e.message);
	const call = guild.channels.cache.get(familia.call?.id);
	if (call) {
		await call.permissionOverwrites.edit(novo.id, PERMISSOES_DONO, { type: 1, reason: "Família: novo dono" }).catch(erro("liberar a call"));
		await call.permissionOverwrites.delete(antigo, "Família: o dono saiu do servidor").catch(erro("tirar o antigo dono da call"));
	}
	const cargo = guild.roles.cache.get(familia.cargo?.id);
	if (cargo && !novo.roles.cache.has(cargo.id)) await novo.roles.add(cargo.id, "Família: novo dono").catch(erro("dar o cargo"));
	await avisarStaff(guild, familia, { texto: "familiadono__passou", cor: "editou", novoDono: novo.id, antigo });
}

async function aoSairDono(guild, userID) {
	if (guild.id !== process.env.ID_SERVIDOR) return;
	await Familia.updateMany({ ownerID: userID }, { $set: { avisadoSemDono: null } });
	for (const familia of await Familia.find({ ownerID: userID }).lean()) await passarFamilia(guild, familia);
}

async function conferirDonos(guild) {
	if (!guild) return;
	for (const familia of await Familia.find({}).lean()) {
		if (await saiuDoServidor(guild, familia.ownerID)) await passarFamilia(guild, familia);
	}
}

module.exports = { aoSairDono, conferirDonos };
