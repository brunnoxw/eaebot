const router = require("express").Router();
const client = require("../../index");
const {
	Instagram,
	InstagramConfig,
} = require("../../database/models/instagram");
const V2 = require("../../utils/mensagensV2");
const { midiaDaMensagem } = require("../../utils/midiaPost");
const { DEFS } = require("../../utils/instagramMensagens");
const { atualizarMensagemPostInstagram } = require("../../eventos/eventosInstagram");


let lastCleanup = 0;
const CLEANUP_INTERVAL = 5 * 60 * 1000;
const cleanInvalidInstagramPosts = async (serverId) => {
	try {
		let postsRemovidos = 0;
		const invalidUsers = await Instagram.find({
			guildID: serverId,
			$or: [
				{ posts: { $exists: false } },
				{ posts: null },
				{ posts: { $size: 0 } },
				{ totalPosts: { $lt: 0 } },
				{ totalCurtidas: { $lt: 0 } },
			],
		});
		for (const user of invalidUsers) {
			if (
				!user.posts ||
				user.posts.length === 0 ||
				user.totalPosts < 0 ||
				user.totalCurtidas < 0
			) {
				await Instagram.deleteOne({ _id: user._id });
				postsRemovidos++;
			}
		}
		const server = client.guilds.cache.get(serverId);
		if (server) {
			const instagramConfig = await InstagramConfig.findOne({
				guildID: serverId,
			});
			const canalInstagramId = instagramConfig?.canalInstagram;
			if (canalInstagramId) {
				const channel = server.channels.cache.get(canalInstagramId);
				if (channel) {
					const usuariosComPosts = await Instagram.find({
						guildID: serverId,
						"posts.0": { $exists: true },
					});
					for (const usuario of usuariosComPosts) {
						const postsValidos = [];
						let postsRemovidosUsuario = 0;
						for (const post of usuario.posts || []) {
							if (!post.postMsgID) {
								postsRemovidosUsuario++;
								continue;
							}
							try {
								const message = await channel.messages.fetch(post.postMsgID);
								if (message) {
									postsValidos.push(post);
								} else {
									postsRemovidosUsuario++;
								}
							} catch (error) {
								if (error.code === 10008) postsRemovidosUsuario++;
								else postsValidos.push(post);
							}
						}
						if (postsValidos.length !== (usuario.posts || []).length) {
							const novoTotalPosts = postsValidos.length;
							const novoTotalCurtidas = postsValidos.reduce(
								(acc, p) => acc + (p.curtidas || 0),
								0
							);
							postsRemovidos += postsRemovidosUsuario;
							await Instagram.findByIdAndUpdate(usuario._id, {
								$set: {
									posts: postsValidos,
									totalPosts: novoTotalPosts,
									totalCurtidas: novoTotalCurtidas,
								},
							});
						}
					}
				}
			}
		}
		return postsRemovidos;
	} catch (error) {
		console.error("Erro ao limpar posts inválidos do Instagram:", error);
		return 0;
	}
};
const serializarConfig = (config) => ({
	canalInstagram: config.canalInstagram,
	cargoNecessario: config.cargoNecessario,
	ativo: config.ativo,
	limitePostsDia: config.limitePostsDia || 5,
	aprovarAntes: !!config.aprovarAntes,
	avisarRecusa: config.avisarRecusa !== false,
	avisarSemCargo: config.avisarSemCargo !== false,
	canalAprovacao: config.canalAprovacao || null,
	cargosAprovadores: Array.isArray(config.cargosAprovadores)
		? [...config.cargosAprovadores]
		: [],
	mensagens: Object.fromEntries(Object.keys(DEFS).map((k) => [k, config.mensagens?.[k] ?? null])),
});
const definicoes = () => Object.fromEntries(Object.entries(DEFS).map(([k, d]) => [k, V2.definicaoParaApi(k, d)]));
const limparMensagens = (m) =>
	Object.fromEntries(
		Object.entries(DEFS).map(([k, d]) => {
			if (!m?.[k]) return [k, null];
			try {
				return [k, V2.sanitizar(m[k], d)];
			} catch (e) {
				throw Object.assign(new Error(`${d.nome}: ${e.message}`), { status: 400 });
			}
		})
	);
