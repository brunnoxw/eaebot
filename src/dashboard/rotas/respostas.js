const router = require("express").Router();
const { CATALOGO, respostasbot, invalidar } = require("../../utils/respostas");
const textos = require("../../utils/textos");
const botoes = require("../../utils/botoes");
const V2 = require("../../utils/mensagensV2");
const { forceAuth } = require("../rbac");
const { tratar, erro400, infoPrevia } = require("../utilRotas");

const SISTEMAS = {
	Ban: ["Ban", "Moderação"],
	Unban: ["Unban", "Moderação"],
	Blacklist: ["Blacklist", "Moderação"],
	"Blacklist de cargos": ["Blacklist de cargos", "Moderação"],
	Castigo: ["Castigo", "Moderação"],
	"Limpeza (/clear)": ["Limpeza (/clear)", "Moderação"],
	Nuke: ["Nuke", "Moderação"],
	Auditoria: ["Auditoria", "Moderação"],
	Instagram: ["Instagram", "Social"],
	Influencers: ["Instagram", "Social"],
	"Gerenciar cargos (groles)": ["Gerenciar cargos", "Moderação"],
	Verificação: ["Verificação", "Servidor"],
	"Cúpula (panela)": ["Panela", "Servidor"],
	"Call Control": ["Call Control", "Servidor"],
	"Tempo em call": ["Tempo em call", "Servidor"],
	Família: ["Família", "Social"],
	"Família (admin)": ["Família", "Social"],
	"Família (ranking)": ["Família", "Social"],
	"Instagram (configuração)": ["Instagram", "Social"],
	"Instagram (influencers)": ["Instagram", "Social"],
	"Primeira Dama": ["Primeira Dama", "Social"],
	Tellonym: ["Tellonym", "Social"],
	Tickets: ["Tickets", "Suporte"],
	"Tickets (/ticket)": ["Tickets", "Suporte"],
	"Mig & Rec": ["Mig & Rec", "Suporte"],
	Recrutamento: ["Mig & Rec", "Suporte"],
	VIP: ["VIP", "VIP"],
	"VIP (setvip)": ["VIP", "VIP"],
	"VIP (botões)": ["VIP", "VIP"],
	Avatar: ["Avatar", "Utilidades"],
	"Emojis (addemoji)": ["Emojis", "Utilidades"],
};
const SISTEMAS_V2 = {
	sem_permissao: ["Geral", "Geral"],
	sistema_desligado: ["Geral", "Geral"],
	erro_generico: ["Geral", "Geral"],
	ping: ["Ping", "Utilidades"],
	avatar: ["Avatar", "Utilidades"],
	chat_perfil: ["Movimentação de chat", "Social"],
	castigo_sucesso: ["Castigo", "Moderação"],
	castigo_removido: ["Castigo", "Moderação"],
	limpar_sucesso: ["Limpeza (/clear)", "Moderação"],
	nuke_sucesso: ["Nuke", "Moderação"],
	auditoria: ["Auditoria", "Moderação"],
};
const sistemaDe = (grupo) => SISTEMAS[grupo] || [grupo, "Outros"];
const sistemaV2 = (chave, grupo) =>
	SISTEMAS_V2[chave] ||
	(chave.startsWith("vip_") ? ["VIP", "VIP"] : [grupo, "Outros"]);

async function resposta(guild) {
	const doc = await respostasbot.findOne({ guildID: guild.id }).lean();
	const salvos = doc?.textos || {};
	return {
		sucesso: true,
		mensagens: Object.entries(CATALOGO).map(([chave, d]) => {
			const [sistema, categoria] = sistemaV2(chave, d.grupo);
			return {
				...V2.definicaoParaApi(chave, d),
				grupo: d.grupo,
				sistema,
				categoria,
			};
		}),
		personalizadas: Object.fromEntries(
			Object.entries(salvos).filter(([k, v]) => CATALOGO[k] && Array.isArray(v))
		),
		textos: textos.listar().map((t) => {
			const [sistema, categoria] = sistemaDe(t.grupo);
			return { ...t, sistema, categoria };
		}),
		textosPersonalizados: Object.fromEntries(
			Object.entries(salvos).filter(
				([k, v]) =>
					textos.existe(k) && (typeof v === "string" || Array.isArray(v))
			)
		),
		botoes: botoes.REGISTRO.map(({ id, ...b }) => b),
		botoesPersonalizados: Object.fromEntries(
			Object.entries(doc?.botoes || {}).filter(([k]) => botoes.existe(k))
		),
		previa: await infoPrevia(),
	};
}

async function salvar(guild, chave, valor, onde = "textos") {
	const campo = `${onde}.${chave}`;
	await respostasbot.updateOne(
		{ guildID: guild.id },
		valor != null ? { $set: { [campo]: valor } } : { $unset: { [campo]: "" } },
		{ upsert: true }
	);
	invalidar();
	await textos.recarregar();
}

router.get(
	"/api/respostas",
	forceAuth,
	tratar("RESPOSTAS", async (req, res, guild) =>
		res.json(await resposta(guild))
	)
);

router.put(
	"/api/respostas/texto/:chave",
	forceAuth,
	tratar("RESPOSTAS", async (req, res, guild) => {
		const chave = req.params.chave;
		if (!/^[a-z0-9_]{3,120}$/.test(chave) || !textos.existe(chave))
			throw erro400("Texto desconhecido.", 404);
		if (Array.isArray(req.body?.template)) {
			let limpo;
			try {
				limpo = textos.validarLayout(req.body.template);
			} catch (e) {
				throw erro400(e.message);
			}
			await salvar(guild, chave, limpo);
			return res.json(await resposta(guild));
		}
		const v = req.body?.texto;
		if (v != null && (typeof v !== "string" || !v.trim()))
			throw erro400("O texto não pode ficar vazio.");
		if (typeof v === "string" && v.length > 4000)
			throw erro400("Texto grande demais (máx. 4000).");
		await salvar(guild, chave, v ?? null);
		res.json(await resposta(guild));
	})
);

router.put(
	"/api/respostas/botao/:chave",
	forceAuth,
	tratar("RESPOSTAS", async (req, res, guild) => {
		const { chave } = req.params;
		if (!botoes.existe(chave)) throw erro400("Botão desconhecido.", 404);
		let limpo = null;
		if (req.body?.botao) {
			try {
				limpo = botoes.limpar(req.body.botao);
			} catch (e) {
				throw erro400(e.message);
			}
		}
		await salvar(guild, chave, limpo && Object.keys(limpo).length ? limpo : null, "botoes");
		res.json(await resposta(guild));
	})
);

router.put(
	"/api/respostas/:chave",
	forceAuth,
	tratar("RESPOSTAS", async (req, res, guild) => {
		const def = CATALOGO[req.params.chave];
		if (!def) throw erro400("Mensagem desconhecida.", 404);
		const v = req.body?.template ?? null;
		let limpo = null;
		if (v !== null) {
			try {
				limpo = V2.sanitizar(v, def);
			} catch (e) {
				throw erro400(e.message);
			}
		}
		await salvar(guild, req.params.chave, limpo);
		res.json(await resposta(guild));
	})
);

module.exports = router;
