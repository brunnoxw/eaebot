const Permissao = require("../../database/models/permissao");
const { autenticar } = require("../middlewares/jwtAuth");
const {
	AUTENTICADO,
	DONO,
	CATALOGO,
	encontrarRegra,
} = require("./catalogo");
const comandos = require("./comandos");
const { comoAutor } = require("../../utils/autoria");

const CHAVES_PAINEL = CATALOGO.map((p) => p.key);
const CACHE_TTL_MS = 15 * 1000;
const cache = new Map();
const METODOS_SEGUROS = new Set(["GET", "HEAD", "OPTIONS"]);

function guildId() {
	return process.env.ID_SERVIDOR;
}

function idsDonos() {
	return (process.env.DEVS || "")
		.replace(/["'<@!>]/g, "")
		.split(/[\s,;]+/)
		.map((id) => id.trim())
		.filter((id) => /^\d{17,20}$/.test(id));
}

if ((process.env.DEVS || "").trim() && idsDonos().length === 0) {
	console.warn("[RBAC] ⚠️ DEVS está preenchido mas nenhum ID válido foi encontrado. Use IDs numéricos separados por vírgula.");
} else if (!idsDonos().length) {
	console.warn("[RBAC] ⚠️ DEVS vazio: ninguém é dono do painel. Defina DEVS no .env.local.");
} else {
	console.log(`[RBAC] 👑 ${idsDonos().length} dono(s) do painel carregado(s) do DEVS.`);
}

function ehDono(userId) {
	return idsDonos().includes(String(userId));
}

function todasChaves(client) {
	return [...CHAVES_PAINEL, ...comandos.listarComandos(client).map((c) => c.key)];
}

function ehChaveComando(key) {
	return key.startsWith(comandos.PREFIXO);
}

async function obterGuild(client) {
	const id = guildId();
	if (!id || !client) return null;
	return (
		client.guilds.cache.get(id) ||
		(await client.guilds.fetch(id).catch(() => null))
	);
}

async function obterMembro(guild, userId) {
	if (!guild) return null;
	return (
		guild.members.cache.get(userId) ||
		(await guild.members.fetch(userId).catch(() => null))
	);
}

function normalizar(lista, client) {
	const validas = new Set(todasChaves(client));
	return [...new Set((lista || []).filter((k) => validas.has(k)))];
}

async function resolverAcesso(client, userId) {
	userId = String(userId);
	const agora = Date.now();
	const emCache = cache.get(userId);
	if (emCache && emCache.expira > agora) return emCache.valor;

	const guild = await obterGuild(client);
	const membro = await obterMembro(guild, userId);
	const posicaoMaisAlta = membro ? membro.roles.highest.position : -1;

	let valor;
	if (ehDono(userId)) {
		valor = { userId, dono: true, permissoes: todasChaves(client), posicaoMaisAlta };
	} else {
		const cargos = membro
			? [...membro.roles.cache.keys()].filter((id) => id !== guild.id)
			: [];
		const docs = await Permissao.find({
			guildID: guildId(),
			$or: [
				{ tipo: "usuario", alvoId: userId },
				{ tipo: "cargo", alvoId: { $in: cargos } },
			],
		})
			.select("permissoes")
			.lean();
		let permissoes = normalizar(docs.flatMap((d) => d.permissoes), client);
		if (permissoes.includes("posse")) permissoes = todasChaves(client);
		valor = { userId, dono: false, permissoes, posicaoMaisAlta };
	}

	cache.set(userId, { valor, expira: agora + CACHE_TTL_MS });
	return valor;
}

function invalidarCache() {
	cache.clear();
}

function temAcessoAoPainel(acesso) {
	return acesso.dono || acesso.permissoes.some((k) => !ehChaveComando(k));
}

function pode(acesso, perm) {
	if (!acesso) return false;
	if (Array.isArray(perm)) return perm.some((p) => pode(acesso, p));
	if (perm === AUTENTICADO) return temAcessoAoPainel(acesso);
	if (perm === DONO) return acesso.dono;
	return acesso.dono || acesso.permissoes.includes(perm);
}

function concediveis(acesso, client) {
	if (acesso.dono) return todasChaves(client);
	if (!acesso.permissoes.includes("gerenciar_permissoes")) return [];
	return acesso.permissoes.filter((k) => k !== "posse");
}

async function podeUsarComando(client, userId, cmd, origem) {
	if (ehDono(userId)) return { ok: true };
	const chave = comandos.chaveComando(cmd, origem);
	let modo = "padrao";
	try {
		modo = (await comandos.obterModos()).get(chave) || "padrao";
	} catch (e) {
		console.error("[RBAC] ⚠️ Não foi possível ler os modos dos comandos:", e.message);
		return { ok: true };
	}
	if (modo === "padrao") return { ok: true };
	if (modo === "desativado") {
		return { ok: false, motivo: "Este comando está desativado." };
	}
	try {
		const acesso = await resolverAcesso(client, userId);
		if (acesso.permissoes.includes(chave)) return { ok: true, liberado: true };
	} catch (e) {
		console.error("[RBAC] ❌ Erro ao verificar permissão de comando:", e.message);
	}
	return { ok: false, motivo: "Você não tem permissão para usar este comando." };
}

function origensPermitidas(req) {
	const origens = new Set();
	if (process.env.FRONTEND_URL) {
		origens.add(process.env.FRONTEND_URL.replace(/\/$/, ""));
	}
	origens.add(`${req.protocol}://${req.get("host")}`);
	return origens;
}

function origemValida(req) {
	const origem = req.get("origin") || req.get("referer");
	if (!origem) return true;
	try {
		const { origin } = new URL(origem);
		return origensPermitidas(req).has(origin);
	} catch {
		return false;
	}
}

function middlewareRbac(req, res, next) {
	if (!req.path.startsWith("/api/")) return next();

	const regra = encontrarRegra(req.method, req.path);
	if (regra?.publico) return next();

	const { user, via } = autenticar(req);
	if (!user) {
		return res.status(401).json({ error: "Não autenticado", authenticated: false });
	}

	if (via === "sessao" && !METODOS_SEGUROS.has(req.method) && !origemValida(req)) {
		return res.status(403).json({ error: "Origem da requisição não permitida" });
	}

	resolverAcesso(req.app.locals.client, user.id)
		.then((acesso) => {
			if (!temAcessoAoPainel(acesso)) {
				return res.status(403).json({
					error: "Você não tem acesso a este painel.",
					codigo: "SEM_ACESSO",
				});
			}

			const necessaria = regra ? regra.perm : DONO;
			if (!regra) {
				console.warn(
					`[RBAC] ⚠️ Rota sem regra no catálogo (exigindo DONO): ${req.method} ${req.path}`
				);
			}

			if (!pode(acesso, necessaria)) {
				return res.status(403).json({
					error: "Você não tem permissão para esta ação.",
					codigo: "SEM_PERMISSAO",
					permissao: necessaria === DONO ? "dono" : [].concat(necessaria).join(" ou "),
				});
			}

			req.user = user;
			req.rbac = acesso;
			if (req.session) req.session.user = user;
			comoAutor(user, "painel", next);
		})
		.catch((err) => {
			console.error("[RBAC] ❌ Erro ao resolver permissões:", err.message);
			res.status(503).json({ error: "Não foi possível verificar suas permissões." });
		});
}

function forceAuth(req, res, next) {
	if (req.rbac && req.user) return next();
	if (req.path.startsWith("/api/")) {
		return res.status(401).json({ error: "Não autenticado", authenticated: false });
	}
	return res.redirect("/dashboard/login");
}

module.exports = {
	middlewareRbac,
	forceAuth,
	resolverAcesso,
	invalidarCache,
	pode,
	concediveis,
	ehDono,
	idsDonos,
	obterGuild,
	obterMembro,
	normalizar,
	todasChaves,
	temAcessoAoPainel,
	podeUsarComando,
	guildId,
};
