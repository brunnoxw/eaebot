const { AuditLogEvent: E } = require("discord.js");
const auditoriaregistro = require("../database/models/auditoriaregistro");
const { bans } = require("../database/models/banconfig");
const { castigo } = require("../database/models/castigoconfig");
const { kicks } = require("../database/models/kickconfig");

const POR_PAGINA = 5;
const MAXIMO = 500;
const MESMA_ACAO_MS = 30_000;
const CASTIGO = "communication_disabled_until";
const TIPOS = [
	{ value: "todos", label: "Tudo" },
	{ value: "castigo", label: "Castigos" },
	{ value: "ban", label: "Bans" },
	{ value: "kick", label: "Kicks" },
];

const hora = (d, f) => `<t:${Math.floor(new Date(d).getTime() / 1000)}:${f}>`;
const pessoa = (id) => (/^\d{17,20}$/.test(id || "") ? `<@${id}>` : "alguém");

function situacaoDoBan(b) {
	if (b.desfeito) return "desfeito pelo limite de bans";
	if (!b.data_unban) return "";
	return `desbanido ${hora(b.data_unban, "R")}${b.desbanido_por ? ` por ${pessoa(b.desbanido_por)}` : ""}`;
}

function situacaoDoCastigo(c, agora) {
	if (c.removido_por) return `tirado antes por ${pessoa(c.removido_por)}`;
	if (!c.finalizado && new Date(c.data_fim).getTime() > agora) return `termina ${hora(c.data_fim, "R")}`;
	return "já terminou";
}

function doRegistro(r) {
	const mudanca = r.mudancas?.find((m) => m.k === CASTIGO);
	const automatico = r.via === "automatico" || r.acao === E.AutoModerationUserCommunicationDisabled;
	return {
		tipo: r.acao === E.MemberKick ? "kick" : r.acao === E.MemberBanAdd ? "ban" : "castigo",
		em: new Date(r.em).getTime(),
		executorID: r.acao === E.AutoModerationUserCommunicationDisabled ? "" : r.executorID,
		motivo: r.motivo,
		como: automatico ? "automático" : r.via === "bot" || r.via === "painel" ? `pelo ${r.via}` : "direto no Discord",
		situacao: mudanca?.d ? `até ${hora(mudanca.d, "f")}` : "",
	};
}

function juntar(listaBans, listaCastigos, listaKicks, registros, agora = Date.now()) {
	const itens = [
		...listaBans.map((b) => ({ tipo: "ban", em: new Date(b.data).getTime(), executorID: b.executorID, motivo: b.motivo, como: b.origem === "discord" ? "direto no Discord" : "pelo bot", situacao: situacaoDoBan(b) })),
		...listaCastigos.map((c) => ({ tipo: "castigo", em: new Date(c.data).getTime(), executorID: c.executorID, motivo: c.motivo, como: "pelo bot", situacao: situacaoDoCastigo(c, agora) })),
		...listaKicks.map((k) => ({ tipo: "kick", em: new Date(k.data).getTime(), executorID: k.executorID, motivo: k.motivo, como: "pelo bot", situacao: "" })),
	];
	const conhecidos = [...itens];
	for (const r of registros.map(doRegistro)) {
		if (!conhecidos.some((i) => i.tipo === r.tipo && Math.abs(i.em - r.em) < MESMA_ACAO_MS)) itens.push(r);
	}
	return itens.sort((a, b) => b.em - a.em);
}

async function buscar(guildID, membroID) {
	const filtro = { guildID, membroID };
	const lista = await Promise.all([
		bans.find(filtro).sort({ data: -1 }).limit(MAXIMO).lean(),
		castigo.find(filtro).sort({ data: -1 }).limit(MAXIMO).lean(),
		kicks.find(filtro).sort({ data: -1 }).limit(MAXIMO).lean(),
		auditoriaregistro
			.find({
				guildID,
				alvoID: membroID,
				$or: [
					{ acao: { $in: [E.MemberBanAdd, E.MemberKick, E.AutoModerationUserCommunicationDisabled] } },
					{ acao: E.MemberUpdate, mudancas: { $elemMatch: { k: CASTIGO, d: { $ne: null } } }, motivo: { $not: /^Castigo reaplicado/ } },
				],
			})
			.sort({ em: -1 })
			.limit(MAXIMO)
			.lean(),
	]);
	return juntar(...lista);
}

function paginar(itens, tipo, pagina) {
	const filtrados = tipo === "todos" ? itens : itens.filter((i) => i.tipo === tipo);
	const paginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
	const p = Math.min(Math.max(0, pagina), paginas - 1);
	return { total: filtrados.length, paginas, pagina: p, itens: filtrados.slice(p * POR_PAGINA, (p + 1) * POR_PAGINA) };
}

const contar = (itens, tipo) => itens.filter((i) => i.tipo === tipo).length;

module.exports = { TIPOS, buscar, juntar, paginar, contar, hora, pessoa };
