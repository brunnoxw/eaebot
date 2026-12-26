const { Collection } = require("discord.js");
const moment = require("moment/moment");
moment.locale("pt-br");

if (typeof global === "undefined") {
	console.error("❌ ERRO CRÍTICO: Objeto global não está disponível!");
	process.exit(1);
}

const nomeEmojis = ["erro", "certo", "alerta", "carregando"];
const emojis_padrao = {
	erro: "❌",
	certo: "✅",
	alerta: "⚠️",
	carregando: "⏳",
};
global.RESET = process.stdout.isTTY ? "\x1b[0m" : "";
global.VERDE = process.stdout.isTTY ? "\x1b[32m" : "";
global.VERMELHO = process.stdout.isTTY ? "\x1b[31m" : "";
global.AMARELO = process.stdout.isTTY ? "\x1b[33m" : "";
global.ROXO = process.stdout.isTTY ? "\x1b[35m" : "";
global.modo_verbose = process.argv.includes("--verbose");
global.plural = (qtd, singular, plural) => (qtd === 1 ? singular : plural);
global.verbose = (titulo, str) =>
	`${AMARELO}[VERBOSE][${titulo}]:${RESET} ${str}`;
global.destaque = (str) =>
	process.stdout.isTTY ? `\x1b[97m\x1b[100m${str}${RESET}` : str;
global.ok = `${VERDE}√${RESET}`;
global.erro = `${VERMELHO}×${RESET}`;
global.carregando = `${AMARELO}~${RESET}`;
global.getKeyByValue = function (object, value) {
	return Object.keys(object).find((key) => object[key] === value);
};
global.traduzir_pt = function (permissionKey) {
	const translations = {
		CreateInstantInvite: "Criar Convite Instantâneo",
		KickMembers: "Expulsar Membros",
		BanMembers: "Banir Membros",
		Administrator: "Administrador",
		ManageChannels: "Gerenciar Canais",
		ManageGuild: "Gerenciar Servidor",
		AddReactions: "Adicionar Reações",
		ViewAuditLog: "Ver Log de Auditoria",
		PrioritySpeaker: "Orador Prioritário",
		Stream: "Transmitir",
		ViewChannel: "Ver Canal",
		SendMessages: "Enviar Mensagens",
		SendTTSMessages: "Enviar Mensagens TTS",
		ManageMessages: "Gerenciar Mensagens",
		EmbedLinks: "Incorporar Links",
		AttachFiles: "Anexar Arquivos",
		ReadMessageHistory: "Ler Histórico de Mensagens",
		MentionEveryone: "Mencionar Todos",
		UseExternalEmojis: "Usar Emojis Externos",
		ViewGuildInsights: "Ver Insights do Servidor",
		Connect: "Conectar",
		Speak: "Falar",
		MuteMembers: "Silenciar Membros",
		DeafenMembers: "Ensurdecer Membros",
		MoveMembers: "Mover Membros",
		UseVAD: "Usar Detecção de Voz",
		ChangeNickname: "Mudar Apelido",
		ManageNicknames: "Gerenciar Apelidos",
		ManageRoles: "Gerenciar Cargos",
		ManageWebhooks: "Gerenciar Webhooks",
		ManageEmojisAndStickers: "Gerenciar Emojis e Adesivos",
		ManageGuildExpressions: "Gerenciar Expressões do Servidor",
		UseApplicationCommands: "Usar Comandos de Aplicativo",
		RequestToSpeak: "Solicitar Falar",
		ManageEvents: "Gerenciar Eventos",
		ManageThreads: "Gerenciar Tópicos",
		CreatePublicThreads: "Criar Tópicos Públicos",
		CreatePrivateThreads: "Criar Tópicos Privados",
		UseExternalStickers: "Usar Adesivos Externos",
		SendMessagesInThreads: "Enviar Mensagens em Tópicos",
		UseEmbeddedActivities: "Usar Atividades Incorporadas",
		ModerateMembers: "Moderar Membros",
		ViewCreatorMonetizationAnalytics: "Ver Análises de Monetização do Criador",
		UseSoundboard: "Usar Mesa de Som",
		CreateGuildExpressions: "Criar Expressões do Servidor",
		CreateEvents: "Criar Eventos",
		UseExternalSounds: "Usar Sons Externos",
		SendVoiceMessages: "Enviar Mensagens de Voz",
		SendPolls: "Enviar Enquetes",
	};
	return translations[permissionKey] || permissionKey;
};
global.escapeRegex = function (newprefix) {
	return newprefix.replace(/[.*+?^${}()|[\]\\]/g, `\\$&`);
};
global.cooldown = function (interaction, cmd) {
	if (!interaction || !cmd) return;
	let { client, member } = interaction;
	if (!client.cooldowns.has(cmd.name)) {
		client.cooldowns.set(cmd.name, new Collection());
	}
	const now = Date.now();
	const timestamps = client.cooldowns.get(cmd.name);
	const cooldownAmount = cmd.cooldown * 1000;
	if (timestamps.has(member.id)) {
		const expirationTime = timestamps.get(member.id) + cooldownAmount;
		if (now < expirationTime) {
			const timeLeft = (expirationTime - now) / 1000;
			return timeLeft;
		} else {
			timestamps.set(member.id, now);
			setTimeout(() => timestamps.delete(member.id), cooldownAmount);
			return false;
		}
	} else {
		timestamps.set(member.id, now);
		setTimeout(() => timestamps.delete(member.id), cooldownAmount);
		return false;
	}
};
global.forceAuth = function (req, res, next) {
	return require("../dashboard/rbac").forceAuth(req, res, next);
};

