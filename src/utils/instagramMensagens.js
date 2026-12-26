const V2 = require("./mensagensV2");
const cache = require("./cache");

const { T, SEP, IMG, CONTAINER, BTN, ROW, LINK, THUMB } = V2.montar;

const P_AUTOR = [
	["autor", "Quem postou (menção)", "<@1>"],
	["autor_nome", "Nome de quem postou", "Fulano"],
	["autor_tag", "Nome de usuário de quem postou", "fulano"],
	["autor_avatar", "URL do avatar de quem postou", "https://cdn.discordapp.com/embed/avatars/0.png"],
];
const P_POST = [
	["imagem", "A foto ou o vídeo do post (use numa galeria)", "attachment://imagem.png"],
	...P_AUTOR,
	["legenda", "Legenda do post (vazio se não tiver)", "Dia de praia ☀️"],
	["quando", "Quando foi postado (relativo)", "<t:1700000000:R>"],
];
const P_PAGINA = [
	["pagina", "Página atual", "1"],
	["paginas", "Total de páginas", "3"],
];
const NAVEGAR = { anterior: "Página anterior", pagina: "Número da página (não clicável)", proxima: "Próxima página", voltar: "Voltar para as opções" };
const LINHA_NAVEGAR = ROW(BTN(2, "Anterior", null, "anterior"), BTN(2, "{pagina}/{paginas}", null, "pagina"), BTN(2, "Próxima", null, "proxima"), BTN(2, "Voltar", null, "voltar"));

const PERFIL = [
	["pessoa", "Dono do perfil no servidor", "Fulano"],
	["perfil", "Usuário na rede", "fulano"],
	["perfil_nome", "Nome no perfil", "Fulano da Silva"],
	["verificado", "Selo de verificado (vazio se não tiver)", "{emoji:verificado}"],
	["bio", "Biografia", "> só vibes"],
	["foto", "Foto do perfil", "https://cdn.discordapp.com/embed/avatars/1.png"],
	["seguidores", "Seguidores", "12.345"],
	["seguindo", "Seguindo", "321"],
	["posts", "Posts ou vídeos", "87"],
	["link", "Link do perfil", "https://www.instagram.com/instagram"],
];

