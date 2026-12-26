const { MessagePayload } = require("discord.js");
const cache = require("./cache");
const V2 = require("./mensagensV2");
const botoes = require("./botoes");

const registro = new Map();
let personalizados = {};
let botoesSalvos = {};
let corPadrao = "#FFFFFF";
let ordem = 0;

const DEF_TEXTO = { acoes: {}, selects: {} };

function registrar(grupo, mapa) {
	for (const [chave, padrao] of Object.entries(mapa || {})) {
		if (!registro.has(chave))
			registro.set(chave, { grupo, padrao: String(padrao), ordem: ordem++ });
	}
	return textoBot;
}

const RE = /\{emoji:([\w-]{1,40})\}|\{([a-zA-Z0-9_]{1,40})\}/g;

function preencher(texto, vars = {}) {
	return String(texto ?? "").replace(RE, (m, emoji, chave) => {
		if (emoji) return cache.getEmoji(emoji);
		const v = vars[chave];
		return v === undefined || v === null ? m : String(v);
	});
}

const MARCA = "⁣";
const RE_MARCA = /⁣eae:([a-z0-9]+)⁣/g;
const pendentes = new Map();
let seq = 0;

function textoDoLayout(componentes) {
	const partes = [];
	const andar = (c) => {
		if (!c) return;
		if (c.type === 10 && c.content?.trim() && c.content !== "​")
			partes.push(c.content);
		for (const x of c.components || []) andar(x);
	};
	for (const c of componentes) andar(c);
	return partes.join("\n");
}

function layoutRenderizado(chave, vars) {
	const tpl = personalizados[chave];
	if (!Array.isArray(tpl)) return null;
	try {
		const limpo = V2.sanitizar(tpl, DEF_TEXTO);
		return V2.renderizar(limpo, {
			cor: corPadrao,
			...V2.varsServidor(null, corPadrao),
			...vars,
		}).components;
	} catch {
		return null;
	}
}

function textoBot(chave, vars = {}) {
	const custom = personalizados[chave];
	if (Array.isArray(custom)) {
		const comps = layoutRenderizado(chave, vars);
		if (comps) {
			const id = (++seq).toString(36);
			pendentes.set(id, { chave, vars, em: Date.now() });
			return `${MARCA}eae:${id}${MARCA}${textoDoLayout(comps) || preencher(registro.get(chave)?.padrao ?? chave, vars)}`;
		}
	}
	const base =
		typeof custom === "string" && custom.trim()
			? custom
			: (registro.get(chave)?.padrao ?? chave);
	return preencher(base, vars);
}
setInterval(() => {
	const limite = Date.now() - 120_000;
	for (const [id, p] of pendentes) if (p.em < limite) pendentes.delete(id);
}, 60_000).unref?.();

function soTexto(c) {
	if (c.type === 10) return true;
	if (c.type !== 17) return false;
	return (c.components || []).every((x) => x.type === 10 || x.type === 14);
}
const limparMarcas = (s) =>
	typeof s === "string" ? s.replace(RE_MARCA, "") : s;

function aplicarLayouts(body) {
	if (!body) return;
	if (Array.isArray(body.components) && body.components.length) {
		const novos = [];
		for (const c of body.components) {
			const texto = JSON.stringify(c);
			const ids = [...texto.matchAll(RE_MARCA)].map((m) => m[1]);
			if (ids.length === 1 && soTexto(c)) {
				const p = pendentes.get(ids[0]);
				const comps = p ? layoutRenderizado(p.chave, p.vars) : null;
				if (comps?.length) {
					novos.push(...comps);
					continue;
				}
			}
			novos.push(ids.length ? JSON.parse(texto.replace(RE_MARCA, "")) : c);
		}
		body.components = novos;
		botoes.aplicarEm(novos, botoesSalvos);
	}
	if (body.content) body.content = limparMarcas(body.content);
	for (const e of body.embeds || []) {
		if (!e || typeof e !== "object") continue;
		e.title = limparMarcas(e.title);
		e.description = limparMarcas(e.description);
		for (const f of e.fields || []) {
			f.name = limparMarcas(f.name);
			f.value = limparMarcas(f.value);
		}
	}
}

if (!MessagePayload.prototype.__eaeTextos) {
	const original = MessagePayload.prototype.resolveBody;
	MessagePayload.prototype.resolveBody = function (...args) {
		const r = original.apply(this, args);
		try {
			aplicarLayouts(this.body);
		} catch (e) {
			console.error("[TEXTOS] Erro ao aplicar layout:", e.message);
		}
		return r;
	};
	MessagePayload.prototype.__eaeTextos = true;
}

function placeholdersDe(texto) {
	const nomes = new Set();
	for (const m of String(texto).matchAll(RE)) if (m[2]) nomes.add(m[2]);
	return [...nomes];
}

function tipoDe(padrao) {
	const t = String(padrao).trim();
	const linhas = t.split("\n").filter((x) => x.trim());
	const feedback = /\{emoji:(erro|certo|alerta|warn|lock|info)\}|❌|✅|⚠️/.test(
		t
	);
	if (/^#{1,3}\s/.test(t) && linhas.length === 1) return "titulo";
	if (
		/^\n/.test(String(padrao)) ||
		(/^-#/.test(t) && linhas.length === 1 && !feedback)
	)
		return "parte";
	if (/\{emoji:(erro|lock|block)\}|❌|🔒/.test(t)) return "erro";
	if (/\{emoji:(alerta|warn)\}|⚠️/.test(t)) return "aviso";
	if (/\{emoji:certo\}|✅/.test(t)) return "sucesso";
	if (/^(> )?\{emoji:info\}/.test(t)) return "info";
	if (linhas.length === 1 && !/^(#|-#)/.test(t) && /[.!?]$/.test(t))
		return "info";
	return "parte";
}

function listar() {
	return [...registro.entries()]
		.sort((a, b) => a[1].ordem - b[1].ordem)
		.map(([chave, r]) => ({
			chave,
			grupo: r.grupo,
			padrao: r.padrao,
			tipo: tipoDe(r.padrao),
			placeholders: placeholdersDe(r.padrao),
		}));
}

const validarLayout = (tpl) => V2.sanitizar(tpl, DEF_TEXTO);

async function recarregar() {
	try {
		const { respostasbot } = require("./respostas");
		const doc = await respostasbot
			.findOne({ guildID: process.env.ID_SERVIDOR })
			.lean();
		personalizados = doc?.textos || {};
		botoesSalvos = doc?.botoes || {};
		corPadrao = (await cache.getEmbedColor()) || corPadrao;
	} catch {
	}
}
setInterval(recarregar, 30_000).unref?.();
setTimeout(recarregar, 3_000).unref?.();

module.exports = {
	registrar,
	textoBot,
	preencher,
	listar,
	recarregar,
	validarLayout,
	existe: (chave) => registro.has(chave),
	_aplicarLayouts: aplicarLayouts,
	_definir: (p, b = {}) => {
		personalizados = p;
		botoesSalvos = b;
	},
};
