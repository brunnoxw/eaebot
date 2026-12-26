const { Events } = require("discord.js");

module.exports = {
	name: Events.GuildMemberUpdate,
	async execute(client, oldMember, newMember) {
		try {
			const guild = newMember.guild;
			if (!guild) return;

			const cfg = await client.database.blcargoconfig.findOne({
				guildID: guild.id,
			});
			if (!cfg || !cfg.ativo) return;

			const estaNaBl = await client.database.blcargo.findOne({
				guildID: guild.id,
				membroID: newMember.id,
			});
			if (!estaNaBl) return;

			const cargosBloq = new Set(cfg.cargos_bloqueados || []);
			if (cargosBloq.size === 0) return;

			const cargosAdd = [];
			for (const [idCargo] of newMember.roles.cache) {
				if (!oldMember.roles.cache.has(idCargo) && cargosBloq.has(idCargo))
					cargosAdd.push(idCargo);
			}

			if (cargosAdd.length === 0) return;

			await newMember.roles
				.remove(
					cargosAdd,
					"[BL-CARGO] Esse membro está na blacklist de cargos."
				)
				.catch(() => {});
		} catch (error) {
			console.error(
				"[BLCARGO] Erro ao aplicar enforcement de cargos bloqueados:",
				error
			);
		}
	},
};
