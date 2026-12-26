const router = require("express").Router();
const client = require("../../index");
router.get("/api/ferramentas/config", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		const guild = client.guilds.cache.get(serverId);
		if (!guild) {
			return res.status(404).json({ error: "Servidor não encontrado" });
		}
		let clearConfig = await client.database.clearconfig.findOne({
			guildID: serverId,
		});
		if (!clearConfig) {
			clearConfig = await client.database.clearconfig.create({
				guildID: serverId,
			});
		}
		let nukeConfig = await client.database.nukeconfig.findOne({
			guildID: serverId,
		});
		if (!nukeConfig) {
			nukeConfig = await client.database.nukeconfig.create({
				guildID: serverId,
			});
		}
		res.json({
			clear: {
				ativo: clearConfig.ativo,
				usarPrefix: clearConfig.usarPrefix,
				frasesCustomizadas: clearConfig.frasesCustomizadas,
				apagarMensagem: clearConfig.apagarMensagem,
			},
			nuke: {
				ativo: nukeConfig.ativo,
				verificarCategoria: nukeConfig.verificar_categoria,
				categoriasNukesPermitidos: nukeConfig.categorias_nukes_permitidos || [],
				usuariosPermitidos: nukeConfig.perm?.usuarios_permitidos || [],
				cargosPermitidos: nukeConfig.perm?.cargos_permitidos || [],
			},
		});
	} catch (error) {
		console.error("Erro ao buscar configurações de ferramentas:", error);
		res.status(500).json({ error: "Erro ao buscar configurações" });
	}
});
router.put("/api/ferramentas/clear", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		const { ativo, usarPrefix, frasesCustomizadas, apagarMensagem } = req.body;
		const guild = client.guilds.cache.get(serverId);
		if (!guild) {
			return res.status(404).json({ error: "Servidor não encontrado" });
		}
		const clearConfig = await client.database.clearconfig.findOneAndUpdate(
			{ guildID: serverId },
			{
				ativo,
				usarPrefix,
				frasesCustomizadas,
				apagarMensagem,
			},
			{ upsert: true, new: true }
		);
		res.json({
			success: true,
			message: "Configuração do Clear atualizada com sucesso",
			config: {
				ativo: clearConfig.ativo,
				usarPrefix: clearConfig.usarPrefix,
				frasesCustomizadas: clearConfig.frasesCustomizadas,
				apagarMensagem: clearConfig.apagarMensagem,
			},
		});
	} catch (error) {
		console.error("Erro ao atualizar configuração do Clear:", error);
		res.status(500).json({ error: "Erro ao atualizar configuração" });
	}
});
router.put("/api/ferramentas/nuke", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		const {
			ativo,
			verificarCategoria,
			categoriasNukesPermitidos,
			usuariosPermitidos,
			cargosPermitidos,
		} = req.body;
		const guild = client.guilds.cache.get(serverId);
		if (!guild) {
			return res.status(404).json({ error: "Servidor não encontrado" });
		}
		const nukeConfig = await client.database.nukeconfig.findOneAndUpdate(
			{ guildID: serverId },
			{
				ativo,
				verificar_categoria: verificarCategoria,
				categorias_nukes_permitidos: categoriasNukesPermitidos,
				perm: {
					usuarios_permitidos: usuariosPermitidos,
					cargos_permitidos: cargosPermitidos,
				},
			},
			{ upsert: true, new: true }
		);
		res.json({
			success: true,
			message: "Configuração do Nuke atualizada com sucesso",
			config: {
				ativo: nukeConfig.ativo,
				verificarCategoria: nukeConfig.verificar_categoria,
				categoriasNukesPermitidos: nukeConfig.categorias_nukes_permitidos || [],
				usuariosPermitidos: nukeConfig.perm?.usuarios_permitidos || [],
				cargosPermitidos: nukeConfig.perm?.cargos_permitidos || [],
			},
		});
	} catch (error) {
		console.error("Erro ao atualizar configuração do Nuke:", error);
		res.status(500).json({ error: "Erro ao atualizar configuração" });
	}
});