const cacheManager = require("./cache");

global._client = null;
global._emojiCache = new Map();
global._emojiCacheReady = false;

global.setEmojiClient = function (client) {
	global._client = client;
	cacheManager.setClient(client);
};

global.buildEmojiCache = function () {
	cacheManager.buildEmojiCache();
	if (cacheManager.emojiCache) {
		global._emojiCacheReady = cacheManager.emojiCache.size > 0;
		global._emojiCache = cacheManager.emojiCache;
	}
};

global.emoji = function (nome) {
	return cacheManager.getEmoji(nome);
};

global.listarEmojis = function () {
	const client = require("../index");
	if (!client.application?.emojis) {
		return [];
	}
	return client.application.emojis.cache.map((emoji) => ({
		nome: emoji.name,
		id: emoji.id,
		formato: `<:${emoji.name}:${emoji.id}>`,
		url: emoji.imageURL(),
	}));
};
global.temEmoji = function (nome) {
	const client = require("../index");
	if (!client.application?.emojis) {
		return false;
	}
	return client.application.emojis.cache.some((e) => e.name === nome);
};
const vencordCache = new Map();
const vencordCacheExpiry = 5 * 60 * 1000;
global.get_atividades = async function (
	userId,
	client,
	nitroDate = null,
	boostDate = null
) {
	try {
		const userFinal = await client.users
			.fetch(userId, { force: true })
			.catch(() => null);
		if (!userFinal) return null;
		let badges = get_badges(userFinal.flags.toArray());
		const avatarDecoration = userFinal.avatarDecorationData
			? avatarDecorationUrl(userFinal.avatarDecorationData.asset)
			: null;
		const nitroBadge = nitroDate
			? await getBadgeByType(nitroDate, "nitro")
			: null;
		const boostBadge = boostDate
			? await getBadgeByType(boostDate, "boost")
			: null;
		if (nitroBadge) {
			badges.push({
				name: "Nitro",
				url: nitroBadge.badge,
				popup: "Discord Nitro",
			});
		}
		if (boostBadge) {
			badges.push({
				name: "Nitro_Boost",
				url: boostBadge.badge,
				popup: boostBadge.databoost,
			});
		}
		const vencordBadge = await vencordCached(userFinal.id);
		if (vencordBadge) {
			badges.push({
				name: "VencordBadge",
				url: vencordBadge.badge,
				popup: vencordBadge.tooltip,
			});
		}
		return {
			beta: true,
			device: await get_devices(userFinal),
			layout: "default",
			username: userFinal.username,
			banner: userFinal.bannerURL({
				dynamic: true,
				size: 4096,
				extension: "png",
			}),
			id: userFinal.id,
			avatarDecoration,
			global_name: userFinal.globalName,
			user_status: getStatusImage(userFinal?.presence?.status || "offline"),
			avatar: userFinal.displayAvatarURL({
				dynamic: true,
				extension: "png",
				size: 4096,
			}),
			created_at: moment(userFinal.createdAt).format("LL"),
			badges,
			boost: boostBadge,
			nitro: nitroBadge,
		};
	} catch (error) {
		console.error("Erro ao executar get_atividades:", error);
		return null;
	}
};
global.getBadgeByType = async function (date, type = "boost") {
	if (!date) return null;
	const now = moment().utc();
	const startDate = moment(date).utc();
	const duration = moment.duration(now.diff(startDate));
	const totalDays = now.diff(startDate, "days");
	const formatDuration = (duration) => {
		const parts = [];
		const years = duration.years();
		const months = duration.months();
		const days = duration.days();
		const hours = duration.hours();
		const minutes = duration.minutes();
		if (years > 0) parts.push(`${years} ano${years > 1 ? "s" : ""}`);
		if (months > 0) parts.push(`${months} mês${months > 1 ? "es" : ""}`);
		if (days > 0) parts.push(`${days} dia${days > 1 ? "s" : ""}`);
		if (hours > 0) parts.push(`${hours} hora${hours > 1 ? "s" : ""}`);
		if (minutes > 0) parts.push(`${minutes} minuto${minutes > 1 ? "s" : ""}`);
		if (parts.length > 1) {
			const last = parts.pop();
			return parts.join(", ") + " e " + last;
		}
		return parts[0];
	};
	if (type === "boost") {
		const emojis = {
			1: "https://ik.imagekit.io/xys3wb0qo/boosts/discordboost1.svg",
			2: "https://ik.imagekit.io/xys3wb0qo/boosts/discordboost2.svg",
			3: "https://ik.imagekit.io/xys3wb0qo/boosts/discordboost3.svg",
			6: "https://ik.imagekit.io/xys3wb0qo/boosts/discordboost4.svg",
			9: "https://ik.imagekit.io/xys3wb0qo/boosts/discordboost5.svg",
			12: "https://ik.imagekit.io/xys3wb0qo/boosts/discordboost6.svg",
			15: "https://ik.imagekit.io/xys3wb0qo/boosts/discordboost7.svg",
			18: "https://ik.imagekit.io/xys3wb0qo/boosts/discordboost8.svg",
			24: "https://ik.imagekit.io/xys3wb0qo/boosts/discordboost9.svg",
		};
		let previous = 1;
		let next = 2;
		const monthsElapsed = now.diff(startDate, "months", true);
		for (const key in emojis) {
			const months = parseInt(key);
			if (monthsElapsed >= months) {
				previous = months;
			} else {
				next = months;
				break;
			}
		}
		const proxDate = moment(startDate).add(next, "months");
		const diasRestantes = proxDate.diff(now, "days");
		const diasTotais = proxDate.diff(
			moment(startDate).add(previous, "months"),
			"days"
		);
		return {
			nome: `boost_${previous}`,
			badge: emojis[previous],
			prox: emojis[next] || null,
			databoost: `${startDate.format("lll")} (Há ${formatDuration(duration)})`,
			dataprox: next
				? `${proxDate.format("lll")} (Em ${formatDuration(
						moment.duration(proxDate.diff(now))
					)})`
				: null,
			dias_restantes: next ? Math.max(0, diasRestantes) : null,
			dias_totais: next ? diasTotais : null,
		};
	} else if (type === "nitro") {
		const levels = [
			{
				days: 30,
				name: "Bronze",
				img: "https://ik.imagekit.io/xys3wb0qo/badges/bronze.png",
			},
			{
				days: 60,
				name: "Prata",
				img: "https://ik.imagekit.io/xys3wb0qo/badges/silver.png",
			},
			{
				days: 180,
				name: "Ouro",
				img: "https://ik.imagekit.io/xys3wb0qo/badges/gold.png",
			},
			{
				days: 365,
				name: "Platina",
				img: "https://ik.imagekit.io/xys3wb0qo/badges/platinum.png",
			},
			{
				days: 730,
				name: "Diamante",
				img: "https://ik.imagekit.io/xys3wb0qo/badges/diamond.png",
			},
			{
				days: 1095,
				name: "Esmeralda",
				img: "https://ik.imagekit.io/xys3wb0qo/badges/emerald.png",
			},
			{
				days: 1460,
				name: "Rubi",
				img: "https://ik.imagekit.io/xys3wb0qo/badges/ruby.png",
			},
			{
				days: 1825,
				name: "Opala",
				img: "https://ik.imagekit.io/xys3wb0qo/badges/opal.png",
			},
		];
		let current = levels[0];
		let next = null;
		for (let i = 0; i < levels.length; i++) {
			const level = levels[i];
			if (totalDays >= level.days) {
				current = level;
				if (i + 1 < levels.length) {
					next = levels[i + 1];
				}
			} else {
				next = level;
				break;
			}
		}
		const proxDate = next ? moment(startDate).add(next.days, "days") : null;
		return {
			nome: `nitro_${current.name.toLowerCase()}`,
			badge: current.img,
			prox: next ? next.img : null,
			datanitro: `${startDate.format("lll")} (Há ${formatDuration(duration)})`,
			dataprox:
				next && proxDate
					? `${proxDate.format("lll")} (Em ${formatDuration(moment.duration(proxDate.diff(now)))})`
					: null,
			dias_restantes:
				next && proxDate ? Math.max(0, proxDate.diff(now, "days")) : null,
			dias_totais: next ? next.days - current.days : null,
		};
	} else {
		return null;
	}
};
global.getBoost = async function (id, get_info = null) {
	return { userx: null, boost_date: null };
};
global.get_badges = function (array) {
	const userBadges = {
		Nitro: {
			name: "Nitro",
			url: "https://ik.imagekit.io/xys3wb0qo/discordnitro.svg",
			popup: "Nitro",
		},
		HypeSquadOnlineHouse1: {
			name: "HypeSquadOnlineHouse1",
			url: "https://ik.imagekit.io/xys3wb0qo/hypesquadbravery.svg",
			popup: "HypeSquad Bravery",
		},
		HypeSquadOnlineHouse2: {
			name: "HypeSquadOnlineHouse2",
			url: "https://ik.imagekit.io/xys3wb0qo/hypesquadbrilliance.svg",
			popup: "HypeSquad Brilliance",
		},
		HypeSquadOnlineHouse3: {
			name: "HypeSquadOnlineHouse3",
			url: "https://ik.imagekit.io/xys3wb0qo/hypesquadbalance.svg",
			popup: "HypeSquad Balance",
		},
		ActiveDeveloper: {
			name: "ActiveDeveloper",
			url: "https://ik.imagekit.io/xys3wb0qo/activedeveloper.svg",
			popup: "Active Developer",
		},
		PremiumEarlySupporter: {
			name: "PremiumEarlySupporter",
			url: "https://ik.imagekit.io/xys3wb0qo/discordearlysupporter.svg",
			popup: "Early Supporter",
		},
		VerifiedDeveloper: {
			name: "VerifiedDeveloper",
			url: "https://ik.imagekit.io/xys3wb0qo/discordbotdev.svg",
			popup: "Verified Developer",
		},
		novo_nick: {
			name: "NewUsername",
			url: "https://ik.imagekit.io/xys3wb0qo/username.png",
			popup: "Legacy Username",
		},
	};
	return array && array.length
		? array.map((badge) => userBadges[badge]).filter(Boolean)
		: [];
};
async function get_devices(user) {
	const devices = user.presence?.clientStatus;
	return devices ? Object.keys(devices) : [];
}
function getStatusImage(status) {
	const statusImages = {
		idle: "https://ik.imagekit.io/4n3hscd51et/idleIcon_-qezW2kP5.png",
		dnd: "https://ik.imagekit.io/4n3hscd51et/dndIcon_b40EnR7HU_2__i-p4PWgqR.png",
		online: "https://ik.imagekit.io/4n3hscd51et/onlineIcon_GOHCnfMP1.png",
		offline:
			"https://ik.imagekit.io/4n3hscd51et/offlineIcon_vX0M6WlhB_1__Y04pSWRK6.png",
	};
	const img = statusImages[status] || statusImages.offline;
	return { status, img };
}
async function vencordCached(id) {
	if (vencordCache.has(id)) {
		const cached = vencordCache.get(id);
		const now = Date.now();
		if (now - cached.timestamp < vencordCacheExpiry) {
			return cached.data;
		} else {
			vencordCache.delete(id);
		}
	}
	try {
		const req = await fetch(`https://badges.vencord.dev/badges.json`);
		if (req.status !== 200) return null;
		const data = await req.json();
		if (!data[id]) {
			vencordCache.set(id, {
				data: null,
				timestamp: Date.now(),
			});
			return null;
		}
		const firstBadge = data[id][0];
		const result = firstBadge
			? { badge: firstBadge.badge, tooltip: firstBadge.tooltip }
			: null;
		vencordCache.set(id, {
			data: result,
			timestamp: Date.now(),
		});
		return result;
	} catch (error) {
		console.error("Erro ao buscar badge do Vencord:", error);
		return null;
	}
}
global.avatarDecoration = async function (client, userId) {
	return "none";
};
const avatarDecorationUrl = (asset, size = 128) => {
	return `https://cdn.discordapp.com/avatar-decoration-presets/${asset}.png?size=${size}&passthrough=${asset.startsWith("a_")}`;
};
global.corEmbed = async function () {
	return (
		client.database.bot.findOne({ botId: process.env.ID_BOT })?.cor_embed ||
		process.env.COR_EMBED
	);
};
global.gerarPostId = function () {
	const chars =
		"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
	let result = "";
	for (let i = 0; i < 12; i++) {
		result += chars.charAt(Math.floor(Math.random() * chars.length));
	}
	return result;
};

