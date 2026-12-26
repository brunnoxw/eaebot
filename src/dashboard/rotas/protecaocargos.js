const router = require("express").Router();
const client = require("../../index");
const {
	protecaocargosconfig,
} = require("../../database/models/protecaocargosconfig");
const {
	buscarUsuarios,
	infoDosIds,
	limparIds,
} = require("../../utils/buscarUsuarios");
const ehId = (v) => typeof v === "string" && /^\d{17,20}$/.test(v);
const ids = (lista, existe) =>
	[...new Set((Array.isArray(lista) ? lista : []).filter(ehId))].filter(existe);
const lerJSON = (valor) => (typeof valor === "string" ? JSON.parse(valor) : valor);

const MODOS_PUNICAO = ["todos_exceto", "selecionados"];

function cargoRemovivel(role, guild) {
	if (!role || role.id === guild.id || role.managed) return false;
	const bot = guild.members.me;
	return !bot || role.position < bot.roles.highest.position;
}

function normalizarPunicao(punicao, guild) {
	return {
		modo: MODOS_PUNICAO.includes(punicao?.modo) ? punicao.modo : "todos_exceto",
		cargos: ids(punicao?.cargos, (id) =>
			cargoRemovivel(guild.roles.cache.get(id), guild)
		),
	};
}

function cargosPunicao(guild) {
	return guild.roles.cache
		.filter((r) => cargoRemovivel(r, guild))
		.sort((a, b) => b.position - a.position)
		.map((r) => ({
			id: r.id,
			nome: r.name,
			cor: r.hexColor,
			membros: r.members.size,
		}));
}

const { minutosParaExpirar, MAX_MINUTOS } = require("../../utils/tempoAvisos");

