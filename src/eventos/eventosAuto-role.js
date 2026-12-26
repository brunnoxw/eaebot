const { Events } = require("discord.js");
const { aplicarAutorole, obterConfigAutorole } = require("../utils/autorole");

module.exports = {
	name: Events.GuildMemberAdd,
	async execute(client, membro) {
		const config = await obterConfigAutorole(client);
		const regra = config?.regras?.novo_membro;
		if (!regra?.ativo) return;
		await aplicarAutorole(client, membro, config, { cargos: regra.cargos || [], motivo: "Novo membro" });
	},
};
