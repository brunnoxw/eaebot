const path = require("node:path");

const TIPO = /^(image|video)\//;
const EXTENSOES = { "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/webp": "webp", "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm" };
const MB = 1024 * 1024;

const limiteDe = (guild) => ({ 2: 50, 3: 100 })[guild?.premiumTier] * MB || 10 * MB;

function erroMidia(codigo, mensagem, extra) {
	return Object.assign(new Error(mensagem), { codigo, ...extra });
}

async function baixar(url, limite = 100 * MB) {
	let r;
	try {
		r = await fetch(url, { signal: AbortSignal.timeout(60_000) });
	} catch (e) {
		throw erroMidia("download", `não consegui baixar o arquivo (${e.message})`);
	}
	if (!r.ok) throw erroMidia("download", `não consegui baixar o arquivo (${r.status})`);
	const mime = String(r.headers.get("content-type") || "").split(";")[0];
	const grande = () => erroMidia("grande", `o arquivo passa de ${Math.round(limite / MB)} MB`, { limite: Math.round(limite / MB) });
	if (!TIPO.test(mime)) throw erroMidia("tipo", "o arquivo não é uma foto nem um vídeo");
	if (Number(r.headers.get("content-length")) > limite) {
		await r.body?.cancel().catch(() => {});
		throw grande();
	}
	const buffer = Buffer.from(await r.arrayBuffer());
	if (buffer.length > limite) throw grande();
	return { buffer, tipo: mime.startsWith("video/") ? "video" : "image", ext: EXTENSOES[mime] || path.extname(new URL(url).pathname).slice(1).replace(/[^a-z0-9]/gi, "") || "png" };
}

const nomeDaUrl = (url) => {
	try {
		return decodeURIComponent(path.posix.basename(new URL(url).pathname));
	} catch {
		return "";
	}
};

function midiaDaMensagem(message) {
	const achadas = [];
	const olhar = (c) => {
		c = c?.toJSON ? c.toJSON() : c;
		if (!c || typeof c !== "object") return;
		if (c.type === 12) for (const item of c.items || []) if (item.media?.url) achadas.push(item.media);
		(c.components || []).forEach(olhar);
	};
	(message?.components || []).forEach(olhar);
	const m = achadas.find((x) => x.attachment_id) || achadas[0];
	if (m) return { url: m.url, id: m.attachment_id || null, nome: nomeDaUrl(m.url) };
	const anexo = message?.attachments?.first?.();
	if (anexo) return { url: anexo.url, id: anexo.id, nome: anexo.name };
	const embed = message?.embeds?.[0];
	const url = embed?.image?.url || embed?.video?.url || embed?.thumbnail?.url;
	return url ? { url, id: null, nome: nomeDaUrl(url) } : null;
}

async function renovarLink(client, url) {
	if (!/^https:\/\/(cdn|media)\.discordapp\.(com|net)\/attachments\//.test(String(url))) return url;
	const r = await client.rest.post("/attachments/refresh-urls", { body: { attachment_urls: [url] } }).catch(() => null);
	return r?.refreshed_urls?.[0]?.refreshed || url;
}

async function editarComMidia({ client, mensagem, nome, reserva, montar, enviar }) {
	const midia = midiaDaMensagem(mensagem) || (reserva ? { url: reserva, id: null } : null);
	if (midia?.id) {
		try {
			const depois = await enviar({ ...montar(`attachment://${midia.nome}`), attachments: [{ id: midia.id, filename: midia.nome }] });
			if (!depois?.components?.length || midiaDaMensagem(depois)) return depois;
		} catch (e) {
			if (e.status !== 400 && e.code !== 50035) throw e;
			console.warn("[Mídia] O Discord não manteve o anexo, enviando de novo:", e.message);
		}
	}
	if (midia?.url) {
		try {
			const { buffer, ext } = await baixar(midia.url).catch(async () => baixar(await renovarLink(client, reserva || midia.url)));
			const arquivo = `${nome}.${ext}`;
			return await enviar({ ...montar(`attachment://${arquivo}`), files: [{ attachment: buffer, name: arquivo }], attachments: [] });
		} catch (e) {
			console.warn("[Mídia] Não consegui anexar a foto do post, mantendo o link:", e.message);
		}
	}
	return enviar(montar(midia?.url || ""));
}

module.exports = { baixar, limiteDe, midiaDaMensagem, renovarLink, editarComMidia };
