const { PermissionsBitField, ApplicationCommandType } = require("discord.js");
const ComandoRbac = require("../../database/models/comandorbac");

const MODOS = ["padrao", "restrito", "desativado"];
const CATEGORIAS_COMANDOS = {
	msg: "COMANDOS · PREFIXO",
	slash: "COMANDOS · SLASH",
	ctx: "COMANDOS · CONTEXTO",
};
const PREFIXO = "cmd.";

const CACHE_TTL_MS = 15 * 1000;
let cacheModos = { mapa: null, expira: 0 };

function normalizarNome(nome) {
	return String(nome)
		.normalize("NFD")
		.replace(/[̀-ͯ]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "_")
		.replace(/^_+|_+$/g, "");
}

function tipoDoComando(cmd, origem) {
	if (origem === "msg") return "msg";
	const t = cmd.type;
	if (t === ApplicationCommandType.User || t === ApplicationCommandType.Message) {
		return "ctx";
	}
	return "slash";
}

function chaveComando(cmd, origem) {
	return `${PREFIXO}${tipoDoComando(cmd, origem)}.${normalizarNome(cmd.name)}`;
}

function permissoesNativas(cmd) {
	try {
		const lista = [].concat(cmd.userPermissions || []);
		if (lista.length === 0) return [];
		return new PermissionsBitField(lista).toArray();
	} catch {
		return [];
	}
}

function listarComandos(client) {
	if (!client) return [];
	const itens = [];
	const vistos = new Set();
	const adicionar = (cmd, origem) => {
		if (!cmd?.name) return;
		const key = chaveComando(cmd, origem);
		if (vistos.has(key)) return;
		vistos.add(key);
		const tipo = tipoDoComando(cmd, origem);
		const prefixo = process.env.PREFIX || "!";
		itens.push({
			key,
			categoria: CATEGORIAS_COMANDOS[tipo],
			label: tipo === "slash" ? `/${cmd.name}` : tipo === "msg" ? `${prefixo}${cmd.name}` : cmd.name,
			desc: cmd.description || (tipo === "ctx" ? "Comando de menu de contexto." : "Sem descrição."),
			perigosa: false,
			paginas: [],
			comando: {
				tipo,
				nome: cmd.name,
				grupo: cmd.__categoria || "geral",
				aliases: Array.isArray(cmd.aliases) ? cmd.aliases : [],
				nativas: permissoesNativas(cmd),
			},
		});
	};
	for (const cmd of client.commands?.values?.() || []) adicionar(cmd, "app");
	for (const cmd of client.mcommands?.values?.() || []) adicionar(cmd, "msg");
	const ordemTipo = { msg: 0, slash: 1, ctx: 2 };
	return itens.sort(
		(a, b) =>
			ordemTipo[a.comando.tipo] - ordemTipo[b.comando.tipo] ||
			a.comando.grupo.localeCompare(b.comando.grupo) ||
			a.comando.nome.localeCompare(b.comando.nome)
	);
}

async function obterModos() {
	const agora = Date.now();
	if (cacheModos.mapa && cacheModos.expira > agora) return cacheModos.mapa;
	let docs;
	try {
		docs = await ComandoRbac.find({ guildID: process.env.ID_SERVIDOR })
			.select("chave modo")
			.lean();
	} catch (e) {
		if (cacheModos.mapa) return cacheModos.mapa;
		throw e;
	}
	const mapa = new Map(docs.map((d) => [d.chave, d.modo]));
	cacheModos = { mapa, expira: agora + CACHE_TTL_MS };
	return mapa;
}

function invalidarModos() {
	cacheModos = { mapa: cacheModos.mapa, expira: 0 };
}

async function definirModo(chave, modo, por) {
	const filtro = { guildID: process.env.ID_SERVIDOR, chave };
	if (modo === "padrao") {
		await ComandoRbac.deleteOne(filtro);
	} else {
		await ComandoRbac.findOneAndUpdate(
			filtro,
			{ $set: { modo, atualizadoPor: por } },
			{ upsert: true, runValidators: true }
		);
	}
	invalidarModos();
}

module.exports = {
	MODOS,
	CATEGORIAS_COMANDOS,
	PREFIXO,
	chaveComando,
	listarComandos,
	obterModos,
	invalidarModos,
	definirModo,
};
