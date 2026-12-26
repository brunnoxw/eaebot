const router = require("express").Router();
const client = require("../../index");
const AutoRole = require("../../database/models/autorole");
router.get("/api/autorole/config", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		const server = client.guilds.cache.get(serverId);
		if (!server) {
			return res.status(404).json({
				sucesso: false,
				erro: "Servidor não encontrado",
			});
		}
		let config = await AutoRole.findOne({ guildID: serverId });
		if (!config) {
			config = await AutoRole.create({
				guildID: serverId,
				config: {
					ativo: false,
					removerCargosAntigos: false,
					canalLogs: "",
					regras: {
						novo_membro: {
							ativo: false,
							cargos: [],
						},
						boost_server: {
							ativo: false,
							cargos: [],
						},
					},
				},
			});
		}
		res.json({
			sucesso: true,
			config: config,
		});
	} catch (error) {
		console.error("Erro ao buscar configurações de autorole:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro interno do servidor",
		});
	}
});
router.put("/api/autorole/config", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		const updates = req.body;
		const config = await AutoRole.findOneAndUpdate(
			{ guildID: serverId },
			{
				$set: {
					"config.ativo": updates.ativo,
					"config.removerCargosAntigos": updates.removerCargosAntigos,
					"config.canalLogs": updates.canalLogs || "",
				},
			},
			{
				new: true,
				upsert: true,
				setDefaultsOnInsert: true,
			}
		);
		res.json({
			sucesso: true,
			config: config,
			mensagem: "Configurações atualizadas com sucesso!",
		});
	} catch (error) {
		console.error("Erro ao atualizar configurações de autorole:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro ao salvar configurações",
		});
	}
});
router.put("/api/autorole/regra/:tipo", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		const { tipo } = req.params;
		const { ativo, cargos } = req.body;
		if (!["novo_membro", "boost_server"].includes(tipo)) {
			return res.status(400).json({
				sucesso: false,
				erro: "Tipo de regra inválido",
			});
		}
		const config = await AutoRole.findOneAndUpdate(
			{ guildID: serverId },
			{
				$set: {
					[`config.regras.${tipo}.ativo`]: ativo,
					[`config.regras.${tipo}.cargos`]: cargos || [],
				},
			},
			{
				new: true,
				upsert: true,
				setDefaultsOnInsert: true,
			}
		);
		res.json({
			sucesso: true,
			config: config,
			mensagem: `Regra ${tipo} atualizada com sucesso!`,
		});
	} catch (error) {
		console.error(`Erro ao atualizar regra ${req.params.tipo}:`, error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro ao atualizar regra",
		});
	}
});
router.post("/api/autorole/regra/:tipo/cargo", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		const { tipo } = req.params;
		const { cargoID } = req.body;
		if (!["novo_membro", "boost_server"].includes(tipo)) {
			return res.status(400).json({
				sucesso: false,
				erro: "Tipo de regra inválido",
			});
		}
		if (!cargoID) {
			return res.status(400).json({
				sucesso: false,
				erro: "ID do cargo é obrigatório",
			});
		}
		const config = await AutoRole.findOne({ guildID: serverId });
		if (!config) {
			return res.status(404).json({
				sucesso: false,
				erro: "Configuração não encontrada",
			});
		}
		if (config.config.regras[tipo].cargos.includes(cargoID)) {
			return res.status(400).json({
				sucesso: false,
				erro: "Este cargo já está na regra",
			});
		}
		config.config.regras[tipo].cargos.push(cargoID);
		await config.save();
		res.json({
			sucesso: true,
			config: config,
			mensagem: "Cargo adicionado com sucesso!",
		});
	} catch (error) {
		console.error("Erro ao adicionar cargo:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro ao adicionar cargo",
		});
	}
});
router.delete(
	"/api/autorole/regra/:tipo/cargo/:cargoID",
	forceAuth,
	async (req, res) => {
		try {
			const serverId = process.env.ID_SERVIDOR;
			const { tipo, cargoID } = req.params;
			if (!["novo_membro", "boost_server"].includes(tipo)) {
				return res.status(400).json({
					sucesso: false,
					erro: "Tipo de regra inválido",
				});
			}
			const config = await AutoRole.findOneAndUpdate(
				{ guildID: serverId },
				{
					$pull: {
						[`config.regras.${tipo}.cargos`]: cargoID,
					},
				},
				{ new: true }
			);
			if (!config) {
				return res.status(404).json({
					sucesso: false,
					erro: "Configuração não encontrada",
				});
			}
			res.json({
				sucesso: true,
				config: config,
				mensagem: "Cargo removido com sucesso!",
			});
		} catch (error) {
			console.error("Erro ao remover cargo:", error);
			res.status(500).json({
				sucesso: false,
				erro: "Erro ao remover cargo",
			});
		}
	}
);
module.exports = router;
