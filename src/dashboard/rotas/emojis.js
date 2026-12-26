const fs = require("node:fs");
const path = require("node:path");
const router = require("express").Router();
const multer = require("multer");
const client = require("../../index");
const cache = require("../../utils/cache");
const { forceAuth } = require("../rbac");

const PASTA = path.join(__dirname, "..", "..", "assets", "emojis");
const NOME_RE = /^[a-zA-Z0-9_]{2,32}$/;
const MAX_BYTES = 256 * 1024;
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_BYTES, files: 1, fields: 4, fieldSize: 1024 } });

function tipoImagem(buf) {
	if (buf.length < 12) return null;
	if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return ".png";
	if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return ".jpg";
	const cab = buf.subarray(0, 6).toString("ascii");
	if (cab === "GIF87a" || cab === "GIF89a") return ".gif";
	if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return ".webp";
	return null;
}

function apagarArquivos(nome) {
	for (const ext of [".png", ".jpg", ".jpeg", ".gif", ".webp", ".avif"]) fs.rmSync(path.join(PASTA, `${nome}${ext}`), { force: true });
}

const botPronto = (res) => {
	if (client.isReady()) return true;
	res.status(503).json({ sucesso: false, erro: "O bot ainda não está pronto." });
	return false;
};

function contexto() {
	const guild = client.guilds.cache.get(process.env.ID_SERVIDOR);
	return {
		servidor: guild
			? {
					nome: guild.name,
					icone: guild.iconURL({ size: 256, extension: "png" }) || "",
					membros: guild.memberCount.toLocaleString("pt-BR"),
				}
			: null,
		bot: client.user ? { nome: client.user.username, avatar: client.user.displayAvatarURL({ size: 128, extension: "png" }) } : null,
	};
}

const listar = () => ({
	sucesso: true,
	emojis: cache.listEmojis(),
	emojisPadrao: cache.EMOJIS_PADRAO,
	stats: cache.getCacheStats().emojis,
	...contexto(),
});

router.get("/api/emojis", forceAuth, (req, res) => res.json(listar()));

router.post("/api/emojis/recarregar", forceAuth, async (req, res) => {
	if (!botPronto(res)) return;
	await cache.updateEmojiCache();
	res.json(listar());
});

router.post(
	"/api/emojis",
	forceAuth,
	(req, res, next) =>
		upload.single("file")(req, res, (erro) => {
			if (!erro) return next();
			res.status(400).json({
				sucesso: false,
				erro: erro.code === "LIMIT_FILE_SIZE" ? "O arquivo passa de 256 KB." : "Upload inválido.",
			});
		}),
	async (req, res) => {
		if (!botPronto(res)) return;
		const nome = String(req.body?.name ?? "").trim();
		if (!NOME_RE.test(nome)) return res.status(400).json({ sucesso: false, erro: "Use letras, números e _ (2 a 32)." });
		if (!req.file?.buffer) return res.status(400).json({ sucesso: false, erro: "Envie uma imagem." });
		const ext = tipoImagem(req.file.buffer);
		if (!ext) return res.status(400).json({ sucesso: false, erro: "Use PNG, JPG, GIF ou WEBP." });
		const antigo = client.application.emojis.cache.find((e) => e.name === nome);
		if (antigo && req.body?.substituir !== "1") {
			return res.status(409).json({ sucesso: false, erro: `Já existe um emoji chamado "${nome}".` });
		}
		let renomeado = false;
		try {
			if (antigo) {
				await antigo.edit({ name: `${nome.slice(0, 24)}_antigo` });
				renomeado = true;
			}
			const criado = await client.application.emojis.create({ name: nome, attachment: req.file.buffer });
			if (antigo) {
				renomeado = false;
				await antigo.delete().catch((e) => console.warn("[EMOJIS] Não apaguei o emoji antigo:", e.message));
				apagarArquivos(nome);
			}
			try {
				fs.mkdirSync(PASTA, { recursive: true });
				fs.writeFileSync(path.join(PASTA, `${nome}${ext}`), req.file.buffer);
			} catch (e) {
				console.warn("[EMOJIS] Não salvei o arquivo local:", e.message);
			}
			cache.buildEmojiCache();
			res.status(201).json({ sucesso: true, emoji: cache.emojiParaApi(criado) });
		} catch (e) {
			if (renomeado) await antigo.edit({ name: nome }).catch(() => {});
			if (e.code === 30008 || e.code === 30018) return res.status(400).json({ sucesso: false, erro: "Limite de emojis da aplicação atingido." });
			if (e.status === 429) return res.status(429).json({ sucesso: false, erro: "Rate limit do Discord. Aguarde um pouco." });
			if (e.code === 50035) return res.status(400).json({ sucesso: false, erro: "O Discord rejeitou a imagem." });
			console.error("[EMOJIS] Erro ao criar:", e);
			res.status(500).json({ sucesso: false, erro: "Erro ao criar o emoji." });
		}
	}
);

router.delete("/api/emojis/:id", forceAuth, async (req, res) => {
	if (!botPronto(res)) return;
	if (!/^\d{17,20}$/.test(req.params.id)) return res.status(400).json({ sucesso: false, erro: "ID inválido." });
	const emoji = client.application.emojis.cache.get(req.params.id);
	if (!emoji) return res.status(404).json({ sucesso: false, erro: "Emoji não encontrado." });
	try {
		await emoji.delete();
		apagarArquivos(emoji.name);
		cache.buildEmojiCache();
		res.json({ sucesso: true });
	} catch (e) {
		console.error("[EMOJIS] Erro ao apagar:", e);
		res.status(500).json({ sucesso: false, erro: "Erro ao apagar o emoji." });
	}
});

module.exports = router;
