const { log } = require("../../terminal");
const router = require("express").Router();
const Permissao = require("../../database/models/permissao");
const { CATALOGO, CATEGORIAS } = require("../rbac/catalogo");
const comandosRbac = require("../rbac/comandos");
const {
	concediveis,
	ehDono,
	idsDonos,
	obterGuild,
	obterMembro,
	normalizar,
	todasChaves,
	invalidarCache,
	resolverAcesso,
	guildId,
} = require("../rbac");

const ID_VALIDO = /^\d{17,20}$/;

async function cargoDoBot(guild) {
	const me =
		guild.members.me ||
		(guild.members.fetchMe ? await guild.members.fetchMe().catch(() => null) : null);
	return me ? me.roles.highest : null;
}

function catalogoPublico() {
	return {
		categorias: CATEGORIAS,
		permissoes: CATALOGO.map(({ key, categoria, label, desc, perigosa, paginas }) => ({
			key,
			categoria,
			label,
			desc,
			perigosa: !!perigosa,
			paginas,
		})),
	};
}

async function catalogoCompleto(client) {
	const base = catalogoPublico();
	const modos = await comandosRbac.obterModos();
	const cmds = comandosRbac.listarComandos(client).map((c) => ({
		...c,
		comando: { ...c.comando, modo: modos.get(c.key) || "padrao" },
	}));
	return {
		categorias: [
			...base.categorias,
			...Object.values(comandosRbac.CATEGORIAS_COMANDOS).filter((cat) =>
				cmds.some((c) => c.categoria === cat)
			),
		],
		permissoes: [...base.permissoes, ...cmds],
	};
}

function editorInfo(acesso, client) {
	return {
		dono: acesso.dono,
		permissoes: acesso.permissoes,
		concediveis: concediveis(acesso, client),
		posicaoMaisAlta: acesso.posicaoMaisAlta,
	};
}

router.get("/api/rbac/me", (req, res) => {
	res.json({
		success: true,
		usuario: { id: req.user.id, nome: req.user.global_name || req.user.nome },
		dono: req.rbac.dono,
		permissoes: req.rbac.permissoes,
	});
});

router.get("/api/rbac/catalogo", (req, res) => {
	res.json({ success: true, ...catalogoPublico() });
});

router.get("/api/rbac/estado", async (req, res) => {
	try {
		const client = req.app.locals.client;
		const guild = await obterGuild(client);
		if (!guild) {
			return res.status(503).json({ success: false, message: "Servidor não encontrado" });
		}
		const editor = req.rbac;
		const docs = await Permissao.find({ guildID: guild.id }).lean();
		const porCargo = new Map(
			docs.filter((d) => d.tipo === "cargo").map((d) => [d.alvoId, d])
		);

		const roles = await guild.roles.fetch();
		const topoBot = await cargoDoBot(guild);
		const posicaoBot = topoBot ? topoBot.position : Number.POSITIVE_INFINITY;
		const cargos = [...roles.values()]
			.filter((r) => r.id !== guild.id && !r.managed)
			.sort((a, b) => b.position - a.position)
			.map((r) => ({
				id: r.id,
				name: r.name,
				color: r.hexColor,
				position: r.position,
				icon: r.icon ? r.iconURL({ size: 64 }) : null,
				unicode_emoji: r.unicodeEmoji || null,
				acimaDoBot: r.position >= posicaoBot,
				acimaDoEditor: !editor.dono && r.position >= editor.posicaoMaisAlta,
				editavel:
					r.position < posicaoBot && (editor.dono || r.position < editor.posicaoMaisAlta),
				permissoes: normalizar(porCargo.get(r.id)?.permissoes, client),
				atualizadoEm: porCargo.get(r.id)?.updatedAt || null,
			}));

		const docsUsuarios = docs.filter((d) => d.tipo === "usuario");
		const usuarios = await Promise.all(
			docsUsuarios.map(async (d) => {
				const u = await client.users.fetch(d.alvoId).catch(() => null);
				const membro = await obterMembro(guild, d.alvoId);
				const posicao = membro ? membro.roles.highest.position : -1;
				return {
					id: d.alvoId,
					username: u?.username || "desconhecido",
					global_name: u?.globalName || null,
					avatar: u ? u.displayAvatarURL({ size: 128 }) : null,
					permissoes: normalizar(d.permissoes, client),
					editavel:
						editor.dono ||
						(d.alvoId !== editor.userId && posicao < editor.posicaoMaisAlta),
					atualizadoEm: d.updatedAt,
				};
			})
		);

		res.json({
			success: true,
			...(await catalogoCompleto(client)),
			editor: editorInfo(editor, client),
			donos: idsDonos(),
			bot: topoBot
				? { cargo: topoBot.name, posicao: topoBot.position, cor: topoBot.hexColor }
				: null,
			cargos,
			usuarios: usuarios.filter((u) => u.permissoes.length > 0),
		});
	} catch (err) {
		console.error("[RBAC] Erro ao carregar estado:", err);
		res.status(500).json({ success: false, message: "Erro ao carregar permissões" });
	}
});