function normalizarAvisos(avisos) {
	const inteiro = (valor, padrao, min, max) => {
		const n = Math.floor(Number(valor));
		return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : padrao;
	};
	return {
		ativo: avisos?.ativo !== false,
		maximo: inteiro(avisos?.maximo, 3, 1, 20),
		expira_minutos: inteiro(minutosParaExpirar(avisos), 10080, 0, MAX_MINUTOS),
	};
}
router.get("/api/protecaocargos/config", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		const server = client.guilds.cache.get(serverId);
		if (!server) {
			return res.status(404).json({
				sucesso: false,
				erro: "Servidor não encontrado",
			});
		}
		let config = await protecaocargosconfig.findOne({ guildID: serverId });
		if (!config) {
			config = await protecaocargosconfig.create({
				guildID: serverId,
				ativo: false,
				canal_logs: null,
				remover_cargos_autor: false,
				cargos_admin: [],
				cargos_protegidos: [],
				cargos_configurados: [],
			});
		}
		res.json({
			sucesso: true,
			config: config,
			cargos_punicao: cargosPunicao(server),
			isentos_info: await infoDosIds(client, server, config.isentos || []),
		});
	} catch (error) {
		console.error("Erro ao buscar configurações de proteção de cargos:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro interno do servidor",
		});
	}
});
router.get("/api/protecaocargos/usuarios", forceAuth, async (req, res) => {
	try {
		const server = client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!server) {
			return res.status(404).json({ sucesso: false, erro: "Servidor não encontrado" });
		}
		res.json({ sucesso: true, usuarios: await buscarUsuarios(client, server, req.query.q) });
	} catch (error) {
		console.error("[PROTECAO-CARGOS] Erro ao buscar usuários:", error);
		res.status(500).json({ sucesso: false, erro: "Erro interno do servidor" });
	}
});
router.put("/api/protecaocargos/config", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		const server = client.guilds.cache.get(serverId);
		if (!server) {
			return res.status(404).json({
				sucesso: false,
				erro: "Servidor não encontrado",
			});
		}
		const updates = req.body;
		const parsedUpdates = {
			ativo: updates.ativo,
			canal_logs: updates.canal_logs,
			remover_cargos_autor: updates.remover_cargos_autor || false,
			avisos: normalizarAvisos(lerJSON(updates.avisos)),
			punicao_cargos: normalizarPunicao(lerJSON(updates.punicao_cargos), server),
			isentos: limparIds(lerJSON(updates.isentos)),
			cargos_admin:
				typeof updates.cargos_admin === "string"
					? JSON.parse(updates.cargos_admin)
					: updates.cargos_admin || [],
			cargos_protegidos:
				typeof updates.cargos_protegidos === "string"
					? JSON.parse(updates.cargos_protegidos)
					: updates.cargos_protegidos || [],
			cargos_configurados:
				typeof updates.cargos_configurados === "string"
					? JSON.parse(updates.cargos_configurados)
					: updates.cargos_configurados || [],
		};
		const config = await protecaocargosconfig.findOneAndUpdate(
			{ guildID: serverId },
			{
				$set: {
					ativo: parsedUpdates.ativo,
					canal_logs: parsedUpdates.canal_logs,
					remover_cargos_autor: parsedUpdates.remover_cargos_autor,
					avisos: parsedUpdates.avisos,
					punicao_cargos: parsedUpdates.punicao_cargos,
					isentos: parsedUpdates.isentos,
					cargos_admin: parsedUpdates.cargos_admin,
					cargos_protegidos: parsedUpdates.cargos_protegidos,
					cargos_configurados: parsedUpdates.cargos_configurados,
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
			mensagem: `Configurações atualizadas com sucesso! ${config.cargos_protegidos.length} cargo(s) protegido(s).`,
		});
	} catch (error) {
		console.error(
			"Erro ao atualizar configurações de proteção de cargos:",
			error
		);
		res.status(500).json({
			sucesso: false,
			erro: "Erro ao salvar configurações",
		});
	}
});
router.post("/api/protecaocargos/cargo", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		const { cargoID, pode_adicionar } = req.body;
		if (!cargoID) {
			return res.status(400).json({
				sucesso: false,
				erro: "ID do cargo é obrigatório",
			});
		}
		const config = await protecaocargosconfig.findOne({ guildID: serverId });
		if (!config) {
			return res.status(404).json({
				sucesso: false,
				erro: "Configuração não encontrada",
			});
		}
		if (!config.cargos_protegidos.includes(cargoID)) {
			config.cargos_protegidos.push(cargoID);
		}
		const cargoExistente = config.cargos_configurados.find(
			(c) => c.cargoID === cargoID
		);
		if (cargoExistente) {
			return res.status(400).json({
				sucesso: false,
				erro: "Este cargo já está configurado",
			});
		}
		config.cargos_configurados.push({
			cargoID,
			pode_adicionar: pode_adicionar || [],
		});
		await config.save();
		console.log(`[PROTECAO-CARGOS] Cargo ${cargoID} adicionado com sucesso`);
		res.json({
			sucesso: true,
			config: config,
			mensagem: "Cargo configurado com sucesso!",
		});
	} catch (error) {
		console.error("Erro ao adicionar configuração de cargo:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro ao adicionar configuração",
		});
	}
});
router.put(
	"/api/protecaocargos/cargo/:cargoID",
	forceAuth,
	async (req, res) => {
		try {
			const serverId = process.env.ID_SERVIDOR;
			const { cargoID } = req.params;
			const { pode_adicionar } = req.body;
			const config = await protecaocargosconfig.findOne({ guildID: serverId });
			if (!config) {
				return res.status(404).json({
					sucesso: false,
					erro: "Configuração não encontrada",
				});
			}
			const cargoIndex = config.cargos_configurados.findIndex(
				(c) => c.cargoID === cargoID
			);
			if (cargoIndex === -1) {
				return res.status(404).json({
					sucesso: false,
					erro: "Cargo não encontrado em cargos_configurados",
				});
			}
			config.cargos_configurados[cargoIndex].pode_adicionar =
				pode_adicionar || [];
			await config.save();
			console.log(`[PROTECAO-CARGOS] Cargo ${cargoID} atualizado com sucesso`);
			res.json({
				sucesso: true,
				config: config,
				mensagem: "Cargo atualizado com sucesso!",
			});
		} catch (error) {
			console.error("Erro ao atualizar configuração de cargo:", error);
			res.status(500).json({
				sucesso: false,
				erro: "Erro ao atualizar configuração",
			});
		}
	}
);
router.delete(
	"/api/protecaocargos/cargo/:cargoID",
	forceAuth,
	async (req, res) => {
		try {
			const serverId = process.env.ID_SERVIDOR;
			const { cargoID } = req.params;
			const config = await protecaocargosconfig.findOne({ guildID: serverId });
			if (!config) {
				return res.status(404).json({
					sucesso: false,
					erro: "Configuração não encontrada",
				});
			}
			const indexProtegidos = config.cargos_protegidos.indexOf(cargoID);
			if (indexProtegidos !== -1) {
				config.cargos_protegidos.splice(indexProtegidos, 1);
			}
			const indexConfigurados = config.cargos_configurados.findIndex(
				(c) => c.cargoID === cargoID
			);
			if (indexConfigurados !== -1) {
				config.cargos_configurados.splice(indexConfigurados, 1);
			}
			await config.save();
			console.log(`[PROTECAO-CARGOS] Cargo ${cargoID} removido com sucesso`);
			res.json({
				sucesso: true,
				config: config,
				mensagem: "Cargo removido com sucesso!",
			});
		} catch (error) {
			console.error("Erro ao remover configuração de cargo:", error);
			res.status(500).json({
				sucesso: false,
				erro: "Erro ao remover configuração",
			});
		}
	}
);
module.exports = router;