const normalizarCargos = (valor) =>
	Array.isArray(valor)
		? [...new Set(valor.filter((id) => typeof id === "string" && /^\d{5,25}$/.test(id)))]
		: [];
const verificarResetDiario = async (userInstagram) => {
	const hoje = new Date();
	hoje.setHours(0, 0, 0, 0);
	const ultimaReset = new Date(userInstagram.ultimaResetData);
	ultimaReset.setHours(0, 0, 0, 0);
	if (hoje.getTime() !== ultimaReset.getTime()) {
		userInstagram.postsHoje = 0;
		userInstagram.ultimaResetData = hoje;
		await userInstagram.save();
	}
	return userInstagram;
};
router.get("/api/instagram/config", forceAuth, async (req, res) => {
	try {
		res.set({
			"Cache-Control": "no-store, no-cache, must-revalidate, private",
			Pragma: "no-cache",
			Expires: "0",
		});
		const serverId = process.env.ID_SERVIDOR;
		let config = await InstagramConfig.findOne({ guildID: serverId });
		if (!config) {
			config = await InstagramConfig.create({
				guildID: serverId,
				canalInstagram: null,
				cargoNecessario: null,
				ativo: false,
				limitePostsDia: 5,
			});
		}
		res.json({
			sucesso: true,
			config: serializarConfig(config),
			mensagens: definicoes(),
		});
	} catch (error) {
		console.error("Erro ao buscar config do Instagram:", error);
		res.status(500).json({
			sucesso: false,
			mensagem: "Erro ao buscar configurações",
		});
	}
});
router.post("/api/instagram/config", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		const {
			canalInstagram,
			cargoNecessario,
			ativo,
			limitePostsDia,
			aprovarAntes,
			canalAprovacao,
			cargosAprovadores,
			avisarRecusa,
			avisarSemCargo,
			mensagens,
		} = req.body;
		const aprovacao = {};
		if (aprovarAntes !== undefined) aprovacao.aprovarAntes = !!aprovarAntes;
		if (avisarRecusa !== undefined) aprovacao.avisarRecusa = !!avisarRecusa;
		if (avisarSemCargo !== undefined) aprovacao.avisarSemCargo = !!avisarSemCargo;
		if (canalAprovacao !== undefined)
			aprovacao.canalAprovacao = canalAprovacao || null;
		if (cargosAprovadores !== undefined)
			aprovacao.cargosAprovadores = normalizarCargos(cargosAprovadores);
		if (mensagens !== undefined) aprovacao.mensagens = limparMensagens(mensagens);
		let config = await InstagramConfig.findOne({ guildID: serverId });
		const aprovarLigado = aprovacao.aprovarAntes ?? !!config?.aprovarAntes;
		const canalAprovacaoFinal =
			aprovacao.canalAprovacao !== undefined
				? aprovacao.canalAprovacao
				: config?.canalAprovacao || null;
		if (aprovarLigado && !canalAprovacaoFinal) {
			const msg = "Selecione o canal de aprovação para usar o modo Aprovar antes";
			return res.status(400).json({ sucesso: false, mensagem: msg, erro: msg });
		}
		if (aprovarLigado && canalAprovacaoFinal === canalInstagram) {
			const msg =
				"O canal de aprovação precisa ser diferente do canal do Instagram";
			return res.status(400).json({ sucesso: false, mensagem: msg, erro: msg });
		}
		if (!config) {
			config = await InstagramConfig.create({
				guildID: serverId,
				canalInstagram,
				cargoNecessario,
				ativo,
				limitePostsDia: limitePostsDia || 5,
				...aprovacao,
			});
		} else {
			config.canalInstagram = canalInstagram;
			config.cargoNecessario = cargoNecessario;
			config.ativo = ativo;
			config.limitePostsDia = limitePostsDia || 5;
			Object.assign(config, aprovacao);
			config.markModified("mensagens");
			await config.save();
		}
		res.json({
			sucesso: true,
			mensagem: "Configurações salvas com sucesso",
			config: serializarConfig(config),
		});
	} catch (error) {
		if (!error.status) console.error("Erro ao salvar config do Instagram:", error);
		const motivo = error.status ? error.message : "Erro ao salvar configurações";
		res.status(error.status || 500).json({
			sucesso: false,
			mensagem: motivo,
			erro: motivo,
		});
	}
});
router.get("/api/instagram/stats", forceAuth, async (req, res) => {
	try {
		res.set({
			"Cache-Control": "no-store, no-cache, must-revalidate, private",
			Pragma: "no-cache",
			Expires: "0",
		});
		const serverId = process.env.ID_SERVIDOR;
		const stats = await Instagram.aggregate([
			{ $match: { guildID: serverId } },
			{
				$group: {
					_id: null,
					totalUsers: { $sum: 1 },
					totalPosts: { $sum: "$totalPosts" },
					totalCurtidas: { $sum: "$totalCurtidas" },
				},
			},
		]);
		const hoje = new Date();
		hoje.setHours(0, 0, 0, 0);
		const amanha = new Date(hoje);
		amanha.setDate(amanha.getDate() + 1);
		const postsHojeCount = await Instagram.aggregate([
			{ $match: { guildID: serverId } },
			{ $unwind: "$posts" },
			{
				$match: {
					"posts.createdAt": {
						$gte: hoje,
						$lt: amanha,
					},
				},
			},
			{ $count: "total" },
		]);
		const result = stats[0] || {
			totalUsers: 0,
			totalPosts: 0,
			totalCurtidas: 0,
		};
		const postsHoje = postsHojeCount[0]?.total || 0;
		res.json({
			sucesso: true,
			stats: {
				totalPosts: result.totalPosts || 0,
				totalUsers: result.totalUsers || 0,
				totalCurtidas: result.totalCurtidas || 0,
				postsHoje: postsHoje,
			},
		});
	} catch (error) {
		console.error("Erro ao buscar stats do Instagram:", error);
		res.status(500).json({
			sucesso: false,
			mensagem: "Erro ao buscar estatísticas",
		});
	}
});
router.get("/api/instagram/recent-posts", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		const limit = parseInt(req.query.limit) || 10;
		const instagrams = await Instagram.find({ guildID: serverId });
		const allPosts = [];
		instagrams.forEach((instagram) => {
			instagram.posts.forEach((post) => {
				allPosts.push({
					postID: post.postID,
					userID: instagram.userID,
					userName: `User ${instagram.userID.substring(0, 4)}...`,
					mediaType: post.mediaType,
					curtidas: post.curtidas || 0,
					totalComentarios: post.totalComentarios || 0,
					createdAt: post.createdAt,
					requiredRoleID: instagram.requiredRoleID,
				});
			});
		});
		allPosts.sort(
			(a, b) =>
				new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
		);
		const guild = client.guilds.cache.get(serverId);
		if (guild) {
			for (const post of allPosts.slice(0, limit)) {
				try {
					const member = await guild.members.fetch(post.userID);
					if (member) {
						post.userName =
							member.user.username || `User ${post.userID.substring(0, 4)}...`;
					}
				} catch (error) {}
			}
		}
		res.json({
			sucesso: true,
			posts: allPosts.slice(0, limit),
		});
	} catch (error) {
		console.error("Erro ao buscar posts recentes:", error);
		res.status(500).json({
			sucesso: false,
			mensagem: "Erro ao buscar posts",
		});
	}
});
router.get("/api/instagram/users", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		const server = client.guilds.cache.get(serverId);
		if (!server) {
			return res.status(404).json({
				sucesso: false,
				mensagem: "Servidor não encontrado",
			});
		}
		const page = parseInt(req.query.page) || 1;
		const limit = parseInt(req.query.limit) || 10;
		const skip = (page - 1) * limit;
		console.log(
			`[Instagram API] 📊 Buscando página ${page} (${limit} usuários, skip ${skip})`
		);
		const startTime = Date.now();
		const [usuarios, totalUsuarios] = await Promise.all([
			Instagram.find({ guildID: serverId })
				.select(
					"userID totalCurtidas totalPosts postsHoje isActive instagramUsername tiktokUsername createdAt ultimaResetData"
				)
				.sort({ totalCurtidas: -1 })
				.skip(skip)
				.limit(limit)
				.lean(),
			Instagram.countDocuments({ guildID: serverId }),
		]);
		console.log(
			`[Instagram API] ⚡ MongoDB query: ${Date.now() - startTime}ms - ${
				usuarios.length
			} usuários`
		);
		const usuariosData = usuarios.map((usuario) => {
			try {
				const member = server.members.cache.get(usuario.userID);
				const hoje = new Date();
				hoje.setHours(0, 0, 0, 0);
				const ultimaReset = new Date(
					usuario.ultimaResetData || usuario.createdAt
				);
				ultimaReset.setHours(0, 0, 0, 0);
				const postsHoje =
					hoje.getTime() !== ultimaReset.getTime() ? 0 : usuario.postsHoje || 0;
				let dataFormatada = "N/A";
				if (usuario.createdAt) {
					try {
						const date = new Date(usuario.createdAt);
						if (!isNaN(date.getTime())) {
							dataFormatada = date.toISOString();
						}
					} catch (e) {}
				}
				return {
					id: usuario._id,
					userID: usuario.userID,
					username: member ? member.user.username : "Usuário Desconhecido",
					displayName: member ? member.displayName : "N/A",
					tag: member ? member.user.tag : "N/A",
					avatar: member
						? `https://cdn.discordapp.com/avatars/${member.user.id}/${
								member.user.avatar
							}.${
								member.user.avatar?.startsWith("a_") ? "gif" : "png"
							}?size=128`
						: `https://cdn.discordapp.com/embed/avatars/${
								parseInt(usuario.userID) % 5
							}.png`,
					totalCurtidas: usuario.totalCurtidas || 0,
					totalPosts: usuario.totalPosts || 0,
					postsHoje: postsHoje,
					isActive: usuario.isActive,
					posts: [],
					createdAt: dataFormatada,
					instagram: usuario.instagramUsername || null,
					tiktok: usuario.tiktokUsername || null,
				};
			} catch (error) {
				console.error(`Erro ao processar usuário ${usuario.userID}:`, error);
				return {
					id: usuario._id,
					userID: usuario.userID,
					username: "Erro ao carregar",
					displayName: "N/A",
					tag: "N/A",
					avatar: `https://cdn.discordapp.com/embed/avatars/${
						parseInt(usuario.userID) % 5
					}.png`,
					totalCurtidas: usuario.totalCurtidas || 0,
					totalPosts: usuario.totalPosts || 0,
					postsHoje: usuario.postsHoje || 0,
					isActive: usuario.isActive,
					posts: [],
					createdAt: "N/A",
					instagram: null,
					tiktok: null,
				};
			}
		});
		res.set({
			"Cache-Control": "no-store, no-cache, must-revalidate, private",
			Pragma: "no-cache",
			Expires: "0",
			ETag: `"${Date.now()}"`,
		});
		console.log(
			`[Instagram API] ✅ Resposta pronta em ${Date.now() - startTime}ms`
		);
		res.json({
			sucesso: true,
			usuarios: usuariosData,
			timestamp: Date.now(),
			paginacao: {
				pagina_atual: page,
				total_paginas: Math.ceil(totalUsuarios / limit),
				total_items: totalUsuarios,
				items_por_pagina: limit,
			},
		});
	} catch (error) {
		console.error("Erro ao listar usuários do Instagram:", error);
		res.status(500).json({
			sucesso: false,
			mensagem: "Erro ao listar usuários",
		});
	}
});
router.get(
	"/api/instagram/users/:userId/posts",
	forceAuth,
	async (req, res) => {
		try {
			res.set({
				"Cache-Control": "no-store, no-cache, must-revalidate, private",
				Pragma: "no-cache",
				Expires: "0",
			});
			const { userId } = req.params;
			const serverId = process.env.ID_SERVIDOR;
			const page = parseInt(req.query.page) || 1;
			const limit = parseInt(req.query.limit) || 12;
			const skip = (page - 1) * limit;
			const usuario = await Instagram.findOne({
				_id: userId,
				guildID: serverId,
			}).lean();
			if (!usuario) {
				return res.status(404).json({
					sucesso: false,
					mensagem: "Usuário não encontrado",
				});
			}
			const totalPosts = usuario.posts?.length || 0;
			const posts = (usuario.posts || [])
				.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
				.slice(skip, skip + limit);
			res.json({
				sucesso: true,
				posts: posts,
				paginacao: {
					pagina_atual: page,
					total_paginas: Math.ceil(totalPosts / limit),
					total_items: totalPosts,
					items_por_pagina: limit,
				},
			});
		} catch (error) {
			console.error("Erro ao buscar posts do usuário:", error);
			res.status(500).json({
				sucesso: false,
				mensagem: "Erro ao buscar posts",
			});
		}
	}
);
router.get(
	"/api/instagram/posts/:postId/media",
	forceAuth,
	async (req, res) => {
		try {
			const { postId } = req.params;
			const serverId = process.env.ID_SERVIDOR;
			const server = client.guilds.cache.get(serverId);
			if (!server) {
				return res.status(404).json({
					sucesso: false,
					erro: "Servidor não encontrado",
				});
			}
			const usuario = await Instagram.findOne({
				guildID: serverId,
				"posts.postID": postId,
			});
			if (!usuario) {
				return res.status(404).json({
					sucesso: false,
					erro: "Post não encontrado",
				});
			}
			const post = usuario.posts.find((p) => p.postID === postId);
			if (!post) {
				return res.status(404).json({
					sucesso: false,
					erro: "Post não encontrado",
				});
			}
			const instagramConfig = await InstagramConfig.findOne({
				guildID: serverId,
			});
			const canalInstagramId = instagramConfig?.canalInstagram;
			if (!canalInstagramId) {
				return res.status(404).json({
					sucesso: false,
					erro: "Canal do Instagram não configurado",
				});
			}
			const channel = server.channels.cache.get(canalInstagramId);
			if (!channel) {
				return res.status(404).json({
					sucesso: false,
					erro: "Canal do Instagram não encontrado",
				});
			}
			try {
				const message = await channel.messages.fetch(post.postMsgID);
				if (!message) {
					return res.status(404).json({
						sucesso: false,
						erro: "Mensagem não encontrada no Discord",
					});
				}
				const midia = midiaDaMensagem(message);
				if (!midia) {
					return res.status(404).json({
						sucesso: false,
						erro: "Anexo não encontrado na mensagem",
					});
				}
				res.json({
					sucesso: true,
					mediaUrl: midia.url,
					mediaType: post.mediaType,
					filename: midia.nome,
				});
			} catch (error) {
				res.status(404).json({
					sucesso: false,
					erro: "Mensagem não encontrada ou foi deletada",
					detalhes: error.message,
				});
			}
		} catch (error) {
			console.error("[INSTAGRAM MEDIA] ❌ Erro crítico:", error);
			res.status(500).json({
				sucesso: false,
				erro: "Erro interno do servidor",
			});
		}
	}
);
router.delete(
	"/api/instagram/users/:userId/posts/:postId",
	forceAuth,
	async (req, res) => {
		try {
			const { userId, postId } = req.params;
			const serverId = process.env.ID_SERVIDOR;
			const server = client.guilds.cache.get(serverId);
			if (!server) {
				return res.status(404).json({
					sucesso: false,
					mensagem: "Servidor não encontrado",
				});
			}
			const usuario = await Instagram.findOne({
				_id: userId,
				guildID: serverId,
			});
			if (!usuario) {
				return res.status(404).json({
					sucesso: false,
					mensagem: "Usuário não encontrado",
				});
			}
			const post = usuario.posts.find((p) => p.postID === postId);
			if (!post) {
				return res.status(404).json({
					sucesso: false,
					mensagem: "Post não encontrado",
				});
			}
			const config = await InstagramConfig.findOne({ guildID: serverId });
			const canalId = config?.canalInstagram;
			if (canalId && post.postMsgID) {
				const channel = server.channels.cache.get(canalId);
				if (channel) {
					try {
						const message = await channel.messages.fetch(post.postMsgID);
						if (message) {
							await message.delete();
							console.log(
								`[Instagram] Mensagem ${post.postMsgID} deletada do canal`
							);
						}
					} catch (error) {
						console.log(
							`[Instagram] Mensagem ${post.postMsgID} já foi deletada ou não existe`
						);
					}
				}
			}
			usuario.posts = usuario.posts.filter((p) => p.postID !== postId);
			usuario.totalPosts = usuario.posts.length;
			usuario.totalCurtidas = usuario.posts.reduce(
				(acc, p) => acc + (p.curtidas || 0),
				0
			);
			const hoje = new Date();
			hoje.setHours(0, 0, 0, 0);
			const postDate = new Date(post.createdAt);
			postDate.setHours(0, 0, 0, 0);
			if (postDate.getTime() === hoje.getTime() && usuario.postsHoje > 0) {
				usuario.postsHoje -= 1;
				console.log(
					`[Instagram] 📉 Post deletado via dashboard era de hoje - decrementando: ${
						usuario.postsHoje + 1
					} -> ${usuario.postsHoje}`
				);
			} else {
				console.log(
					`[Instagram] ℹ️ Post deletado via dashboard não era de hoje - postsHoje mantido em ${usuario.postsHoje}`
				);
			}
			await usuario.save();
			res.json({
				sucesso: true,
				mensagem: "Post removido com sucesso!",
			});
		} catch (error) {
			console.error("Erro ao deletar post:", error);
			res.status(500).json({
				sucesso: false,
				mensagem: "Erro ao deletar post",
			});
		}
	}
);
router.delete("/api/instagram/users/:userId", forceAuth, async (req, res) => {
	try {
		const { userId } = req.params;
		const serverId = process.env.ID_SERVIDOR;
		const usuario = await Instagram.findOneAndDelete({
			_id: userId,
			guildID: serverId,
		});
		if (!usuario) {
			return res.status(404).json({
				sucesso: false,
				mensagem: "Usuário não encontrado",
			});
		}
		res.json({
			sucesso: true,
			mensagem: "Usuário removido com sucesso!",
		});
	} catch (error) {
		console.error("Erro ao remover usuário:", error);
		res.status(500).json({
			sucesso: false,
			mensagem: "Erro ao remover usuário",
		});
	}
});
router.delete(
	"/api/instagram/users/:userId/posts/:postId/comments/:commentId",
	forceAuth,
	async (req, res) => {
		try {
			const { userId, postId, commentId } = req.params;
			const serverId = process.env.ID_SERVIDOR;
			const usuario = await Instagram.findOne({
				_id: userId,
				guildID: serverId,
			});
			if (!usuario) {
				return res.status(404).json({
					sucesso: false,
					mensagem: "Usuário não encontrado",
				});
			}
			const post = usuario.posts.find((p) => p.postID === postId);
			if (!post) {
				return res.status(404).json({
					sucesso: false,
					mensagem: "Post não encontrado",
				});
			}
			const commentIndex = post.comentarios.findIndex(
				(c) => c.commentID === commentId
			);
			if (commentIndex === -1) {
				return res.status(404).json({
					sucesso: false,
					mensagem: "Comentário não encontrado",
				});
			}
			post.comentarios.splice(commentIndex, 1);
			post.totalComentarios = post.comentarios.length;
			await usuario.save();

			try {
				console.log(
					`[Instagram] 🔄 Iniciando atualização da mensagem do post ${postId}`
				);

				const config = await InstagramConfig.findOne({ guildID: serverId });
				if (!config || !config.canalInstagram) {
					console.log("[Instagram] ⚠️ Configuração ou canal não encontrado");
					return res.json({
						sucesso: true,
						mensagem: "Comentário removido com sucesso!",
					});
				}

				const channel = client.channels.cache.get(config.canalInstagram);
				if (!channel) {
					console.log("[Instagram] ⚠️ Canal não encontrado no cache");
					return res.json({
						sucesso: true,
						mensagem: "Comentário removido com sucesso!",
					});
				}

				const originalMessage = await channel.messages
					.fetch(post.postMsgID)
					.catch((error) => {
						console.error(
							"[Instagram] ❌ Erro ao buscar mensagem:",
							error.message
						);
						return null;
					});
				if (!originalMessage) {
					console.log("[Instagram] ⚠️ Mensagem original não encontrada");
					return res.json({
						sucesso: true,
						mensagem: "Comentário removido com sucesso!",
					});
				}

				await atualizarMensagemPostInstagram(client, originalMessage, post, usuario);
			} catch (error) {
				console.error(
					"[Instagram] ❌ Erro ao atualizar mensagem após deletar comentário:",
					error
				);
			}
			res.json({
				sucesso: true,
				mensagem: "Comentário removido com sucesso!",
			});
		} catch (error) {
			console.error("Erro ao remover comentário:", error);
			res.status(500).json({
				sucesso: false,
				mensagem: "Erro ao remover comentário",
			});
		}
	}
);
router.get("/api/instagram/users/:userId", forceAuth, async (req, res) => {
	try {
		const { userId } = req.params;
		const serverId = process.env.ID_SERVIDOR;
		const server = client.guilds.cache.get(serverId);
		const usuario = await Instagram.findOne({
			_id: userId,
			guildID: serverId,
		});
		if (!usuario) {
			return res.status(404).json({
				sucesso: false,
				mensagem: "Usuário não encontrado",
			});
		}
		await verificarResetDiario(usuario);
		const member = await server.members.fetch(usuario.userID).catch(() => null);
		res.json({
			sucesso: true,
			usuario: {
				id: usuario._id,
				userID: usuario.userID,
				username: member ? member.user.username : "Usuário Desconhecido",
				displayName: member ? member.displayName : "N/A",
				avatar: member
					? `https://cdn.discordapp.com/avatars/${member.user.id}/${
							member.user.avatar
						}.${member.user.avatar?.startsWith("a_") ? "gif" : "png"}?size=128`
					: `https://cdn.discordapp.com/embed/avatars/${
							parseInt(usuario.userID) % 5
						}.png`,
				totalCurtidas: usuario.totalCurtidas || 0,
				totalPosts: usuario.totalPosts || 0,
				postsHoje: usuario.postsHoje || 0,
				isActive: usuario.isActive,
				posts: usuario.posts || [],
			},
		});
	} catch (error) {
		console.error("Erro ao buscar usuário:", error);
		res.status(500).json({
			sucesso: false,
			mensagem: "Erro ao buscar usuário",
		});
	}
});
router.patch("/api/instagram/users/:userId", forceAuth, async (req, res) => {
	try {
		const { userId } = req.params;
		const { instagramUsername, tiktokUsername } = req.body;
		const serverId = process.env.ID_SERVIDOR;

		const usuario = await Instagram.findOne({
			_id: userId,
			guildID: serverId,
		});

		if (!usuario) {
			return res.status(404).json({
				sucesso: false,
				mensagem: "Usuário não encontrado",
			});
		}

		const updateFields = {};
		if (instagramUsername !== undefined) {
			updateFields.instagramUsername = instagramUsername || null;
		}
		if (tiktokUsername !== undefined) {
			updateFields.tiktokUsername = tiktokUsername || null;
		}

		await Instagram.updateOne(
			{ _id: userId, guildID: serverId },
			{ $set: updateFields }
		);

		Object.assign(usuario, updateFields);

		res.json({
			sucesso: true,
			mensagem: "Redes sociais atualizadas com sucesso!",
			usuario: {
				id: usuario._id,
				instagram: usuario.instagramUsername,
				tiktok: usuario.tiktokUsername,
			},
		});
	} catch (error) {
		console.error("Erro ao atualizar redes sociais:", error);
		res.status(500).json({
			sucesso: false,
			mensagem: "Erro ao atualizar redes sociais",
		});
	}
});
router.post("/api/instagram/cleanup", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		const server = client.guilds.cache.get(serverId);
		if (!server) {
			return res.status(404).json({
				sucesso: false,
				erro: "Servidor não encontrado",
			});
		}
		const removidos = await cleanInvalidInstagramPosts(serverId);
		const instagramConfig = await InstagramConfig.findOne({
			guildID: serverId,
		});
		const canalInstagramId = instagramConfig?.canalInstagram;
		if (!canalInstagramId) {
			return res.json({
				sucesso: true,
				removidos: removidos,
				mensagem: `${removidos} posts órfãos foram removidos. Canal do Instagram não configurado para verificar mensagens no Discord.`,
			});
		}
		const channel = server.channels.cache.get(canalInstagramId);
		if (!channel) {
			return res.json({
				sucesso: true,
				removidos: removidos,
				mensagem: `${removidos} posts órfãos foram removidos. Canal do Instagram não encontrado.`,
			});
		}
		res.json({
			sucesso: true,
			removidos: removidos,
			mensagem: `${removidos} posts órfãos foram removidos do sistema (usuários mantidos)`,
		});
	} catch (error) {
		console.error("Erro ao limpar posts órfãos do Instagram:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro ao limpar posts órfãos",
		});
	}
});
router.post("/api/instagram/recalculate", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		await cleanInvalidInstagramPosts(serverId);
		const usuarios = await Instagram.find({ guildID: serverId });
		let recalculados = 0;
		for (const usuario of usuarios) {
			const posts = usuario.posts || [];
			const postsValidos = posts.filter(
				(post) =>
					post.postID &&
					typeof post.postID === "string" &&
					post.postID.trim().length > 0
			);
			const novoTotalPosts = postsValidos.length;
			const novoTotalCurtidas = Math.max(
				0,
				postsValidos.reduce((acc, p) => acc + (p.curtidas || 0), 0)
			);
			if (
				usuario.totalPosts !== novoTotalPosts ||
				usuario.totalCurtidas !== novoTotalCurtidas ||
				usuario.totalPosts < 0 ||
				usuario.totalCurtidas < 0
			) {
				await Instagram.findByIdAndUpdate(usuario._id, {
					$set: {
						posts: postsValidos,
						totalPosts: novoTotalPosts,
						totalCurtidas: novoTotalCurtidas,
					},
				});
				recalculados++;
			}
		}
		res.json({
			sucesso: true,
			recalculados,
			mensagem: `${recalculados} usuários tiveram seus totais recalculados e valores negativos corrigidos`,
		});
	} catch (error) {
		console.error("Erro ao recalcular totais do Instagram:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro ao recalcular totais",
		});
	}
});
router.post("/api/instagram/fix-negative", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		const usuariosComValoresNegativos = await Instagram.find({
			guildID: serverId,
			$or: [
				{ totalPosts: { $lt: 0 } },
				{ totalCurtidas: { $lt: 0 } },
				{ postsHoje: { $lt: 0 } },
			],
		});
		let corrigidos = 0;
		for (const usuario of usuariosComValoresNegativos) {
			const posts = usuario.posts || [];
			const postsValidos = posts.filter(
				(p) => p.postID && p.postID.trim().length > 0
			);
			const novoTotalPosts = Math.max(0, postsValidos.length);
			const novoTotalCurtidas = Math.max(
				0,
				postsValidos.reduce((acc, p) => acc + (p.curtidas || 0), 0)
			);
			const novoPostsHoje = Math.max(0, usuario.postsHoje || 0);
			await Instagram.findByIdAndUpdate(usuario._id, {
				$set: {
					posts: postsValidos,
					totalPosts: novoTotalPosts,
					totalCurtidas: novoTotalCurtidas,
					postsHoje: novoPostsHoje,
				},
			});
			corrigidos++;
		}
		res.json({
			sucesso: true,
			corrigidos,
			mensagem: `${corrigidos} usuários com valores negativos foram corrigidos`,
		});
	} catch (error) {
		console.error("Erro ao corrigir valores negativos:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro ao corrigir valores negativos",
		});
	}
});
module.exports = router;