router.get("/api/rbac/usuario/:alvoId", async (req, res) => {
	try {
		const { alvoId } = req.params;
		if (!ID_VALIDO.test(alvoId)) {
			return res.status(400).json({ success: false, message: "ID de usuário inválido" });
		}
		const client = req.app.locals.client;
		const u = await client.users.fetch(alvoId).catch(() => null);
		if (!u) {
			return res.status(404).json({ success: false, message: "Usuário não encontrado" });
		}
		const guild = await obterGuild(client);
		const membro = await obterMembro(guild, alvoId);
		const posicao = membro ? membro.roles.highest.position : -1;
		const doc = await Permissao.findOne({
			guildID: guildId(),
			tipo: "usuario",
			alvoId,
		}).lean();
		const dono = ehDono(alvoId);
		const editor = req.rbac;
		const efetivo = await resolverAcesso(client, alvoId).catch(() => null);

		res.json({
			success: true,
			usuario: {
				id: u.id,
				username: u.username,
				global_name: u.globalName || null,
				avatar: u.displayAvatarURL({ size: 128 }),
				bot: u.bot,
				membro: !!membro,
				dono,
				permissoes: normalizar(doc?.permissoes, client),
				efetivas: efetivo?.permissoes || [],
				editavel:
					!dono &&
					!u.bot &&
					(editor.dono ||
						(alvoId !== editor.userId && posicao < editor.posicaoMaisAlta)),
			},
		});
	} catch (err) {
		console.error("[RBAC] Erro ao buscar usuário:", err);
		res.status(500).json({ success: false, message: "Erro ao buscar usuário" });
	}
});

router.put("/api/rbac/permissoes/:tipo/:alvoId", async (req, res) => {
	try {
		const { tipo, alvoId } = req.params;
		const editor = req.rbac;
		const client = req.app.locals.client;

		if (!["cargo", "usuario"].includes(tipo)) {
			return res.status(400).json({ success: false, message: "Tipo inválido" });
		}
		if (!ID_VALIDO.test(alvoId)) {
			return res.status(400).json({ success: false, message: "ID inválido" });
		}
		const recebidas = req.body?.permissoes;
		const validas = new Set(todasChaves(client));
		if (
			!Array.isArray(recebidas) ||
			recebidas.length > validas.size ||
			recebidas.some((k) => typeof k !== "string" || !validas.has(k))
		) {
			return res.status(400).json({ success: false, message: "Lista de permissões inválida" });
		}
		const novas = [...new Set(recebidas)];

		const guild = await obterGuild(client);
		if (!guild) {
			return res.status(503).json({ success: false, message: "Servidor não encontrado" });
		}

		if (tipo === "cargo") {
			const cargo = await guild.roles.fetch(alvoId).catch(() => null);
			if (!cargo || cargo.id === guild.id || cargo.managed) {
				return res.status(400).json({ success: false, message: "Cargo inválido" });
			}
			if (!editor.dono && cargo.position >= editor.posicaoMaisAlta) {
				return res.status(403).json({
					success: false,
					message: "Você só pode editar cargos abaixo do seu cargo mais alto.",
				});
			}
			const topoBot = await cargoDoBot(guild);
			if (topoBot && cargo.position >= topoBot.position && novas.length > 0) {
				return res.status(403).json({
					success: false,
					message: "Este cargo está acima do cargo do bot e não pode ser configurado.",
				});
			}
		} else {
			if (ehDono(alvoId)) {
				return res.status(403).json({
					success: false,
					message: "Donos (DEVS) já têm acesso total e não podem ser editados.",
				});
			}
			const u = await client.users.fetch(alvoId).catch(() => null);
			if (!u) {
				return res.status(404).json({ success: false, message: "Usuário não encontrado" });
			}
			if (u.bot) {
				return res.status(400).json({ success: false, message: "Bots não podem receber permissões" });
			}
			if (!editor.dono) {
				if (alvoId === editor.userId) {
					return res.status(403).json({
						success: false,
						message: "Você não pode editar suas próprias permissões.",
					});
				}
				const membro = await obterMembro(guild, alvoId);
				const posicao = membro ? membro.roles.highest.position : -1;
				if (posicao >= editor.posicaoMaisAlta) {
					return res.status(403).json({
						success: false,
						message: "Você só pode editar usuários abaixo do seu cargo mais alto.",
					});
				}
			}
		}

		const filtro = { guildID: guild.id, tipo, alvoId };
		const atual = await Permissao.findOne(filtro).lean();
		const antes = normalizar(atual?.permissoes, client);
		const alteradas = [
			...novas.filter((k) => !antes.includes(k)),
			...antes.filter((k) => !novas.includes(k)),
		];
		const permitidas = new Set(concediveis(editor, client));
		const negadas = alteradas.filter((k) => !permitidas.has(k));
		if (negadas.length > 0) {
			return res.status(403).json({
				success: false,
				message: "Você não pode conceder ou remover permissões que não possui.",
				negadas,
			});
		}

		if (alteradas.length === 0) {
			return res.json({ success: true, message: "Nada para alterar", permissoes: antes });
		}

		if (novas.length === 0) {
			await Permissao.deleteOne(filtro);
		} else {
			await Permissao.findOneAndUpdate(
				filtro,
				{
					$set: { permissoes: novas, atualizadoPor: editor.userId },
					$push: {
						historico: {
							$each: [{ por: editor.userId, em: new Date(), antes, depois: novas }],
							$slice: -50,
						},
					},
				},
				{ upsert: true, new: true, runValidators: true }
			);
		}
		invalidarCache();

		log.info(
			"permissões",
			`${req.user?.nome || editor.userId} alterou ${tipo} ${alvoId}: [${antes.join(", ")}] → [${novas.join(", ")}]`
		);

		res.json({
			success: true,
			message: `Permissões do ${tipo === "cargo" ? "cargo" : "usuário"} salvas com sucesso`,
			permissoes: novas,
		});
	} catch (err) {
		console.error("[RBAC] Erro ao salvar permissões:", err);
		res.status(500).json({ success: false, message: "Erro ao salvar permissões" });
	}
});

