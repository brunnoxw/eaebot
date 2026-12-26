const crypto = require("crypto");
const jwt = require("jsonwebtoken");

const JWT_SECRET = (() => {
	const definido = process.env.JWT_SECRET || process.env.SESSION_SECRET;
	if (definido && definido.length >= 32) return definido;
	if (definido) {
		console.warn(
			"[JWT] ⚠️ JWT_SECRET tem menos de 32 caracteres. Use um segredo longo e aleatório."
		);
		return definido;
	}
	console.warn(
		"[JWT] ⚠️ JWT_SECRET não definido. Usando segredo aleatório: todos os logins expiram ao reiniciar."
	);
	return crypto.randomBytes(48).toString("hex");
})();

const ALGORITMO = "HS256";

function gerarToken(usuario) {
	const payload = {
		id: String(usuario.id),
		nome: usuario.nome || usuario.username,
		global_name: usuario.global_name,
		foto: usuario.foto,
	};

	return jwt.sign(payload, JWT_SECRET, {
		algorithm: ALGORITMO,
		expiresIn: "7d",
	});
}

function verificarJwt(token) {
	const decoded = jwt.verify(token, JWT_SECRET, { algorithms: [ALGORITMO] });
	if (!decoded || !/^\d{17,20}$/.test(String(decoded.id))) {
		throw new Error("payload inválido");
	}
	decoded.id = String(decoded.id);
	return decoded;
}

function autenticar(req) {
	const header = req.headers.authorization;
	if (header && header.startsWith("Bearer ")) {
		try {
			return { user: verificarJwt(header.slice(7).trim()), via: "bearer" };
		} catch {
			return { user: null };
		}
	}
	if (req.session?.token) {
		try {
			return { user: verificarJwt(req.session.token), via: "sessao" };
		} catch {
			return { user: null };
		}
	}
	return { user: null };
}

function urlLogin() {
	const frontendUrl =
		process.env.FRONTEND_SEPARADO === "true"
			? process.env.FRONTEND_URL || "http://localhost:3000"
			: "";
	return `${frontendUrl.replace(/\/$/, "")}/dashboard/login`;
}

function verificarToken(req, res, next) {
	const { user } = autenticar(req);
	if (!user) {
		if (req.path.startsWith("/api/") || req.headers.accept?.includes("application/json")) {
			return res.status(401).json({ error: "Não autenticado" });
		}
		return res.redirect(urlLogin());
	}
	req.user = user;
	if (req.session) req.session.user = user;
	next();
}

function verificarTokenOpcional(req, res, next) {
	const { user } = autenticar(req);
	if (user) {
		req.user = user;
		if (req.session) req.session.user = user;
	}
	next();
}

module.exports = {
	gerarToken,
	verificarJwt,
	autenticar,
	verificarToken,
	verificarTokenOpcional,
	JWT_SECRET,
};
