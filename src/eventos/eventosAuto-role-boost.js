const { Events } = require("discord.js");
const { aplicarAutorole, obterConfigAutorole } = require("../utils/autorole");

module.exports = {
	name: Events.GuildMemberUpdate,
	async execute(client, antes, depois) {
		const comecou = antes.premiumSince === null && depois.premiumSince !== null;
		if (!comecou) return;
		if (antes.partial && Date.now() - depois.premiumSinceTimestamp >= 2 * 60 * 1000) return;

		const config = await obterConfigAutorole(client);
		const regra = config?.regras?.boost_server;
		if (!regra?.ativo) return;
		await aplicarAutorole(client, depois, config, {
			cargos: regra.cargos || [],
			remover: config.regras.novo_membro?.cargos || [],
			motivo: "Boostou o servidor",
		});
	},
};
