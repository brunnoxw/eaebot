const router = require("express").Router();
const crypto = require("node:crypto");
const { Types } = require("mongoose");
const { ChannelType, PermissionFlagsBits: P } = require("discord.js");
const client = require("../../index");
const { cargosbotao } = require("../../database/models/cargosbotao");
const V2 = require("../../utils/mensagensV2");
const { MAX_BOTOES, ESTILOS, DEF_PAINEL, criarVerificador, montarMensagem } = require("../../utils/cargosBotao");

const CANAIS_VALIDOS = [ChannelType.GuildText, ChannelType.GuildAnnouncement];
const PERMS_ENVIO = [P.ViewChannel, P.SendMessages, P.ReadMessageHistory];
const SUMIU = [10003, 10008];

class ErroPedido extends Error {}
const exigir = (condicao, mensagem) => {
	if (!condicao) throw new ErroPedido(mensagem);
};

const tratar = (fn) => async (req, res) => {
	try {
		const guild = client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!guild) return res.status(404).json({ sucesso: false, erro: "Servidor não encontrado" });
		await fn(req, res, guild);
	} catch (erro) {
		if (erro instanceof ErroPedido) return res.status(400).json({ sucesso: false, erro: erro.message });
		console.error("[CARGOS-BOTÃO] Erro na rota:", erro);
		const doDiscord = typeof erro.code === "number";
		res.status(doDiscord ? 400 : 500).json({
			sucesso: false,
			erro: doDiscord
				? `O Discord recusou a mensagem (confira imagem, emojis e permissões do canal): ${erro.message}`
				: "Erro interno do servidor",
		});
	}
};

let fila = Promise.resolve();
function emFila(fn) {
	const vez = fila.then(fn);
	fila = vez.catch(() => {});
	return vez;
}

async function emojisDisponiveis(guild) {
	const doBot = await client.application.emojis.fetch();
	const mapear = (lista) =>
		[...lista.values()]
			.map((e) => ({ id: e.id, nome: e.name, animado: !!e.animated }))
			.sort((a, b) => a.nome.localeCompare(b.nome));
	return { bot: mapear(doBot), servidor: mapear(guild.emojis.cache.filter((e) => e.available !== false)) };
}

function ehEmojiPadrao(valor) {
	if (valor.length > 32) return false;
	const partes = [...new Intl.Segmenter().segment(valor)];
	return partes.length === 1 && /\p{Extended_Pictographic}|\p{Regional_Indicator}|⃣/u.test(valor);
}

const texto = (valor) => (typeof valor === "string" ? valor.trim() : "");

