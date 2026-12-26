const { AsyncLocalStorage } = require("node:async_hooks");

const contexto = new AsyncLocalStorage();
const MAX_MOTIVO = 512;
const VOZ_MS = 30_000;
const MARCA = /(?:^| · )pel[oa] (bot|painel), por (\S{1,40}) \((\d{17,20})\)$/;
const vozRecente = new Map();

const comoAutor = (usuario, via, fn) => (usuario?.id ? contexto.run({ id: String(usuario.id), nome: String(usuario.username || "alguém").replace(/\s+/g, "_").slice(0, 40), via }, fn) : fn());

function comMarca(motivo, autor) {
	const marca = `pelo ${autor.via}, por ${autor.nome} (${autor.id})`;
	const base = String(motivo || "").trim();
	return base ? `${base.slice(0, MAX_MOTIVO - marca.length - 3)} · ${marca}` : marca;
}

function lerMarca(motivo) {
	const texto = String(motivo || "");
	const m = texto.match(MARCA);
	return m ? { motivo: texto.slice(0, m.index).trim(), via: m[1], autorID: m[3] } : { motivo: texto, via: "", autorID: "" };
}

function vaiParaAuditoria(metodo, rota) {
	if (!["POST", "PUT", "PATCH", "DELETE"].includes(metodo)) return false;
	if (/^\/guilds\/\d+(\/|$)/.test(rota)) return true;
	if (/^\/channels\/\d+\/messages\/bulk-delete$/.test(rota)) return true;
	if (/^\/channels\/\d+\/messages\/\d+$/.test(rota)) return metodo === "DELETE";
	return /^\/channels\/\d+(\/(permissions\/\d+|invites|webhooks|pins\/\d+|threads))?$/.test(rota) || /^\/(invites|webhooks)\/[\w-]+$/.test(rota);
}

function anotarVoz(opcoes, autor) {
	const alvo = opcoes.fullRoute.match(/^\/guilds\/\d+\/members\/(\d+)$/)?.[1];
	if (alvo && opcoes.method === "PATCH" && opcoes.body && "channel_id" in opcoes.body) {
		vozRecente.set(alvo, { ...autor, em: Date.now() });
		if (vozRecente.size > 200) vozRecente.delete(vozRecente.keys().next().value);
	}
}

function autorDaVoz(alvoID) {
	const v = vozRecente.get(alvoID);
	vozRecente.delete(alvoID);
	return v && Date.now() - v.em < VOZ_MS ? v : null;
}

function instalar(client) {
	const pedir = client.rest.request.bind(client.rest);
	client.rest.request = (opcoes) => {
		const autor = contexto.getStore();
		if (!autor || !vaiParaAuditoria(opcoes.method, opcoes.fullRoute)) return pedir(opcoes);
		anotarVoz(opcoes, autor);
		return pedir({ ...opcoes, reason: comMarca(opcoes.reason, autor) });
	};
	const emitir = client.emit.bind(client);
	client.emit = (evento, ...args) => (evento === "interactionCreate" ? comoAutor(args[0]?.user, "bot", () => emitir(evento, ...args)) : emitir(evento, ...args));
}

module.exports = { comoAutor, comMarca, lerMarca, vaiParaAuditoria, autorDaVoz, instalar };
