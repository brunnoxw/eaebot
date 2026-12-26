const router = require("express").Router();
const { CATALOGO, respostasbot, invalidar } = require("../../utils/respostas");
const auditoriaconfig = require("../../database/models/auditoriaconfig");
const textos = require("../../utils/textos");
const V2 = require("../../utils/mensagensV2");
const H = require("../../utils/historicoAuditoria");
const Visual = require("../../utils/auditoriaVisual");
const { fuso } = require("../../utils/configBot");
const { buscarUsuarios, ehId } = require("../../utils/buscarUsuarios");
const { forceAuth } = require("../rbac");
const { client, tratar, erro400, inteiro, infoPrevia } = require("../utilRotas");

const POR_PAGINA = 20;
const REGISTRO = "auditoria__registro";

const emTexto = (v) => {
	if (typeof v === "string") return v;
	if (!Array.isArray(v)) return null;
	const partes = [];
	const andar = (c) => {
		if (c?.type === 10 && c.content) partes.push(c.content);
		for (const x of c?.components || []) andar(x);
	};
	v.forEach(andar);
	return partes.join("\n") || null;
};

async function resposta(guild) {
	const [doc, config, previa] = await Promise.all([respostasbot.findOne({ guildID: guild.id }).lean(), auditoriaconfig.findOne({ guildID: guild.id }).lean(), infoPrevia()]);
	return {
		sucesso: true,
		config: {
			mensagem: Array.isArray(doc?.textos?.auditoria) ? doc.textos.auditoria : null,
			registro: emTexto(doc?.textos?.[REGISTRO]),
			tipos: config?.tipos || {},
			foto: config?.foto || "autor",
		},
		mensagem: V2.definicaoParaApi("auditoria", CATALOGO.auditoria),
		registro: {
			padrao: Visual.PADRAO_REGISTRO,
			variaveis: Visual.VARIAVEIS.map(([key, description]) => ({ key, description })),
			opcionais: Visual.OPCIONAIS,
			exemplos: Visual.exemplos(),
		},
		tipos: Object.entries(Visual.TIPOS).map(([chave, t]) => ({ chave, ...t })),
		categorias: H.CATEGORIAS.map(({ value, label }) => ({ valor: value, label })),
		periodos: H.PERIODOS.map(({ value, label }) => ({ valor: value, label })),
		previa,
	};
}

function lerFiltros(q) {
	return {
		usuario: ehId(q.usuario) ? q.usuario : "",
		filtro: ["fez", "sofreu"].includes(q.mostrar) ? q.mostrar : "todos",
		categoria: H.CATEGORIAS.some((c) => c.value === q.tipo) ? q.tipo : "todas",
		dias: Number(H.PERIODOS.find((p) => p.value === q.periodo)?.value || 90),
		texto: typeof q.busca === "string" ? q.busca.trim().slice(0, 80) : "",
	};
}

const pessoaDe = (nomes, id) => {
	const p = nomes.pessoas.get(id);
	return { id: id || "", nome: p?.nome || id || "Não identificado", avatar: p?.avatar || null };
};

router.get("/api/auditoria/config", forceAuth, tratar("AUDITORIA", async (_req, res, guild) => res.json(await resposta(guild))));

router.put(
	"/api/auditoria/config",
	forceAuth,
	tratar("AUDITORIA", async (req, res, guild) => {
		const { mensagem = null, registro = null, tipos, foto } = req.body || {};
		let limpa = null;
		if (mensagem !== null) {
			try {
				limpa = V2.sanitizar(mensagem, CATALOGO.auditoria);
			} catch (e) {
				throw erro400(e.message);
			}
		}
		if (registro !== null && (typeof registro !== "string" || registro.length > 1500)) throw erro400("O texto do registro pode ter no máximo 1500 letras.");
		const texto = registro?.trim() && registro !== Visual.PADRAO_REGISTRO ? registro : null;
		const doc = await respostasbot.findOne({ guildID: guild.id }).lean();
		const mudancas = { auditoria: limpa };
		if (texto !== emTexto(doc?.textos?.[REGISTRO])) mudancas[REGISTRO] = texto;
		const $set = {};
		const $unset = {};
		for (const [chave, v] of Object.entries(mudancas)) (v === null ? $unset : $set)[`textos.${chave}`] = v ?? "";
		await respostasbot.updateOne({ guildID: guild.id }, { ...(Object.keys($set).length ? { $set } : {}), ...(Object.keys($unset).length ? { $unset } : {}) }, { upsert: true });
		await auditoriaconfig.updateOne({ guildID: guild.id }, { $set: { tipos: Visual.limparTipos(tipos), foto: ["autor", "alvo", "nenhuma"].includes(foto) ? foto : "autor" } }, { upsert: true });
		invalidar();
		Visual.invalidarTipos();
		await textos.recarregar();
		res.json(await resposta(guild));
	})
);

router.get(
	"/api/auditoria/registros",
	forceAuth,
	tratar("AUDITORIA", async (req, res, guild) => {
		const { usuario, filtro, categoria, dias, texto } = lerFiltros(req.query);
		const q = req.query;
		const pagina = inteiro(q.page, 1, 1, 100_000) - 1;
		if (!pagina) await H.atualizar(guild, usuario);
		const [r, resumo, { tipos }] = await Promise.all([
			H.consultar(guild.id, usuario, filtro, categoria, pagina, dias, { texto, guild, porPagina: POR_PAGINA }),
			usuario ? H.resumoPunicoes(guild.id, usuario, dias) : null,
			Visual.configVisual(guild.id),
		]);
		const nomes = await Visual.carregarNomes(guild, r.registros);
		const formato = Visual.formatoPainel(fuso());
		res.json({
			sucesso: true,
			resumo,
			refs: Visual.referencias(nomes),
			registros: r.registros.map((x) => {
				const d = Visual.descrever(x, formato, tipos);
				return { id: String(x._id), em: x.em, ...d, alvoID: x.alvoID || "", autor: pessoaDe(nomes, x.executorID), pessoa: ["Membro", "Bot"].includes(d.alvoTipo) && x.alvoID ? pessoaDe(nomes, x.alvoID) : null };
			}),
			paginacao: { pagina_atual: r.pagina + 1, total_paginas: r.paginas, total_items: r.total },
		});
	})
);

router.get(
	"/api/auditoria/resumo",
	forceAuth,
	tratar("AUDITORIA", async (req, res, guild) => {
		const { usuario, filtro, categoria, dias, texto } = lerFiltros(req.query);
		const r = await H.estatisticas(guild.id, usuario, filtro, categoria, dias, { texto, guild }, fuso());
		const nomes = await Visual.carregarNomes(
			guild,
			r.autores.map((a) => ({ executorID: a.id }))
		);
		res.json({ sucesso: true, ...r, autores: r.autores.map((a) => ({ ...pessoaDe(nomes, a.id), total: a.total })) });
	})
);

router.get("/api/auditoria/usuarios", forceAuth, tratar("AUDITORIA", async (req, res, guild) => res.json({ sucesso: true, usuarios: await buscarUsuarios(client, guild, req.query.q) })));

module.exports = router;
