const { log } = require("../../terminal");
const router = require("express").Router();
const crypto = require("crypto");
const { gerarToken } = require("../middlewares/jwtAuth");
const { resolverAcesso, temAcessoAoPainel } = require("../rbac");

const scopes = process.env.SCOPES.split(",")
	.map((s) => s.trim())
	.join("+");

router.get("/dashboard/login", (req, res) => {
	const client = req.app.locals.client;
	const state = crypto.randomBytes(24).toString("hex");
	req.session.oauthState = state;
	const redirectUrl = `https://discord.com/api/oauth2/authorize?client_id=${client.user.id}&scope=${scopes}&redirect_uri=${encodeURIComponent(process.env.REDIRECT_URI)}&response_type=code&state=${state}`;
	console.log("[LOGIN] 🔐 Iniciando login do Discord");
	console.log("[LOGIN] 📍 REDIRECT_URI:", process.env.REDIRECT_URI);
	req.session.save(() => res.redirect(redirectUrl));
});

router.get("/callback", async (req, res) => {
	console.log("[CALLBACK] 📥 Callback recebido do Discord");

	const client = req.app.locals.client;
	const codigo = req.query.code;

	if (req.query.error) {
		console.log("[CALLBACK] ❌ Erro no callback:", req.query.error);
		return res.redirect("/");
	}

	const stateEsperado = req.session.oauthState;
	delete req.session.oauthState;
	if (
		!stateEsperado ||
		typeof req.query.state !== "string" ||
		Buffer.byteLength(req.query.state) !== Buffer.byteLength(stateEsperado) ||
		!crypto.timingSafeEqual(Buffer.from(req.query.state), Buffer.from(stateEsperado))
	) {
		console.log("[CALLBACK] ❌ state OAuth inválido");
		return res.status(400).send("Sessão de login inválida ou expirada. Tente entrar novamente.");
	}

	if (!codigo) {
		console.log("[CALLBACK] ❌ Código não recebido");
		return res.send("Sem código recebido.");
	}


	const tokenParams = {
		client_id: client.user.id,
		client_secret: process.env.CLIENT_SECRET,
		code: codigo,
		grant_type: "authorization_code",
		redirect_uri: process.env.REDIRECT_URI,
		scope: scopes.split("+"),
	};

	console.log("[CALLBACK] 🔄 Trocando código por token...");
	console.log(
		"[CALLBACK] 📍 Token endpoint redirect_uri:",
		tokenParams.redirect_uri
	);

	const resposta = await fetch("https://discord.com/api/oauth2/token", {
		method: "POST",
		body: new URLSearchParams(tokenParams),
		headers: {
			"Content-Type": "application/x-www-form-urlencoded",
		},
	}).then((res) => res.json());

	console.log("[CALLBACK] 📦 Resposta do token:", {
		hasAccessToken: !!resposta.access_token,
		hasError: !!resposta.error,
		error: resposta.error || "nenhum",
	});

	if (!resposta.access_token) {
		console.log("[CALLBACK] ❌ Token não recebido:", resposta);
		return res.status(400).send("Parece que ocorreu um erro no seu login. Tente novamente.");
	}

	console.log("[CALLBACK] ✅ Token recebido com sucesso");
	console.log("[CALLBACK] 🔄 Buscando dados do usuário...");

	const usuario = await fetch("https://discord.com/api/users/@me", {
		headers: {
			authorization: `${resposta.token_type} ${resposta.access_token}`,
		},
	}).then((res) => res.json());

	console.log("[CALLBACK] 👤 Dados do usuário:", {
		id: usuario.id,
		username: usuario.username,
		global_name: usuario.global_name,
	});

	if (!usuario.username) {
		console.log("[CALLBACK] ❌ Username não encontrado");
		return res.send("Parece que ocorreu um erro no seu login.");
	}
	const acesso = await resolverAcesso(client, usuario.id).catch((e) => {
		console.log("[CALLBACK] ❌ Erro ao verificar permissões:", e.message);
		return null;
	});

	if (!acesso || !temAcessoAoPainel(acesso)) {
		const motivo = acesso ? "sem_permissao" : "erro_permissoes";
		log.aviso("login", `Acesso negado para ${usuario.username} (${usuario.id}): ${motivo}. Para liberar, coloque o ID em DEVS ou dê uma permissão em Permissões.`);
		const query = `?motivo=${motivo}&id=${usuario.id}`;
		if (process.env.FRONTEND_SEPARADO === "true") {
			const frontendUrl = (process.env.FRONTEND_URL || "http://localhost:3000").replace(/\/$/, "");
			return res.redirect(`${frontendUrl}/acesso-negado${query}`);
		}
		return res.redirect(`/acesso-negado${query}`);
	}
	log.info("login", `${usuario.username} entrou no painel`);

	const userData = {
		id: usuario.id,
		nome: usuario.username,
		global_name: usuario.global_name,
		foto: usuario.avatar
			? `https://cdn.discordapp.com/avatars/${usuario.id}/${usuario.avatar}?size=4096`
			: "https://cdn.discordapp.com/embed/avatars/0.png",
	};

	const token = gerarToken(userData);

	console.log("[CALLBACK] 🎫 Token JWT gerado");
	console.log(
		"[CALLBACK] 🔧 FRONTEND_SEPARADO:",
		process.env.FRONTEND_SEPARADO
	);

	await new Promise((ok) =>
		req.session.regenerate(() => {
			req.session.user = userData;
			req.session.token = token;
			ok();
		})
	);

	if (process.env.FRONTEND_SEPARADO === "true") {
		const frontendUrl = (
			process.env.FRONTEND_URL || "http://localhost:3000"
		).replace(/\/$/, "");

		const redirectUrl = `${frontendUrl}/auth/callback?token=${token}`;
		console.log("[CALLBACK] 🔀 Redirecionando para frontend com token JWT");
		res.redirect(redirectUrl);
	} else {
		console.log("[CALLBACK] 🔀 Redirecionando para rota local: /dashboard");
		res.redirect("/dashboard");
	}
});
router.get("/logout", (req, res) => {
	req.session.destroy(() => {
		res.redirect("/");
	});
});
module.exports = router;
