const router = require("express").Router();
const { mensagensautomaticas } = require("../../database/models/mensagensautomaticas");
const { DEF, enviar } = require("../../eventos/eventosMensagensAutomaticas");
const V2 = require("../../utils/mensagensV2");
const { forceAuth } = require("../rbac");
const { tratar, erro400, canaisDe, cargosDe, idOuVazio, inteiro, texto, infoPrevia } = require("../utilRotas");

const obter = async (guildID) => (await mensagensautomaticas.findOne({ guildID })) || mensagensautomaticas.create({ guildID });
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

async function resposta(guild, doc) {
	const c = doc.toObject ? doc.toObject() : doc;
	return {
		sucesso: true,
		config: {
			ativo: !!c.ativo,
			mensagens: (c.mensagens || []).map((m) => ({
				id: m.id,
				nome: m.nome,
				ativo: m.ativo !== false,
				canal: m.canal || "",
				mensagem: m.mensagem ?? null,
				modo: m.modo === "horario" ? "horario" : "intervalo",
				intervalo_min: m.intervalo_min ?? 60,
				horarios: m.horarios || [],
				dias: m.dias || [],
				apagar_anterior: m.apagar_anterior !== false,
				so_com_atividade: !!m.so_com_atividade,
				mencao: m.mencao || "",
			})),
		},
		status: Object.fromEntries((c.mensagens || []).map((m) => [m.id, { ultimo_envio: m.ultimo_envio, envios: m.envios || 0 }])),
		def: V2.definicaoParaApi("mensagem_automatica", DEF),
		canais: canaisDe(guild),
		cargos: cargosDe(guild),
		previa: await infoPrevia(),
	};
}

router.get("/api/mensagens-automaticas/config", forceAuth, tratar("MENSAGENS AUTOMÁTICAS", async (req, res, guild) => res.json(await resposta(guild, await obter(guild.id)))));

router.put(
	"/api/mensagens-automaticas/config",
	forceAuth,
	tratar("MENSAGENS AUTOMÁTICAS", async (req, res, guild) => {
		const b = req.body || {};
		const doc = await obter(guild.id);
		const antigas = new Map(doc.mensagens.map((m) => [m.id, m]));
		const vistos = new Set();
		doc.ativo = !!b.ativo;
		doc.mensagens = (Array.isArray(b.mensagens) ? b.mensagens : []).slice(0, 20).map((m, i) => {
			const nome = texto(m?.nome, 60, `Mensagem ${i + 1}`).trim() || `Mensagem ${i + 1}`;
			let id = String(m.id || "").replace(/[^a-z0-9_]/gi, "").slice(0, 24) || `m${Date.now().toString(36)}${i}`;
			while (vistos.has(id)) id = `${id}_${i}`;
			vistos.add(id);
			let mensagem = null;
			if (m.mensagem != null) {
				try {
					mensagem = V2.sanitizar(m.mensagem, DEF);
				} catch (e) {
					throw erro400(`"${nome}": ${e.message}`);
				}
			}
			const modo = m.modo === "horario" ? "horario" : "intervalo";
			const horarios = [...new Set((Array.isArray(m.horarios) ? m.horarios : []).filter((h) => HORA.test(h)))].sort().slice(0, 24);
			if (modo === "horario" && !horarios.length) throw erro400(`"${nome}": adicione pelo menos um horário.`);
			const mencao = ["everyone", "here"].includes(m.mencao) ? m.mencao : idOuVazio(m.mencao, (x) => guild.roles.cache.has(x));
			const antiga = antigas.get(id);
			return {
				id,
				nome,
				ativo: m.ativo !== false,
				canal: idOuVazio(m.canal, (x) => guild.channels.cache.get(x)?.isTextBased()),
				mensagem,
				modo,
				intervalo_min: inteiro(m.intervalo_min, 60, 5, 10080),
				horarios,
				dias: [...new Set((Array.isArray(m.dias) ? m.dias : []).map(Number).filter((d) => d >= 0 && d <= 6))].sort(),
				apagar_anterior: m.apagar_anterior !== false,
				so_com_atividade: !!m.so_com_atividade,
				mencao,
				ultimo_envio: antiga?.ultimo_envio || null,
				ultima_mensagem: antiga?.ultima_mensagem || "",
				ultimo_horario: antiga?.ultimo_horario || "",
				envios: antiga?.envios || 0,
			};
		});
		doc.markModified("mensagens");
		await doc.save();
		res.json(await resposta(guild, doc));
	})
);

router.post(
	"/api/mensagens-automaticas/:id/enviar",
	forceAuth,
	tratar("MENSAGENS AUTOMÁTICAS", async (req, res, guild) => {
		const doc = await obter(guild.id);
		const m = doc.mensagens.find((x) => x.id === req.params.id);
		if (!m) throw erro400("Mensagem não encontrada (salve antes).", 404);
		if (!m.canal) throw erro400("Escolha e salve o canal primeiro.");
		const soComAtividade = m.so_com_atividade;
		m.so_com_atividade = false;
		try {
			await enviar(guild, doc, m, null);
		} finally {
			m.so_com_atividade = soComAtividade;
		}
		doc.markModified("mensagens");
		await doc.save();
		res.json({ sucesso: true });
	})
);

module.exports = router;
