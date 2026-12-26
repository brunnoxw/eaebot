const {
	gerenciarcargosconfig,
} = require("../database/models/gerenciarcargosconfig");
const {
	protecaocargosconfig,
} = require("../database/models/protecaocargosconfig");

const devs = () =>
	(process.env.DEVS || "")
		.split(",")
		.map((id) => id.trim())
		.filter(Boolean);

async function obterConfig(guildID) {
	let cfg = await gerenciarcargosconfig.findOne({ guildID });
	if (cfg) return cfg;
	const antiga = await protecaocargosconfig.findOne({ guildID }).lean();
	cfg = await gerenciarcargosconfig.create({
		guildID,
		cargos_admin: antiga?.cargos_admin || [],
		regras: (antiga?.cargos_configurados || [])
			.filter((c) => c?.cargoID)
			.map((c) => ({
				cargoID: c.cargoID,
				pode_dar: Array.isArray(c.pode_adicionar) ? c.pode_adicionar : [],
				pode_remover: true,
			})),
		importado_protecao: !!antiga,
	});
	return cfg;
}

function cargoAtribuivel(role, guild) {
	if (!role || role.id === guild.id || role.managed) return false;
	const bot = guild.members.me;
	return !bot || role.position < bot.roles.highest.position;
}

function calcularPermissoes(executor, cfg, guild) {
	const ehDev = devs().includes(executor.id);
	const ehAdmin =
		ehDev ||
		executor.id === guild.ownerId ||
		(cfg?.cargos_admin || []).some((id) => executor.roles.cache.has(id));
	const podeDar = new Set();
	const podeRemover = new Set();

	if (cfg?.ativo || ehDev) {
		if (ehAdmin) {
			for (const role of guild.roles.cache.values()) {
				if (cargoAtribuivel(role, guild)) {
					podeDar.add(role.id);
					podeRemover.add(role.id);
				}
			}
		}
		for (const regra of cfg?.regras || []) {
			if (!executor.roles.cache.has(regra.cargoID)) continue;
			for (const id of regra.pode_dar || []) {
				podeDar.add(id);
				if (regra.pode_remover !== false) podeRemover.add(id);
			}
		}
	}

	const respeitar = cfg?.respeitar_hierarquia !== false && !ehDev && executor.id !== guild.ownerId;
	const topo = executor.roles.highest.position;
	for (const set of [podeDar, podeRemover]) {
		for (const id of [...set]) {
			const role = guild.roles.cache.get(id);
			if (!cargoAtribuivel(role, guild) || (respeitar && role.position >= topo)) {
				set.delete(id);
			}
		}
	}

	const gerenciaveis = [...new Set([...podeDar, ...podeRemover])]
		.map((id) => guild.roles.cache.get(id))
		.filter(Boolean)
		.sort((a, b) => b.position - a.position);

	const motivoBloqueio = (role) => {
		if (!role || role.id === guild.id) return "Indisponível";
		if (role.managed) return role.tags?.premiumSubscriberRole ? "Booster" : "Integração";
		const bot = guild.members.me;
		if (bot && role.position >= bot.roles.highest.position) return "Acima do bot";
		if (respeitar && role.position >= topo) return "Acima do seu cargo";
		return null;
	};

	return {
		ehAdmin,
		motivoBloqueio,
		temAcesso: ehDev || gerenciaveis.length > 0,
		podeDar,
		podeRemover,
		gerenciaveis,
	};
}

module.exports = { obterConfig, calcularPermissoes, cargoAtribuivel };
