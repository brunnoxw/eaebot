const mongoose = require("mongoose");
const cache = require("./cache");
const V2 = require("./mensagensV2");

const { T, SEP, IMG, CONTAINER, LINK, ROW, THUMB, BTN, SELECT } = V2.montar;
const { CATEGORIAS, PERIODOS } = require("./historicoAuditoria");
const { TIPOS: TIPOS_HISTORICO } = require("./historicoPunicoes");

const schema = new mongoose.Schema(
	{
		guildID: { type: String, required: true, unique: true },
		textos: { type: mongoose.Schema.Types.Mixed, default: {} },
		botoes: { type: mongoose.Schema.Types.Mixed, default: {} },
	},
	{ timestamps: true, minimize: false }
);
const respostasbot = mongoose.models.respostasbot || mongoose.model("respostasbot", schema);

const P_USUARIO = V2.P_USUARIO;
const P_EXECUTOR = [
	["executor", "Quem usou o comando (menção)", "<@2>"],
	["executor_nome", "Nome de quem usou o comando", "Staff"],
];
const P = (...extras) => [...extras, ...V2.P_SERVIDOR];

const CATALOGO = {
	sem_permissao: {
		grupo: "Geral",
		nome: "Sem permissão",
		descricao: "Quando alguém tenta usar um comando ou botão sem permissão.",
		placeholders: P(["acao", "O que a pessoa tentou fazer", "usar este comando"]),
		padrao: [CONTAINER([T("> {emoji:lock} Você não tem permissão para {acao}.")])],
	},
	sistema_desligado: {
		grupo: "Geral",
		nome: "Sistema desligado",
		descricao: "Quando o sistema do comando está desativado na Dashboard.",
		placeholders: P(["sistema", "Nome do sistema", "Movimentação de chat"]),
		padrao: [CONTAINER([T("> {emoji:erro} O sistema **{sistema}** está desligado. Ative pela Dashboard.")])],
	},
	erro_generico: {
		grupo: "Geral",
		nome: "Erro inesperado",
		descricao: "Quando algo dá errado ao executar um comando.",
		placeholders: P(["erro", "Mensagem do erro", "Missing Permissions"]),
		padrao: [CONTAINER([T("> {emoji:erro} Algo deu errado: `{erro}`")])],
	},

	atualizacao_nova: {
		grupo: "Geral",
		nome: "DM: versão nova do bot",
		descricao: "Mandada aos donos do bot (DEVS) uma vez por dia enquanto houver versão nova.",
		placeholders: P(...P_USUARIO, ["versao", "Versão nova", "1.1.0"], ["versao_atual", "Versão instalada", "1.0.0"], ["titulo", "Título da versão", "Versão 1.1.0"], ["novidades", "O que mudou", "- Comandos novos\n- Correções"], ["url", "Página da versão", "https://github.com"]),
		padrao: [
			CONTAINER([
				T("## {emoji:star} Tem versão nova do bot\nVocê usa a **{versao_atual}** e já saiu a **{versao}**."),
				SEP(),
				T("**{titulo}**\n{novidades}"),
				SEP(),
				T("-# Este aviso chega uma vez por dia até você atualizar. Para desligar, use Configurações no painel."),
				ROW(LINK("Ver a versão e atualizar", "{url}")),
			]),
		],
	},

	ping: {
		grupo: "Utilidades",
		nome: "Ping",
		descricao: "Resposta do /ping.",
		placeholders: P(["latencia", "Latência da mensagem (ms)", "84"], ["api", "Latência da API (ms)", "42"]),
		padrao: [
			CONTAINER([T("## {emoji:relogio} Pong!"), SEP(), T("{emoji:certo} **Mensagem:** `{latencia}ms`\n{emoji:info} **API:** `{api}ms`")]),
		],
	},
	avatar: {
		grupo: "Utilidades",
		nome: "Avatar",
		descricao: "Resposta do /avatar e do !avatar.",
		placeholders: P(...P_USUARIO, ["avatar_url", "URL do avatar em alta", "https://cdn.discordapp.com/embed/avatars/0.png"]),
		padrao: [CONTAINER([T("## {emoji:gallery} Avatar de {usuario_nome}"), IMG("{avatar_url}"), ROW(LINK("Abrir no navegador", "{avatar_url}"))])],
	},
	chat_perfil: {
		grupo: "Social",
		nome: "Movimentação de chat (/chat)",
		descricao: "Mensagens enviadas por um membro e a próxima meta.",
		placeholders: P(
			...P_USUARIO,
			["mes_mensagens", "Mensagens no mês", "1.204"],
			["mes_posicao", "Posição no mês", "#3"],
			["total_mensagens", "Mensagens no total", "18.320"],
			["total_posicao", "Posição geral", "#7"],
			["proxima_meta", "Quanto falta para a próxima recompensa", "296 mensagens para @Ativo"]
		),
		padrao: [
			CONTAINER([
				THUMB("## {emoji:msg} Chat de {usuario_nome}\n**Este mês:** {mes_mensagens} mensagens · {mes_posicao}\n**No total:** {total_mensagens} mensagens · {total_posicao}", "{usuario_avatar}"),
				SEP(),
				T("-# {emoji:trofeu} Próxima meta: {proxima_meta}"),
			]),
		],
	},

	castigo_sucesso: {
		grupo: "Moderação",
		nome: "Castigo aplicado",
		descricao: "Resposta do /castigar quando dá certo.",
		placeholders: P(
			...P_USUARIO,
			...P_EXECUTOR,
			["motivo", "Motivo", "Flood"],
			["tempo", "Duração", "1h"],
			["termina", "Quando termina (relativo)", "<t:1700000000:R>"],
			["cargos_removidos", "Quantos cargos foram removidos", "3"]
		),
		padrao: [
			CONTAINER([
				T("> {emoji:certo} Castigo aplicado!"),
				SEP(),
				T("{emoji:users} **Membro:** {usuario}\n{emoji:motivo} **Motivo:** {motivo}\n{emoji:relogio} **Tempo:** {tempo}\n{emoji:lock} **Cargos removidos:** {cargos_removidos}\n{emoji:data} **Termina** {termina}"),
			]),
		],
	},
	castigo_removido: {
		grupo: "Moderação",
		nome: "Castigo removido",
		descricao: "Resposta do /removercastigo quando dá certo.",
		placeholders: P(...P_USUARIO, ...P_EXECUTOR, ["motivo", "Motivo original", "Flood"], ["cargos_restaurados", "Cargos devolvidos", "3"]),
		padrao: [
			CONTAINER([T("> {emoji:certo} Castigo removido!"), SEP(), T("{emoji:users} **Membro:** {usuario}\n{emoji:motivo} **Motivo original:** {motivo}\n{emoji:unlock} **Cargos restaurados:** {cargos_restaurados}")]),
		],
	},
	limpar_sucesso: {
		grupo: "Moderação",
		nome: "Limpeza concluída",
		descricao: "Resposta do /clear.",
		placeholders: P(...P_EXECUTOR, ["apagadas", "Quantidade apagada", "48"], ["filtro", "Filtro usado", "todas"], ["avisos", "Observações (fixadas, antigas…)", "2 fixadas ignoradas"], ["autores", "Quem mais teve mensagens apagadas", "<@1> · 20"]),
		padrao: [CONTAINER([T("> {emoji:certo} **{apagadas}** mensagens apagadas.\n-# Filtro: {filtro} {avisos}"), SEP(), T("{autores}")])],
	},
	nuke_sucesso: {
		grupo: "Moderação",
		nome: "Canal nukado",
		descricao: "Primeira mensagem no canal recriado pelo /nuke.",
		placeholders: P(...P_EXECUTOR, ["canal", "Canal recriado (menção)", "#geral"]),
		padrao: [CONTAINER([T("> {emoji:certo} Canal nukado por {executor}.")])],
	},

	kick_confirmar: {
		grupo: "Moderação",
		nome: "Kick: confirmação",
		descricao: "Pergunta que aparece antes de expulsar alguém pelo /kick.",
		acoes: { confirmar: "Expulsa o membro", cancelar: "Desiste do kick" },
		placeholders: P(...P_USUARIO, ...P_EXECUTOR, ["motivo", "Motivo", "Flood"]),
		padrao: [
			CONTAINER([
				THUMB("## Expulsar {usuario_nome}?\n{emoji:users} **Membro:** {usuario}\n{emoji:motivo} **Motivo:** {motivo}", "{usuario_avatar}"),
				SEP(),
				ROW(BTN(4, "Expulsar", null, "confirmar"), BTN(2, "Cancelar", null, "cancelar")),
			]),
		],
	},
	kick_sucesso: {
		grupo: "Moderação",
		nome: "Kick: membro expulso",
		descricao: "Resposta do /kick quando dá certo.",
		placeholders: P(...P_USUARIO, ...P_EXECUTOR, ["motivo", "Motivo", "Flood"], ["uso", "Quanto do limite a pessoa já usou", "2/5"]),
		padrao: [
			CONTAINER([
				THUMB("> {emoji:certo} **{usuario_nome}** foi expulso.\n\n{emoji:users} **Membro:** {usuario}\n{emoji:staff} **Por:** {executor}\n{emoji:motivo} **Motivo:** {motivo}", "{usuario_avatar}"),
				SEP(),
				T("-# Limite usado: {uso}"),
			]),
		],
	},
	kick_dm: {
		grupo: "Moderação",
		nome: "DM: você foi expulso",
		descricao: "Mandada na DM de quem levou kick. Dá para desligar em Bans & Blacklists → Kick.",
		placeholders: P(...P_USUARIO, ...P_EXECUTOR, ["motivo", "Motivo", "Flood"]),
		padrao: [CONTAINER([T("## Você foi expulso de {servidor}\n{emoji:motivo} **Motivo:** {motivo}")])],
	},
	canal_trancado: {
		grupo: "Moderação",
		nome: "Canal trancado",
		descricao: "Mensagem que o /lock manda no canal.",
		placeholders: P(...P_EXECUTOR, ["canal", "Canal (menção)", "#geral"], ["motivo", "Motivo", "Raid"]),
		padrao: [CONTAINER([T("> {emoji:lock} Canal trancado por {executor}.\n-# Motivo: {motivo}")])],
	},
	canal_destrancado: {
		grupo: "Moderação",
		nome: "Canal destrancado",
		descricao: "Mensagem que o /unlock manda no canal.",
		placeholders: P(...P_EXECUTOR, ["canal", "Canal (menção)", "#geral"], ["motivo", "Motivo", "Tudo certo"]),
		padrao: [CONTAINER([T("> {emoji:unlock} Canal destrancado por {executor}.")])],
	},
	historico: {
		grupo: "Moderação",
		nome: "Histórico de punições (/historico)",
		descricao: "Castigos, bans e kicks que a pessoa já levou. Só quem usou o comando vê.",
		acoes: { anterior: "Página anterior", pagina: "Número da página (não clicável)", proxima: "Próxima página" },
		selects: { tipo: "Tipo de punição" },
		opcoes: { tipo: TIPOS_HISTORICO },
		placeholders: P(
			...P_USUARIO,
			["total", "Quantas punições", "3"],
			["castigos", "Quantos castigos", "1"],
			["bans", "Quantos bans", "1"],
			["kicks", "Quantos kicks", "1"],
			["registros", "As punições da página (deixe sozinho no bloco para separar cada uma com uma linha)", "🔨 **Ban** · <t:1700000000:f>\n📝 Spam\n-# por <@2> · pelo bot"],
			["pagina", "Página atual", "1"],
			["paginas", "Total de páginas", "2"]
		),
		padrao: [
			CONTAINER([
				THUMB("## {emoji:protecao} Histórico de {usuario_nome}\n{usuario}\nCastigos: **{castigos}** · Bans: **{bans}** · Kicks: **{kicks}**", "{usuario_avatar}"),
				SEP(),
				T("{registros}"),
				SEP(),
				SELECT("tipo", "Filtrar por tipo"),
				ROW(BTN(2, "Anterior", null, "anterior"), BTN(2, "{pagina}/{paginas}", null, "pagina"), BTN(2, "Próxima", null, "proxima")),
			]),
		],
	},
	auditoria: {
		grupo: "Moderação",
		nome: "Registro de auditoria (/auditoria)",
		descricao: "Tudo o que um membro fez ou sofreu. Só quem usou o comando vê. O formato de cada registro fica em Auditoria → textos.",
		acoes: {
			todos: "Filtro: tudo",
			fez: "Filtro: o que a pessoa fez",
			sofreu: "Filtro: o que fizeram com a pessoa",
			anterior: "Página anterior",
			pagina: "Número da página (não clicável)",
			proxima: "Próxima página",
		},
		selects: { categoria: "Tipo de ação", periodo: "Período" },
		opcoes: { categoria: CATEGORIAS, periodo: PERIODOS },
		placeholders: P(
			...P_USUARIO,
			["total", "Quantos registros", "6"],
			["resumo", "Punições que a pessoa recebeu no período", "2 castigos · 1 ban · 0 expulsões"],
			["registros", "Os registros da página (deixe sozinho no bloco para separar cada um com uma linha)", "<t:1700000000:d> <t:1700000000:t> **Cargos do membro alterados** por: <@2>\n**Membro:** <@1>\n-# Cargos adicionados: <@&3>"],
			["pagina", "Página atual", "1"],
			["paginas", "Total de páginas", "2"]
		),
		padrao: [
			CONTAINER([
				THUMB("## {emoji:protecao} Registro de auditoria\nRegistros de {usuario} · **{total}** registros\n-# Punições recebidas: {resumo}", "{usuario_avatar}"),
				SEP(),
				T("{registros}"),
				SEP(),
				ROW(BTN(2, "Todos", null, "todos"), BTN(2, "Fez", null, "fez"), BTN(2, "Sofreu", null, "sofreu")),
				SELECT("categoria", "Filtrar por tipo de ação"),
				SELECT("periodo", "Filtrar por período"),
				ROW(BTN(2, "Anterior", null, "anterior"), BTN(2, "{pagina}/{paginas}", null, "pagina"), BTN(2, "Próxima", null, "proxima")),
			]),
		],
	},

	vip_concedido: {
		grupo: "VIP",
		nome: "DM: VIP concedido",
		descricao: "Mandada ao membro quando ganha VIP (pelo /setvip ou pela Dashboard).",
		placeholders: P(...P_USUARIO, ["tipo", "Nome do VIP", "VIP Gold"], ["icone", "Ícone do tipo", "💎"], ["dias", "Duração em dias", "30"], ["expira", "Data de vencimento", "<t:1700000000:f>"], ["mensagem", "Texto configurado em VIPs (boas-vindas)", "Parabéns! Você agora é VIP!"]),
		padrao: [CONTAINER([T("## {icone} {tipo}\n{mensagem}"), SEP(), T("-# {emoji:relogio} Expira em {expira}")])],
	},
	vip_renovado: {
		grupo: "VIP",
		nome: "DM: VIP renovado",
		descricao: "Mandada quando o VIP é renovado.",
		placeholders: P(...P_USUARIO, ["tipo", "Nome do VIP", "VIP Gold"], ["dias", "Dias somados", "30"], ["expira", "Novo vencimento", "<t:1700000000:f>"]),
		padrao: [CONTAINER([T("## {emoji:star} VIP renovado\nSeu **{tipo}** ganhou mais **{dias} dias**. Novo vencimento: {expira}")])],
	},
	vip_expirando: {
		grupo: "VIP",
		nome: "DM: VIP perto de vencer",
		descricao: "Aviso enviado alguns dias antes de vencer (dias configurados em VIPs).",
		placeholders: P(...P_USUARIO, ["tipo", "Nome do VIP", "VIP Gold"], ["expira", "Quando vence (relativo)", "<t:1700000000:R>"]),
		padrao: [CONTAINER([T("## {emoji:relogio} Seu VIP está acabando\nO **{tipo}** expira {expira}. Fale com a staff para renovar.")])],
	},
	vip_expirado: {
		grupo: "VIP",
		nome: "DM: VIP expirado",
		descricao: "Mandada quando o VIP vence.",
		placeholders: P(...P_USUARIO, ["tipo", "Nome do VIP", "VIP Gold"], ["mensagem", "Texto configurado em VIPs (expiração)", "Seu VIP expirou."]),
		padrao: [CONTAINER([T("### {emoji:alerta} {mensagem}"), T("-# {tipo}")])],
	},
};
for (const d of Object.values(CATALOGO)) {
	d.acoes ??= {};
	d.selects ??= {};
}

let cacheTextos = { valor: null, em: 0 };
async function personalizados() {
	if (cacheTextos.valor && Date.now() - cacheTextos.em < 30_000) return cacheTextos.valor;
	const doc = await respostasbot.findOne({ guildID: process.env.ID_SERVIDOR }).lean().catch(() => null);
	cacheTextos = { valor: doc?.textos || {}, em: Date.now() };
	return cacheTextos.valor;
}
const invalidar = () => {
	cacheTextos = { valor: null, em: 0 };
};

async function resposta(chave, vars = {}, opts = {}) {
	const def = CATALOGO[chave];
	if (!def) throw new Error(`Resposta desconhecida: ${chave}`);
	const tpl = V2.escolher((await personalizados())[chave], def.padrao, def);
	const todas = { ...V2.varsServidor(opts.guild, await cache.getEmbedColor()), ...vars };
	return V2.payload(tpl, todas, { acoes: opts.acoes || {}, selects: opts.selects || {}, blocos: opts.blocos || {} }, { arquivos: opts.arquivos || [], ephemeral: !!opts.efemera, mencoes: opts.mencoes ?? { parse: [] } });
}

module.exports = { CATALOGO, respostasbot, resposta, invalidar, personalizados };