const ehId = (v) => typeof v === "string" && /^\d{17,20}$/.test(v);

async function obterLimparConfig(guildID) {
	return (
		(await client.database.limparconfig.findOne({ guildID })) ||
		client.database.limparconfig.create({ guildID })
	);
}

async function serializarLimpar(guild, doc) {
	const usuarios = await Promise.all(
		(doc.usuarios_permitidos || []).map(async (id) => {
			const user =
				client.users.cache.get(id) ||
				(await client.users.fetch(id).catch(() => null));
			return {
				id,
				nome: user ? user.globalName || user.username : "Usuário desconhecido",
				username: user?.username || null,
				avatar: user ? user.displayAvatarURL({ size: 64 }) : null,
			};
		})
	);
	return {
		ativo: doc.ativo,
		usuariosPermitidos: doc.usuarios_permitidos || [],
		cargosPermitidos: doc.cargos_permitidos || [],
		permitirGerenciarMensagens: !!doc.permitir_gerenciar_mensagens,
		ignorarFixadas: doc.ignorar_fixadas !== false,
		limiteMaximo: doc.limite_maximo || 500,
		canalLogs: doc.canal_logs || null,
		usuarios,
	};
}

router.get("/api/ferramentas/limpar", forceAuth, async (req, res) => {
	try {
		const guild = client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!guild) {
			return res.status(404).json({ error: "Servidor não encontrado" });
		}
		const doc = await obterLimparConfig(guild.id);
		const cargos = guild.roles.cache
			.filter((r) => r.id !== guild.id && !r.managed)
			.sort((a, b) => b.position - a.position)
			.map((r) => ({
				id: r.id,
				nome: r.name,
				cor: r.hexColor,
				membros: r.members.size,
			}));
		const canais = guild.channels.cache
			.filter((c) => c.isTextBased() && !c.isThread())
			.sort((a, b) => a.rawPosition - b.rawPosition)
			.map((c) => ({ id: c.id, nome: c.name, tipo: c.type }));
		res.json({
			config: await serializarLimpar(guild, doc),
			cargos,
			canais,
		});
	} catch (error) {
		console.error("Erro ao buscar configuração do /clear:", error);
		res.status(500).json({ error: "Erro ao buscar configuração" });
	}
});

router.put("/api/ferramentas/limpar", forceAuth, async (req, res) => {
	try {
		const guild = client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!guild) {
			return res.status(404).json({ error: "Servidor não encontrado" });
		}
		const body = req.body || {};
		const lista = (v) =>
			[...new Set((Array.isArray(v) ? v : []).filter(ehId))].slice(0, 100);
		const limite = Number(body.limiteMaximo);
		const canal = ehId(body.canalLogs) ? guild.channels.cache.get(body.canalLogs) : null;

		const doc = await obterLimparConfig(guild.id);
		doc.ativo = !!body.ativo;
		doc.usuarios_permitidos = lista(body.usuariosPermitidos);
		doc.cargos_permitidos = lista(body.cargosPermitidos).filter(
			(id) => guild.roles.cache.has(id) && id !== guild.id
		);
		doc.permitir_gerenciar_mensagens = !!body.permitirGerenciarMensagens;
		doc.ignorar_fixadas = body.ignorarFixadas !== false;
		doc.limite_maximo = Number.isFinite(limite)
			? Math.min(1000, Math.max(1, Math.round(limite)))
			: 500;
		doc.canal_logs = canal?.isTextBased() ? canal.id : null;
		await doc.save();

		res.json({
			success: true,
			message: "Configuração do /clear atualizada com sucesso",
			config: await serializarLimpar(guild, doc),
		});
	} catch (error) {
		console.error("Erro ao atualizar configuração do /clear:", error);
		res.status(500).json({ error: "Erro ao atualizar configuração" });
	}
});

module.exports = router;
