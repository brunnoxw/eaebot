const V2 = require("./mensagensV2");
const cache = require("./cache");
const { T, SEP, ROW, BTN, CONTAINER, THUMB } = V2.montar;

const P_STAFF = [
	["staff", "Menção de quem aprovou ou negou", "<@2>"],
	["staff_nome", "Nome de quem aprovou ou negou", "Ciclano"],
];

const DEFS = {
	ficha: {
		nome: "Ficha de aprovação",
		descricao: "Vai para o canal de aprovação quando alguém pede a verificação. Os botões Aprovar e Negar são obrigatórios.",
		acoes: { aprovar: "Aprovar o pedido", negar: "Negar o pedido" },
		obrigatorias: ["aprovar", "negar"],
		placeholders: [
			...V2.P_SERVIDOR,
			...V2.P_USUARIO,
			["conhece", "Quem a pessoa disse que conhece", "ciclano (<@2>) | 123456789012345679"],
			["aprovador", "Quem foi marcado para aprovar (ou Staff)", "<@2>"],
			["pedido_em", "Quando o pedido foi feito", "<t:1700000000:F>"],
		],
		padrao: [
			CONTAINER([
				T("## {emoji:info} Nova Solicitação de Verificação"),
				SEP(),
				THUMB(
					"**{emoji:users} Usuário:** {usuario} (`{usuario_tag}`)\n**{emoji:config} ID:** `{usuario_id}`\n**{emoji:data} Data:** {pedido_em}\n**{emoji:pin} Quem aprova:** {aprovador}\n\n**{emoji:users_ok} Quem conhece no servidor:**\n> {conhece}",
					"{usuario_avatar}"
				),
				SEP(2),
				ROW(BTN(3, "Aprovar", undefined, "aprovar"), BTN(4, "Negar", undefined, "negar")),
			]),
		],
	},
	dm_aprovado: {
		nome: "DM de aprovado",
		descricao: "Vai no privado do membro quando o pedido é aprovado.",
		placeholders: [...V2.P_SERVIDOR, ...V2.P_USUARIO, ...P_STAFF],
		padrao: [
			CONTAINER(
				[T("## {emoji:certo} Verificação Aprovada!\n\n> Sua solicitação de verificação foi **aprovada** por {staff}!\n> Bem-vindo(a) ao servidor **{servidor}**! {emoji:heart}")],
				"#FFFFFF"
			),
		],
	},
	dm_negado: {
		nome: "DM de negado",
		descricao: "Vai no privado do membro quando o pedido é negado.",
		placeholders: [...V2.P_SERVIDOR, ...V2.P_USUARIO, ...P_STAFF, ["horas", "Horas até poder pedir de novo", "12"]],
		padrao: [
			CONTAINER(
				[T("## {emoji:erro} Verificação Negada\n\n> Sua solicitação de verificação foi **negada** por {staff}.\n> Você poderá tentar novamente em **{horas} horas**. {emoji:relogio}")],
				"#FF7A7A"
			),
		],
	},
};

function acoesUsadas(componentes) {
	return (componentes || []).flatMap((c) => [
		...(c.type === 2 && c.custom_id && !c.disabled ? [c.custom_id] : []),
		...acoesUsadas(c.accessory ? [c.accessory] : []),
		...acoesUsadas(c.components),
	]);
}

function validar(chave, valor) {
	if (valor == null) return null;
	const def = DEFS[chave];
	const limpo = V2.sanitizar(valor, def);
	const usadas = acoesUsadas(limpo);
	for (const acao of def.obrigatorias || []) {
		if (!usadas.includes(acao)) throw new Error(`${def.nome}: falta o botão "${def.acoes[acao]}".`);
	}
	return limpo;
}

async function montarMensagem(cfg, chave, guild, vars, acoes = {}) {
	const def = DEFS[chave];
	const tpl = V2.escolher(cfg.mensagens?.[chave], def.padrao, def);
	return V2.payload(tpl, { ...V2.varsServidor(guild, await cache.getEmbedColor()), ...vars }, { acoes });
}

module.exports = { DEFS, validar, montarMensagem };