global.checkSocial = async function (type, arroba) {
	const validTypes = ["insta", "tiktok"];

	if (!validTypes.includes(type)) {
		console.error(`[checkSocial] Tipo inválido: ${type}`);
		return {
			success: false,
			error: `Tipo inválido. Use: ${validTypes.join(", ")}`,
		};
	}

	if (!arroba) {
		console.error('[checkSocial] Parâmetro "arroba" não fornecido');
		return {
			success: false,
			error: 'O parâmetro "arroba" é obrigatório',
		};
	}

	const apiKey = process.env.API_KEY_EAE;
	if (!apiKey) {
		console.error("[checkSocial] API_KEY_EAE não configurada no .env");
		return {
			success: false,
			error: "API Key não configurada",
		};
	}

	const username = arroba.replace(/^@/, "");

	try {
		const url = `https://api.brunno.pw/api/${type}?username=${encodeURIComponent(username)}`;
		const response = await fetch(url, {
			headers: {
				"x-api-key": apiKey,
			},

		});

		if (!response.ok) {
			console.error(
				`[checkSocial] Erro na API: ${response.status} ${response.statusText}`
			);
			return {
				success: false,
				error: `Erro na API: ${response.status} ${response.statusText}`,
			};
		}

		const data = await response.json();
		return {
			success: true,
			data,
		};
	} catch (error) {
		console.error(`[checkSocial] Erro ao buscar dados de ${type}:`, error);
		return {
			success: false,
			error: error.message,
		};
	}
};