const DEFS = {
	post: {
		nome: "Post publicado",
		descricao: "O post no canal do Instagram. A foto fica guardada nesta mensagem.",
		imagem: true,
		exigeImagem: true,
		acoes: { curtir: "Curtir", comentar: "Comentar", opcoes: "Ver curtidas e comentários", sociais: "Redes sociais (só aparece se a pessoa cadastrou)" },
		selects: {},
		placeholders: [...P_POST, ["curtidas", "Quantidade de curtidas", "12"], ["comentarios", "Quantidade de comentários", "3"], ...V2.P_SERVIDOR],
		padrao: [
			CONTAINER([
				THUMB("### {autor}\n-# @{autor_tag} · {quando}", "{autor_avatar}"),
				IMG(),
				T("{legenda}"),
				ROW(BTN(2, "{curtidas}", "{emoji:heart}", "curtir"), BTN(2, "{comentarios}", "{emoji:comment}", "comentar"), BTN(2, "Ver mais", null, "opcoes"), BTN(2, "Redes sociais", null, "sociais")),
			]),
		],
	},
	aprovacao: {
		nome: "Pedido de aprovação",
		descricao: "Vai para o canal de aprovação quando alguém posta.",
		imagem: true,
		exigeImagem: true,
		acoes: { aprovar: "Aprovar e publicar", recusar: "Recusar" },
		selects: {},
		placeholders: [...P_POST, ...V2.P_SERVIDOR],
		padrao: [CONTAINER([T("## Post para aprovar\n**Autor:** {autor}"), IMG(), T("{legenda}"), SEP(), ROW(BTN(3, "Aprovar", null, "aprovar"), BTN(4, "Recusar", null, "recusar"))])],
	},
	aprovado: {
		nome: "Depois de aprovar",
		descricao: "Fica no lugar do pedido quando alguém aprova.",
		imagem: true,
		acoes: {},
		selects: {},
		placeholders: [...P_POST, ["avaliador", "Quem aprovou (menção)", "<@2>"], ["avaliado_em", "Quando foi aprovado (relativo)", "<t:1700000000:R>"], ["link", "Link do post publicado", "https://discord.com/channels/1/2/3"], ...V2.P_SERVIDOR],
		padrao: [CONTAINER([T("## {emoji:certo} Post aprovado\n**Autor:** {autor}"), IMG(), T("{legenda}"), T("-# Aprovado por {avaliador} {avaliado_em}"), ROW(LINK("Ver post", "{link}"))], "#FFFFFF")],
	},
	recusado: {
		nome: "Depois de recusar",
		descricao: "Fica no lugar do pedido quando alguém recusa.",
		imagem: true,
		acoes: {},
		selects: {},
		placeholders: [...P_POST, ["avaliador", "Quem recusou (menção)", "<@2>"], ["avaliado_em", "Quando foi recusado (relativo)", "<t:1700000000:R>"], ["motivo", "Motivo da recusa ('Não informado' se vazio)", "Foto fora das regras"], ...V2.P_SERVIDOR],
		padrao: [CONTAINER([T("## {emoji:block} Post recusado\n**Autor:** {autor}"), IMG(), T("{legenda}"), T("-# Recusado por {avaliador} {avaliado_em}")], "#FF7A7A")],
	},
	dm_recusado: {
		nome: "DM: post recusado",
		descricao: "Vai para a DM de quem postou quando o post é recusado (se o aviso estiver ligado).",
		acoes: {},
		selects: {},
		placeholders: [...P_POST.filter(([nome]) => nome !== "imagem"), ["motivo", "Motivo da recusa ('Não informado' se vazio)", "Foto fora das regras"], ...V2.P_SERVIDOR],
		padrao: [CONTAINER([T("### {emoji:block} Seu post foi recusado\nEle não vai aparecer no Instagram de **{servidor}**.\n**Motivo:** {motivo}")], "#FF7A7A")],
	},
	opcoes: {
		nome: "Opções do post",
		descricao: "Aparece só para quem clica em Ver mais.",
		acoes: { ver_curtidas: "Ver curtidas", ver_comentarios: "Ver comentários" },
		selects: {},
		placeholders: [...P_AUTOR, ["curtidas", "Quantidade de curtidas", "12"], ["comentarios", "Quantidade de comentários", "3"], ...V2.P_SERVIDOR],
		padrao: [CONTAINER([THUMB("### Post de {autor}\n{emoji:heart} **{curtidas}** curtidas\n{emoji:comment} **{comentarios}** comentários", "{autor_avatar}"), ROW(BTN(2, "Ver curtidas", null, "ver_curtidas"), BTN(2, "Ver comentários", null, "ver_comentarios"))])],
	},
	curtidas: {
		nome: "Quem curtiu",
		descricao: "Lista de curtidas, com páginas.",
		acoes: NAVEGAR,
		selects: {},
		placeholders: [...P_AUTOR, ["total", "Quantidade de curtidas", "2"], ["lista", "Quem curtiu, nesta página", "<@1>\n<@2>"], ...P_PAGINA, ...V2.P_SERVIDOR],
		padrao: [CONTAINER([THUMB("### Curtidas do post\nPost de {autor} · **{total}** no total", "{autor_avatar}"), SEP(), T("{lista}"), SEP(), LINHA_NAVEGAR])],
	},
	comentarios: {
		nome: "Comentários do post",
		descricao: "Lista de comentários. A seção com o botão de curtir se repete para cada comentário.",
		acoes: NAVEGAR,
		listas: { curtir_comentario: "Curtir comentário · repete para cada comentário" },
		selects: {},
		placeholders: [
			...P_AUTOR,
			["total", "Quantidade de comentários", "2"],
			["comentario", "Texto do comentário (só na seção que repete)", "Que foto linda!"],
			["comentario_autor", "Quem comentou (só na seção que repete)", "<@2>"],
			["comentario_curtidas", "Curtidas do comentário (só na seção que repete)", "4"],
			["comentario_quando", "Quando comentou (só na seção que repete)", "<t:1700000000:R>"],
			...P_PAGINA,
			...V2.P_SERVIDOR,
		],
		padrao: [
			CONTAINER([
				THUMB("### Comentários do post\nPost de {autor} · **{total}** no total", "{autor_avatar}"),
				SEP(),
				{ type: 9, components: [T("{comentario_autor} · {comentario_quando}\n{comentario}")], accessory: BTN(2, "{comentario_curtidas}", "{emoji:curtir}", "curtir_comentario") },
				SEP(),
				LINHA_NAVEGAR,
			]),
		],
	},
	sociais: {
		nome: "Redes sociais",
		descricao: "Aparece ao clicar em Redes sociais. Se a pessoa escondeu os dados, só os links aparecem.",
		acoes: { instagram: "Ver o perfil do Instagram", tiktok: "Ver o perfil do TikTok" },
		selects: {},
		placeholders: [
			...P_AUTOR,
			["instagram", "Usuário do Instagram", "fulano"],
			["tiktok", "Usuário do TikTok", "fulano"],
			["instagram_url", "Link do Instagram (só quando os dados estão escondidos)", "https://www.instagram.com/instagram"],
			["tiktok_url", "Link do TikTok (só quando os dados estão escondidos)", "https://www.tiktok.com/@tiktok"],
			["aviso", "Aviso de dados escondidos (vazio se não estiverem)", ""],
			...V2.P_SERVIDOR,
		],
		padrao: [
			CONTAINER([
				THUMB("### Redes sociais de {autor}\nEscolha qual você quer ver.", "{autor_avatar}"),
				T("{aviso}"),
				ROW(BTN(2, "@{instagram}", "{emoji:instagram}", "instagram"), BTN(2, "@{tiktok}", "{emoji:tiktok}", "tiktok"), LINK("Instagram", "{instagram_url}"), LINK("TikTok", "{tiktok_url}")),
			]),
		],
	},
	perfil_instagram: {
		nome: "Perfil do Instagram",
		descricao: "Dados do Instagram da pessoa, com as últimas fotos.",
		acoes: { voltar: "Voltar para as redes sociais" },
		selects: {},
		placeholders: [...PERFIL, ["engajamento", "Taxa de engajamento", "4,2%"], ...Array.from({ length: 8 }, (_, i) => [`foto${i + 1}`, `${i + 1}ª foto mais recente (some se não existir)`, i < 3 ? `https://cdn.discordapp.com/embed/avatars/${i}.png` : ""]), ...V2.P_SERVIDOR],
		padrao: [
			CONTAINER([
				THUMB("### Instagram de {pessoa}\n**@{perfil}** {verificado}\n{bio}", "{foto}"),
				SEP(),
				T("Seguidores **{seguidores}** · Seguindo **{seguindo}**\nPosts **{posts}** · Engajamento **{engajamento}**"),
				{ type: 12, items: Array.from({ length: 8 }, (_, i) => ({ media: { url: `{foto${i + 1}}` } })) },
				ROW(BTN(2, "Voltar", null, "voltar"), LINK("Abrir perfil", "{link}")),
			]),
		],
	},
	perfil_tiktok: {
		nome: "Perfil do TikTok",
		descricao: "Dados do TikTok da pessoa.",
		acoes: { voltar: "Voltar para as redes sociais" },
		selects: {},
		placeholders: [...PERFIL, ["curtidas", "Total de curtidas", "1,2 mi"], ...V2.P_SERVIDOR],
		padrao: [
			CONTAINER([
				THUMB("### TikTok de {pessoa}\n**@{perfil}** {verificado}\n{bio}", "{foto}"),
				SEP(),
				T("Seguidores **{seguidores}** · Seguindo **{seguindo}**\nVídeos **{posts}** · Curtidas **{curtidas}**"),
				ROW(BTN(2, "Voltar", null, "voltar"), LINK("Abrir perfil", "{link}")),
			]),
		],
	},
};

