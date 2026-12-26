const { containerLog, payloadV2 } = require("./componentesV2");
const { corLog } = require("./coresLog");

function cargosEditaveis(membro, ids) {
	const { guild } = membro;
	const topo = guild.members.me?.roles.highest.position ?? -1;
	return (Array.isArray(ids) ? ids : []).filter((id) => {
		const cargo = guild.roles.cache.get(id);
		return cargo && !cargo.managed && cargo.id !== guild.id && cargo.position < topo;
	});
}

async function aplicarAutorole(client, membro, config, { cargos, remover = [], motivo }) {
	const dar = cargosEditaveis(membro, cargos).filter((id) => !membro.roles.cache.has(id));
	const tirar = config.removerCargosAntigos
		? cargosEditaveis(membro, remover).filter((id) => membro.roles.cache.has(id) && !cargos.includes(id))
		: [];
	try {
		if (dar.length) await membro.roles.add(dar, `[Auto-role] ${motivo}`);
		if (tirar.length) await membro.roles.remove(tirar, `[Auto-role] ${motivo}`);
	} catch (e) {
		console.error(`[AUTOROLE] Erro ao atualizar os cargos de ${membro.id}:`, e.message);
		return;
	}
	if (!dar.length && !tirar.length) return;
	const canal = config.canalLogs && membro.guild.channels.cache.get(config.canalLogs);
	if (!canal?.isTextBased?.()) return;
	const lista = (ids) => ids.map((id) => `<@&${id}>`).join(", ");
	await canal
		.send(
			payloadV2(
				containerLog({
					cor: corLog("entrada"),
					titulo: `${membro.guild.name} - Autorole`,
					campos: [
						{ nome: `${emoji("users")} Membro`, valor: `<@${membro.id}>\n\`${membro.user.username}\`` },
						{ nome: `${emoji("info")} Motivo`, valor: motivo },
						{ nome: `${emoji("certo")} Cargos dados`, valor: lista(dar) },
						{ nome: `${emoji("erro")} Cargos removidos`, valor: lista(tirar) },
					],
					thumbnail: membro.user.displayAvatarURL({ size: 128 }),
					timestamp: true,
				})
			)
		)
		.catch((e) => console.error("[AUTOROLE] Erro ao enviar a log:", e.message));
}

async function obterConfigAutorole(client) {
	const doc = await client.database.autorole.findOne({ guildID: process.env.ID_SERVIDOR }).lean();
	return doc?.config?.ativo ? doc.config : null;
}

module.exports = { aplicarAutorole, obterConfigAutorole, cargosEditaveis };