global.getTikTokVideo = async function (url) {
	try {
		const videoIdMatch = url.match(/\/video\/(\d+)/);
		if (!videoIdMatch) {
			return {
				success: false,
				error: "URL do TikTok inválida",
			};
		}

		const apiUrl = 'https://www.tikwm.com/api/';
		const response = await fetch(apiUrl, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
			},
			body: JSON.stringify({
				url: url,
				hd: 1
			})
		});

		const data = await response.json();

		if (data.code !== 0) {
			return {
				success: false,
				error: "Falha ao obter informações do vídeo",
			};
		}

		const videoData = data.data;

		const result = {
			id: videoData.id,
			description: videoData.title,
			createTime: new Date(videoData.create_time * 1000).toLocaleString('pt-BR'),
			author: {
				id: videoData.author.id,
				nickname: videoData.author.nickname,
				username: videoData.author.unique_id,
				avatarUrl: videoData.author.avatar
			},
			stats: {
				plays: videoData.play_count,
				likes: videoData.digg_count,
				shares: videoData.share_count,
				comments: videoData.comment_count
			},
			video: {
				duration: videoData.duration,
				originalUrl: videoData.play,
				hdUrl: videoData.hdplay,
				downloadUrl: videoData.hdplay || videoData.play,
				width: videoData.width,
				height: videoData.height,
			},
			music: {
				title: videoData.music_info.title,
				author: videoData.music_info.author,
				duration: videoData.music_info.duration,
				url: videoData.music_info.play
			},
			hashtags: (videoData.hashtags || []).map(tag => tag.name)
		};

		return {
			success: true,
			data: result,
		};
	} catch (error) {
		console.error('[getTikTokVideo] Erro ao buscar vídeo:', error);
		return {
			success: false,
			error: error.message,
		};
	}
};