const DEF_INFLUENCER = {
	nome: "Post de influencer",
	descricao: "O post no canal de influencers. A foto fica guardada nesta mensagem.",
	imagem: true,
	exigeImagem: true,
	acoes: { curtir: "Curtir" },
	selects: {},
	placeholders: [
		["imagem", "A foto ou o vídeo do post (use numa galeria)", "attachment://imagem.png"],
		...P_AUTOR,
		["quando", "Quando foi postado (relativo)", "<t:1700000000:R>"],
		["curtidas", "Quantidade de curtidas", "12"],
		["instagram", "Usuário do Instagram (vazio se não tiver)", "fulano"],
		["tiktok", "Usuário do TikTok (vazio se não tiver)", "fulano"],
		["instagram_url", "Link do Instagram (o botão some se não tiver)", "https://www.instagram.com/instagram"],
		["tiktok_url", "Link do TikTok (o botão some se não tiver)", "https://www.tiktok.com/@tiktok"],
		...V2.P_SERVIDOR,
	],
	padrao: [
		CONTAINER([
			THUMB("## Influencers · {servidor}\n{autor} {emoji:metaverified}\n-# {quando}", "{autor_avatar}"),
			IMG(),
			ROW(BTN(2, "{curtidas}", "{emoji:heart}", "curtir"), LINK("Instagram", "{instagram_url}"), LINK("TikTok", "{tiktok_url}")),
		]),
	],
};

const SEM_FOTO = "https://cdn.discordapp.com/embed/avatars/0.png";
const varsAutor = (id, alvo) => ({
	autor: `<@${id}>`,
	autor_nome: alvo?.displayName || alvo?.globalName || (alvo?.user || alvo)?.username || "Usuário",
	autor_tag: (alvo?.user || alvo)?.username || "usuario",
	autor_avatar: alvo?.displayAvatarURL?.({ size: 256, extension: "png" }) || SEM_FOTO,
});

async function montar(guild, personalizada, def, vars, runtime, opcoes) {
	const base = V2.varsServidor(guild, await cache.getEmbedColor());
	return V2.payload(V2.escolher(personalizada, def.padrao, def), { ...base, ...vars }, runtime, { mencoes: { parse: [] }, ...opcoes });
}

module.exports = { DEFS, DEF_INFLUENCER, varsAutor, montar, SEM_FOTO };
