const { banconfig } = require("../database/models/banconfig");
const { panelaMembros } = require("../database/models/panela");

async function protecaoAntiBan(executor, alvo) {
	const guildID = alvo.guild.id;
	if (executor.id === alvo.guild.ownerId) return null;
	const [ban, panela] = await Promise.all([banconfig.findOne({ guildID }).lean(), panelaMembros.findOne({ guildID, membroID: alvo.id, tipo_panela: "anti_ban" }).lean()]);
	const furam = ban?.config?.cargos_perm_ban_antiban || [];
	if (furam.some((id) => executor.roles.cache.has(id))) return null;
	if ([ban?.config?.cargo_antiban, ...furam].some((id) => id && alvo.roles.cache.has(id))) return { tipo: "cargo" };
	return panela ? { tipo: "panela", executorID: panela.executorID } : null;
}

module.exports = { protecaoAntiBan };
