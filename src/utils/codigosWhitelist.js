const crypto = require("node:crypto");
const Whitelist = require("../database/models/whitelist");

const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const TAMANHO = 8;
const VALIDADE_MS = 24 * 60 * 60 * 1000;
const MAX_ATIVOS = 200;

const gerarCodigo = () =>
	Array.from({ length: TAMANHO }, () => LETRAS[crypto.randomInt(LETRAS.length)]).join("");

const normalizarCodigo = (texto) => String(texto || "").toUpperCase().replace(/[^A-Z0-9]/g, "");

async function criarCodigo(guildID, criadoPor, agora = new Date()) {
	await Whitelist.updateOne({ guildID }, { $pull: { codigos: { expira: { $lte: agora } } } });
	const novo = { codigo: gerarCodigo(), criadoPor, expira: new Date(agora.getTime() + VALIDADE_MS) };
	await Whitelist.updateOne({ guildID }, { $push: { codigos: { $each: [novo], $slice: -MAX_ATIVOS } } });
	return novo;
}

async function usarCodigo(guildID, texto, agora = new Date()) {
	const codigo = normalizarCodigo(texto);
	if (codigo.length !== TAMANHO) return null;
	const antes = await Whitelist.findOneAndUpdate(
		{ guildID, codigos: { $elemMatch: { codigo, expira: { $gt: agora } } } },
		{ $pull: { codigos: { codigo } } }
	).lean();
	return antes?.codigos?.find((c) => c.codigo === codigo)?.criadoPor || null;
}

module.exports = { criarCodigo, usarCodigo, gerarCodigo, normalizarCodigo, TAMANHO };
