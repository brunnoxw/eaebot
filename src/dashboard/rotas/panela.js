const router = require("express").Router();
const client = require("../../index");
const { configPanela, panelaMembros } = require("../../database/models/panela");

router.get("/api/panela/config", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		const server = client.guilds.cache.get(serverId);

		if (!server) {
			return res.status(404).json({
				sucesso: false,
				erro: "Servidor não encontrado",
			});
		}
		let config = await configPanela.findOne({ guildID: serverId });

		if (!config) {
			config = await configPanela.create({
				guildID: serverId,
				admin: { ativo: false, cargo_principal: "", permissoes: [] },
				primeira_dama: { ativo: false, cargo_principal: "", permissoes: [] },
				pd_posse: { ativo: false, cargo_principal: "", permissoes: [] },
				anti_ban: { ativo: false, cargo_principal: "", permissoes: [] },
			});
		}

		res.json({
			sucesso: true,
			config: config,
		});
	} catch (error) {
		console.error("Erro ao buscar configurações de panela:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro interno do servidor",
		});
	}
});

router.put("/api/panela/config", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		const { admin, primeira_dama, pd_posse, anti_ban } = req.body;

		const updates = {};
		if (admin) updates.admin = admin;
		if (primeira_dama) updates.primeira_dama = primeira_dama;
		if (pd_posse) updates.pd_posse = pd_posse;
		if (anti_ban) updates.anti_ban = anti_ban;

		const config = await configPanela.findOneAndUpdate(
			{ guildID: serverId },
			{ $set: updates },
			{ new: true, upsert: true, setDefaultsOnInsert: true }
		);

		res.json({
			sucesso: true,
			config: config,
			mensagem: "Configurações atualizadas com sucesso!",
		});
	} catch (error) {
		console.error("Erro ao atualizar configurações de panela:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro ao salvar configurações",
		});
	}
});

router.get("/api/panela/estatisticas", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;

		const config = await configPanela.findOne({ guildID: serverId });
		const totalMembros = await panelaMembros.countDocuments({
			guildID: serverId,
		});

		let tipos_ativos = 0;
		if (config) {
			if (config.admin?.ativo) tipos_ativos++;
			if (config.primeira_dama?.ativo) tipos_ativos++;
			if (config.pd_posse?.ativo) tipos_ativos++;
			if (config.anti_ban?.ativo) tipos_ativos++;
		}

		const estatisticas = {
			tipos_ativos,
			total_membros_com_cargos: totalMembros,
			por_tipo: {
				admin: await panelaMembros.countDocuments({
					guildID: serverId,
					tipo_panela: "admin",
				}),
				primeira_dama: await panelaMembros.countDocuments({
					guildID: serverId,
					tipo_panela: "primeira_dama",
				}),
				pd_posse: await panelaMembros.countDocuments({
					guildID: serverId,
					tipo_panela: "pd_posse",
				}),
				anti_ban: await panelaMembros.countDocuments({
					guildID: serverId,
					tipo_panela: "anti_ban",
				}),
			},
		};

		res.json({
			sucesso: true,
			estatisticas,
		});
	} catch (error) {
		console.error("Erro ao buscar estatísticas:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro ao buscar estatísticas",
		});
	}
});

router.get("/api/panela/logs", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		const Servidor = require("../../database/models/servidor");

		let servidor = await Servidor.findOne({ guildID: serverId });

		if (!servidor) {
			servidor = await Servidor.create({ guildID: serverId });
		}
		res.json({
			sucesso: true,
			logs_channel: servidor.protecao?.logs_panela || "",
		});
	} catch (error) {
		console.error("Erro ao buscar configuração de logs:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro ao buscar configuração de logs",
		});
	}
});

router.put("/api/panela/logs", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		const { logs_channel } = req.body;
		const Servidor = require("../../database/models/servidor");

		const servidor = await Servidor.findOneAndUpdate(
			{ guildID: serverId },
			{ $set: { "protecao.logs_panela": logs_channel } },
			{ new: true, upsert: true, setDefaultsOnInsert: true }
		);

		res.json({
			sucesso: true,
			logs_channel: servidor.protecao?.logs_panela,
			mensagem: "Canal de logs atualizado com sucesso!",
		});
	} catch (error) {
		console.error("Erro ao atualizar canal de logs:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro ao atualizar canal de logs",
		});
	}
});

module.exports = router;
