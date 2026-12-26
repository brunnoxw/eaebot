const router = require("express").Router();
const {
	verificarToken,
	verificarTokenOpcional,
} = require("../middlewares/jwtAuth");

router.get("/api/auth/validate-token", (req, res) => {
	const token =
		req.query.token || req.headers.authorization?.replace("Bearer ", "");

	console.log("[VALIDATE TOKEN] 🔍 Validando token...");
	console.log("[VALIDATE TOKEN] 🎫 Token presente:", !!token);

	if (!token) {
		console.log("[VALIDATE TOKEN] ❌ Token não fornecido");
		return res.status(401).json({ authenticated: false });
	}

	const { verificarJwt } = require("../middlewares/jwtAuth");

	try {
		const decoded = verificarJwt(token);
		console.log("[VALIDATE TOKEN] ✅ Token válido para:", decoded.nome);
		res.json({
			authenticated: true,
			user: {
				id: decoded.id,
				name: decoded.global_name || decoded.nome,
				username: decoded.nome,
				avatar: decoded.foto,
			},
		});
	} catch (err) {
		console.log("[VALIDATE TOKEN] ❌ Token inválido:", err.message);
		res.status(401).json({ authenticated: false });
	}
});

router.get("/api/auth/validate-session", (req, res) => {

	if (req.session.user) {
		res.json({
			authenticated: true,
			user: {
				id: req.session.user.id,
				name: req.session.user.global_name || req.session.user.nome,
				username: req.session.user.nome,
				avatar: req.session.user.foto,
			},
		});
	} else {
		res.status(401).json({ authenticated: false });
	}
});

router.get("/api/auth/status", verificarTokenOpcional, (req, res) => {

	if (req.user || req.session.user) {
		const user = req.user || req.session.user;
		res.json({
			authenticated: true,
			user: {
				id: user.id,
				name: user.global_name || user.nome,
				username: user.nome,
				avatar: user.foto,
			},
		});
	} else {
		res.status(401).json({ authenticated: false });
	}
});

router.post("/api/auth/logout", (req, res) => {
	req.session.destroy(() => {
		res.json({ success: true });
	});
});

module.exports = router;