router.put("/api/rbac/comandos", async (req, res) => {
	try {
		const { chaves, modo } = req.body || {};
		const editor = req.rbac;
		const client = req.app.locals.client;

		if (!comandosRbac.MODOS.includes(modo)) {
			return res.status(400).json({ success: false, message: "Modo inválido" });
		}
		const existentes = new Set(comandosRbac.listarComandos(client).map((c) => c.key));
		if (
			!Array.isArray(chaves) ||
			chaves.length === 0 ||
			chaves.length > existentes.size ||
			chaves.some((k) => typeof k !== "string" || !existentes.has(k))
		) {
			return res.status(400).json({ success: false, message: "Lista de comandos inválida" });
		}
		const lista = [...new Set(chaves)];
		const permitidas = new Set(concediveis(editor, client));
		const negadas = lista.filter((k) => !permitidas.has(k));
		if (negadas.length > 0) {
			return res.status(403).json({
				success: false,
				message: "Você só pode configurar comandos cuja permissão você possui.",
				negadas,
			});
		}

		for (const chave of lista) {
			await comandosRbac.definirModo(chave, modo, editor.userId);
		}
		log.info("permissões", `${req.user?.nome || editor.userId} definiu ${lista.length} comando(s) como ${modo}`);

		const nomes = { padrao: "padrão", restrito: "restrito", desativado: "desativado" };
		res.json({
			success: true,
			message: `${lista.length} comando(s) agora ${lista.length === 1 ? "está" : "estão"} ${nomes[modo]}.`,
			modo,
			chaves: lista,
		});
	} catch (err) {
		console.error("[RBAC] Erro ao definir modo em lote:", err);
		res.status(500).json({ success: false, message: "Erro ao salvar configuração dos comandos" });
	}
});

router.put("/api/rbac/comandos/:chave", async (req, res) => {
	try {
		const { chave } = req.params;
		const { modo } = req.body || {};
		const editor = req.rbac;
		const client = req.app.locals.client;

		const comando = comandosRbac.listarComandos(client).find((c) => c.key === chave);
		if (!comando) {
			return res.status(404).json({ success: false, message: "Comando não encontrado" });
		}
		if (!comandosRbac.MODOS.includes(modo)) {
			return res.status(400).json({ success: false, message: "Modo inválido" });
		}
		if (!concediveis(editor, client).includes(chave)) {
			return res.status(403).json({
				success: false,
				message: "Você só pode configurar comandos cuja permissão você possui.",
			});
		}

		await comandosRbac.definirModo(chave, modo, editor.userId);
		log.info("permissões", `${req.user?.nome || editor.userId} definiu o comando ${chave} como ${modo}`);

		const nomes = { padrao: "padrão", restrito: "restrito", desativado: "desativado" };
		res.json({
			success: true,
			message: `Comando ${comando.label} agora está ${nomes[modo]}.`,
			modo,
		});
	} catch (err) {
		console.error("[RBAC] Erro ao definir modo do comando:", err);
		res.status(500).json({ success: false, message: "Erro ao salvar configuração do comando" });
	}
});

module.exports = router;