global.getSocialVideo = async function (url) {
	try {
		let platform = 'unknown';
		if (url.includes('instagram.com')) platform = 'instagram';
		else if (url.includes('youtube.com')) platform = 'youtube';
		else if (url.includes('facebook.com')) platform = 'facebook';
		else if (url.includes('pinterest.com') || url.includes('pin.it')) platform = 'pinterest';

		const apis = [
			`https://allvideodownloader.cc/wp-json/aio-dl/video-data/`,
		];

		let lastError = null;

		for (const apiUrl of apis) {
			try {
				const controller = new AbortController();
				const timeout = setTimeout(() => controller.abort(), 30000);

				let response;
				let data;

				if (apiUrl.includes('allvideodownloader.cc')) {
					response = await fetch(apiUrl, {
						method: 'POST',
						headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
						body: `url=${encodeURIComponent(url)}`,
						signal: controller.signal
					});
				} else {
					response = await fetch(apiUrl, { signal: controller.signal });
				}

				clearTimeout(timeout);

				if (!response.ok) {
					lastError = `API retornou HTTP ${response.status}`;
					continue;
				}

				data = await response.json();

				let media_url = null;
				let title = 'Sem título';

				if (data.status === 'success' && data.media_url) {
					media_url = data.media_url;
					title = data.title || 'Sem título';
				}
				else if (data.data && data.data.url) {
					media_url = data.data.url;
					title = data.data.title || 'Sem título';
				}
				else if (data.medias && data.medias.length > 0) {
					media_url = data.medias[0].url;
					title = data.title || 'Sem título';
				}

				if (media_url) {
					console.log(`[getSocialVideo] Vídeo encontrado via ${apiUrl}`);
					return {
						success: true,
						data: {
							platform: platform,
							title: title,
							media_url: media_url,
							thumbnail: data.thumbnail || null,
						},
					};
				}

				lastError = 'API não retornou URL de vídeo válida';
			} catch (err) {
				if (err.name === 'AbortError') {
					lastError = `Timeout (30s)`;
				} else {
					lastError = err.message;
				}
				console.error(`[getSocialVideo] Erro com API ${apiUrl}:`, err.message);
			}
		}

		return {
			success: false,
			error: `Todas as APIs falharam. Último erro: ${lastError}`,
		};

	} catch (error) {
		console.error('[getSocialVideo] Erro geral:', error);
		return {
			success: false,
			error: error.message,
		};
	}
};