async function validar(guild, body) {
	const dados = {
		nome: texto(body.nome),
		canalID: texto(body.canalID),
		titulo: texto(body.titulo),
		texto: texto(body.texto),
		imagem: texto(body.imagem),
		cor: texto(body.cor),
		modo: body.modo === "um" ? "um" : "varios",
		pode_remover: body.pode_remover !== false,
		botoes: [],
		mensagemV2: null,
	};
	if (body.mensagemV2 != null) {
		try {
			dados.mensagemV2 = V2.sanitizar(body.mensagemV2, DEF_PAINEL);
		} catch (e) {
			exigir(false, `Layout da mensagem: ${e.message}`);
		}
	}
	exigir(dados.nome && dados.nome.length <= 60, "Dê um nome ao painel (até 60 caracteres).");
	exigir(dados.titulo || dados.texto || dados.mensagemV2, "Escreva um título ou um texto para a mensagem.");
	exigir(dados.titulo.length <= 100, "O título passa de 100 caracteres.");
	exigir(dados.texto.length <= 3500, "O texto passa de 3500 caracteres.");
	exigir(/^#[0-9a-f]{6}$/i.test(dados.cor), "Cor inválida.");
	if (dados.imagem) {
		exigir(
			dados.imagem.length <= 1000 && URL.canParse(dados.imagem) && new URL(dados.imagem).protocol === "https:",
			"A imagem precisa ser um link https."
		);
	}

	const canal = guild.channels.cache.get(dados.canalID);
	exigir(canal && CANAIS_VALIDOS.includes(canal.type), "Escolha o canal onde a mensagem vai ficar.");
	exigir(canal.permissionsFor(guild.members.me)?.has(PERMS_ENVIO), `O bot não pode enviar mensagens em #${canal.name}.`);
	exigir(guild.members.me.permissions.has(P.ManageRoles), "O bot precisa da permissão Gerenciar Cargos.");

	const recebidos = Array.isArray(body.botoes) ? body.botoes : [];
	exigir(recebidos.length > 0, "Adicione pelo menos um botão.");
	exigir(recebidos.length <= MAX_BOTOES, `O máximo é ${MAX_BOTOES} botões por mensagem.`);

	const motivoBloqueio = await criarVerificador(client, guild, { atual: true });
	const emojis = await emojisDisponiveis(guild);
	const emojiPorId = new Map([...emojis.bot, ...emojis.servidor].map((e) => [e.id, e]));
	const chaves = new Set();
	const usados = new Set();

	for (const [i, b] of recebidos.entries()) {
		const n = `Botão ${i + 1}`;
		const rotulo = texto(b?.rotulo);
		const cargoID = texto(b?.cargoID);
		exigir(rotulo.length <= 80, `${n}: o nome passa de 80 caracteres.`);
		exigir(cargoID, `${n}: escolha o cargo.`);
		const cargo = guild.roles.cache.get(cargoID);
		const bloqueio = motivoBloqueio(cargo);
		exigir(!bloqueio, `${n}: ${cargo ? `"${cargo.name}" não pode ir em botão` : "cargo inválido"} (${bloqueio}).`);
		exigir(!usados.has(cargoID), `${n}: "${cargo.name}" já está em outro botão.`);
		usados.add(cargoID);

		let emoji = { id: "", nome: "", animado: false };
		const emojiId = texto(b.emoji?.id);
		const emojiNome = texto(b.emoji?.nome);
		if (emojiId) {
			const achado = emojiPorId.get(emojiId);
			exigir(achado, `${n}: esse emoji não existe mais. Escolha outro.`);
			emoji = { ...achado };
		} else if (emojiNome) {
			exigir(ehEmojiPadrao(emojiNome), `${n}: "${emojiNome.slice(0, 32)}" não é um emoji.`);
			emoji.nome = emojiNome;
		}
		exigir(rotulo || emoji.nome, `${n}: coloque um nome ou um emoji.`);

		let chave = texto(b.chave);
		if (!/^[a-f0-9]{12}$/.test(chave) || chaves.has(chave)) chave = crypto.randomBytes(6).toString("hex");
		chaves.add(chave);
		dados.botoes.push({
			chave,
			rotulo,
			cargoID,
			emoji,
			estilo: Object.hasOwn(ESTILOS, b.estilo) ? b.estilo : "cinza",
		});
	}
	return { dados, canal };
}

function serializar(doc) {
	return {
		id: String(doc._id),
		nome: doc.nome,
		canalID: doc.canalID,
		mensagemID: doc.mensagemID,
		titulo: doc.titulo,
		texto: doc.texto,
		imagem: doc.imagem,
		cor: doc.cor,
		modo: doc.modo,
		pode_remover: doc.pode_remover,
		mensagemV2: doc.mensagemV2 ?? null,
		botoes: doc.botoes.map((b) => ({
			chave: b.chave,
			rotulo: b.rotulo,
			cargoID: b.cargoID,
			estilo: b.estilo,
			emoji: { id: b.emoji?.id || "", nome: b.emoji?.nome || "", animado: !!b.emoji?.animado },
		})),
	};
}

async function apagarMensagem(guild, canalID, mensagemID) {
	const canal = guild.channels.cache.get(canalID);
	if (!canal?.messages) return;
	try {
		await canal.messages.delete(mensagemID);
	} catch (erro) {
		if (!SUMIU.includes(erro.code)) throw erro;
	}
}

const buscarPainel = async (guild, id) => {
	exigir(/^[a-f0-9]{24}$/.test(id), "Painel inválido.");
	const doc = await cargosbotao.findOne({ _id: id, guildID: guild.id });
	exigir(doc, "Esse painel não existe mais.");
	return doc;
};

router.get(
	"/api/cargos-botao",
	forceAuth,
	tratar(async (_req, res, guild) => {
		const [paineis, motivoBloqueio, emojis] = await Promise.all([
			cargosbotao.find({ guildID: guild.id }).sort({ createdAt: 1 }).lean(),
			criarVerificador(client, guild, { atual: true }),
			emojisDisponiveis(guild),
		]);
		res.json({
			sucesso: true,
			paineis: paineis.map(serializar),
			emojis,
			maxBotoes: MAX_BOTOES,
			def: V2.definicaoParaApi("cargos_botao", DEF_PAINEL),
			cargos: guild.roles.cache
				.filter((r) => r.id !== guild.id)
				.sort((a, b) => b.position - a.position)
				.map((r) => ({
					id: r.id,
					nome: r.name,
					cor: r.hexColor,
					membros: r.members.size,
					bloqueio: motivoBloqueio(r),
				})),
			canais: guild.channels.cache
				.filter((c) => CANAIS_VALIDOS.includes(c.type))
				.sort((a, b) => a.rawPosition - b.rawPosition)
				.map((c) => ({ id: c.id, nome: c.name, tipo: c.type })),
		});
	})
);

router.post(
	"/api/cargos-botao",
	forceAuth,
	tratar((req, res, guild) =>
		emFila(async () => {
			const { dados, canal } = await validar(guild, req.body || {});
			const _id = new Types.ObjectId();
			const mensagem = await canal.send(montarMensagem({ ...dados, _id }));
			try {
				const doc = await cargosbotao.create({ ...dados, _id, guildID: guild.id, mensagemID: mensagem.id });
				res.json({ sucesso: true, painel: serializar(doc) });
			} catch (erro) {
				await mensagem.delete().catch(() => {});
				throw erro;
			}
		})
	)
);

router.put(
	"/api/cargos-botao/:id",
	forceAuth,
	tratar((req, res, guild) =>
		emFila(async () => {
			const doc = await buscarPainel(guild, req.params.id);
			const { dados, canal } = await validar(guild, req.body || {});
			const anterior = { canalID: doc.canalID, mensagemID: doc.mensagemID };
			const payload = montarMensagem({ ...dados, _id: doc._id });

			let mensagemID = null;
			if (anterior.canalID === canal.id) {
				try {
					mensagemID = (await canal.messages.edit(anterior.mensagemID, payload)).id;
				} catch (erro) {
					if (!SUMIU.includes(erro.code)) throw erro;
				}
			}
			const nova = mensagemID ? null : await canal.send(payload);
			try {
				doc.set({ ...dados, mensagemID: mensagemID || nova.id });
				await doc.save();
			} catch (erro) {
				await nova?.delete().catch(() => {});
				throw erro;
			}
			let aviso = null;
			if (nova && anterior.canalID !== canal.id) {
				await apagarMensagem(guild, anterior.canalID, anterior.mensagemID).catch(() => {
					aviso = "Não consegui apagar a mensagem do canal antigo. Apague ela na mão.";
				});
			}
			res.json({ sucesso: true, painel: serializar(doc), aviso });
		})
	)
);

router.delete(
	"/api/cargos-botao/:id",
	forceAuth,
	tratar((req, res, guild) =>
		emFila(async () => {
			const doc = await buscarPainel(guild, req.params.id);
			await apagarMensagem(guild, doc.canalID, doc.mensagemID);
			await doc.deleteOne();
			res.json({ sucesso: true });
		})
	)
);

module.exports = router;
