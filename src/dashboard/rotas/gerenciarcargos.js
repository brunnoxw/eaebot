const router = require("express").Router();
const client = require("../../index");
const { ChannelType } = require("discord.js");
const { obterConfig } = require("../../utils/gerenciarCargos");

const ehId = (v) => typeof v === "string" && /^\d{17,20}$/.test(v);
const listaIds = (v, existe) =>
	[...new Set((Array.isArray(v) ? v : []).filter(ehId))].filter(existe);

const serializar = (cfg) => ({
	ativo: cfg.ativo,
	canal_logs: cfg.canal_logs,
	cargos_admin: cfg.cargos_admin,
	permitir_remover_proprios: cfg.permitir_remover_proprios,
	respeitar_hierarquia: cfg.respeitar_hierarquia,
	regras: cfg.regras.map((r) => ({
		cargoID: r.cargoID,
		pode_dar: r.pode_dar,
		pode_remover: r.pode_remover !== false,
	})),
	importado_protecao: cfg.importado_protecao,
});

router.get("/api/gerenciarcargos/config", forceAuth, async (req, res) => {
	try {
		const guild = client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!guild) {
			return res.status(404).json({ sucesso: false, erro: "Servidor não encontrado" });
		}
		const cfg = await obterConfig(guild.id);
		const topoBot = guild.members.me?.roles.highest.position ?? 0;
		const tipoSistema = (r) => {
			const t = r.tags || {};
			if (t.premiumSubscriberRole) return "boost";
			if (t.subscriptionListingId || t.availableForPurchase) return "assinatura";
			if (t.guildConnections) return "conexao";
			return null;
		};
		const cargos = guild.roles.cache
			.filter((r) => r.id !== guild.id)
			.filter((r) => !r.tags?.botId && !r.tags?.integrationId)
			.filter((r) => !r.managed || tipoSistema(r))
			.sort((a, b) => b.position - a.position)
			.map((r) => ({
				id: r.id,
				nome: r.name,
				cor: r.hexColor,
				posicao: r.position,
				membros: r.members.size,
				gerenciado: r.managed,
				sistema: tipoSistema(r),
				acimaDoBot: r.position >= topoBot,
			}));
		const canais = guild.channels.cache
			.filter((c) => c.type === ChannelType.GuildText)
			.sort((a, b) => a.rawPosition - b.rawPosition)
			.map((c) => ({ id: c.id, nome: c.name }));
		res.json({ sucesso: true, config: serializar(cfg), cargos, canais });
	} catch (error) {
		console.error("[GERENCIAR-CARGOS] Erro ao buscar config:", error);
		res.status(500).json({ sucesso: false, erro: "Erro interno do servidor" });
	}
});

router.put("/api/gerenciarcargos/config", forceAuth, async (req, res) => {
	try {
		const guild = client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!guild) {
			return res.status(404).json({ sucesso: false, erro: "Servidor não encontrado" });
		}
		const body = req.body || {};
		const cargoExiste = (id) => guild.roles.cache.has(id) && id !== guild.id;
		const canalExiste = (id) => guild.channels.cache.has(id);
		const cargoDavel = (id) => {
			const r = guild.roles.cache.get(id);
			return !!r && id !== guild.id && !r.managed && !r.tags?.subscriptionListingId && !r.tags?.guildConnections;
		};

		const regras = new Map();
		for (const r of Array.isArray(body.regras) ? body.regras : []) {
			if (!ehId(r?.cargoID) || !cargoExiste(r.cargoID)) continue;
			const atual = regras.get(r.cargoID) || {
				cargoID: r.cargoID,
				pode_dar: [],
				pode_remover: r.pode_remover !== false,
			};
			atual.pode_dar = listaIds([...atual.pode_dar, ...(r.pode_dar || [])], cargoDavel);
			regras.set(r.cargoID, atual);
		}

		const cfg = await obterConfig(guild.id);
		cfg.ativo = !!body.ativo;
		cfg.canal_logs = ehId(body.canal_logs) && canalExiste(body.canal_logs) ? body.canal_logs : null;
		cfg.cargos_admin = listaIds(body.cargos_admin, cargoExiste);
		cfg.permitir_remover_proprios = body.permitir_remover_proprios !== false;
		cfg.respeitar_hierarquia = body.respeitar_hierarquia !== false;
		cfg.regras = [...regras.values()];
		await cfg.save();
		res.json({
			sucesso: true,
			config: serializar(cfg),
			mensagem: `Configurações salvas! ${cfg.regras.length} regra(s) de cargo.`,
		});
	} catch (error) {
		console.error("[GERENCIAR-CARGOS] Erro ao salvar config:", error);
		res.status(500).json({ sucesso: false, erro: "Erro ao salvar configurações" });
	}
});

module.exports = router;
