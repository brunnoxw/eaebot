const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const PASTA = path.join(__dirname, "..", "assets", "emojis");
const REGISTRO = ".sync.json";
const EXTENSOES = [".png", ".jpg", ".jpeg", ".gif", ".webp", ".avif"];
const TENTATIVAS = 2;
const ESPERA_MS = 3000;

const hashDe = (buffer) => crypto.createHash("sha256").update(buffer).digest("hex");
const dormir = (ms) => new Promise((resolver) => setTimeout(resolver, ms));

function lerArquivos(pasta) {
	if (!fs.existsSync(pasta)) return new Map();
	const porNome = new Map();
	for (const arquivo of fs.readdirSync(pasta).sort()) {
		const ext = path.extname(arquivo).toLowerCase();
		const ordem = EXTENSOES.indexOf(ext);
		if (ordem === -1) continue;
		const nome = path.basename(arquivo, path.extname(arquivo));
		const atual = porNome.get(nome);
		if (!atual || ordem < atual.ordem) porNome.set(nome, { ordem, caminho: path.join(pasta, arquivo) });
	}
	return porNome;
}

function lerRegistroLocal(caminho, botId) {
	try {
		const dados = JSON.parse(fs.readFileSync(caminho, "utf8"));
		return dados?.botId === botId && dados.emojis && typeof dados.emojis === "object" ? dados.emojis : {};
	} catch {
		return {};
	}
}

async function lerRegistroBanco(modelo, botId) {
	if (!modelo) return { registros: {}, falhou: false };
	try {
		const lista = await modelo.find({ botId }).lean();
		return {
			registros: Object.fromEntries(lista.map((r) => [r.nome, { hash: r.hash, id: r.emojiId }])),
			falhou: false,
		};
	} catch (e) {
		console.log(`${erro} Não li o registro de emojis no banco: ${e.message}`);
		return { registros: {}, falhou: true };
	}
}

async function baixarImagem(emoji) {
	const url = `https://cdn.discordapp.com/emojis/${emoji.id}.${emoji.animated ? "gif" : "png"}`;
	const resposta = await fetch(url, { signal: AbortSignal.timeout(15000) });
	if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
	return Buffer.from(await resposta.arrayBuffer());
}

function emDia(registros, hash, emojiAtual) {
	const doAtual = registros.filter((r) => r.id === emojiAtual.id);
	return (doAtual.length ? doAtual : registros).some((r) => r.hash === hash);
}

async function sincronizarEmojisApp(client, opcoes = {}) {
	const { pasta = PASTA, baixar = baixarImagem, espera = ESPERA_MS, aoTrocar = () => {} } = opcoes;
	const resumo = { enviados: 0, iguais: 0, falhas: 0 };
	const arquivos = lerArquivos(pasta);
	if (arquivos.size === 0) {
		console.log(`${carregando} Nenhum emoji encontrado na pasta ${destaque("src/assets/emojis")}.`);
		return resumo;
	}
	console.log(
		`${carregando} Encontrados ${arquivos.size} ${plural(arquivos.size, "emoji", "emojis")} na pasta: ${[...arquivos.keys()].join(", ")}`
	);

	const gerente = client.application.emojis;
	const botId = client.user.id;
	const modelo = client.database?.emojisapp;
	const caminhoRegistro = path.join(pasta, REGISTRO);
	const locais = lerRegistroLocal(caminhoRegistro, botId);
	const { registros: noBanco, falhou: bancoFalhou } = await lerRegistroBanco(modelo, botId);
	const naAplicacao = new Map([...(await gerente.fetch()).values()].map((e) => [e.name, e]));

	async function registrar(nome, hash, id) {
		if (locais[nome]?.hash !== hash || locais[nome]?.id !== id) {
			locais[nome] = { hash, id };
			try {
				fs.writeFileSync(caminhoRegistro, JSON.stringify({ botId, emojis: locais }, null, 2));
			} catch (e) {
				if (modo_verbose) console.log(verbose("EMOJIS", `Não gravei ${REGISTRO}: ${e.message}`));
			}
		}
		if (modelo && (noBanco[nome]?.hash !== hash || noBanco[nome]?.id !== id)) {
			try {
				await modelo.updateOne({ botId, nome }, { $set: { hash, emojiId: id } }, { upsert: true });
				noBanco[nome] = { hash, id };
			} catch (e) {
				console.log(`${erro} Não gravei o emoji ${destaque(nome)} no banco: ${e.message}`);
			}
		}
	}

	async function criar(nome, imagem) {
		for (let tentativa = 1; ; tentativa++) {
			try {
				return await gerente.create({ name: nome, attachment: imagem });
			} catch (e) {
				if (tentativa >= TENTATIVAS) throw e;
				await dormir(espera);
			}
		}
	}

	async function avisarTroca() {
		try {
			await aoTrocar();
		} catch (e) {
			console.log(`${erro} Erro ao atualizar o cache de emojis: ${e.message}`);
		}
	}

	async function reporAntigo(nome, imagem) {
		try {
			await criar(nome, imagem);
			await avisarTroca();
			console.log(`${carregando} A imagem antiga do emoji ${destaque(nome)} foi reposta.`);
		} catch (e) {
			console.log(`${erro} Não consegui repor a imagem antiga do emoji ${destaque(nome)}: ${e.message}`);
		}
	}

	async function sincronizar(nome, caminho) {
		const imagem = fs.readFileSync(caminho);
		const hash = hashDe(imagem);
		const atual = naAplicacao.get(nome);
		let antiga = null;
		if (atual) {
			const registros = [locais[nome], noBanco[nome]].filter(Boolean);
			if (emDia(registros, hash, atual)) {
				await registrar(nome, hash, atual.id);
				return "iguais";
			}
			antiga = await baixar(atual);
			if (hashDe(antiga) === hash) {
				await registrar(nome, hash, atual.id);
				return "iguais";
			}
			if (bancoFalhou && registros.length === 0) {
				throw new Error("sem registro para comparar, fica para a próxima inicialização");
			}
			await gerente.delete(atual.id);
			gerente.cache?.delete(atual.id);
		}
		let criado;
		try {
			criado = await criar(nome, imagem);
		} catch (e) {
			if (antiga) await reporAntigo(nome, antiga);
			throw e;
		}
		await registrar(nome, hash, criado.id);
		await avisarTroca();
		return "enviados";
	}

	let posicao = 0;
	for (const [nome, { caminho }] of arquivos) {
		posicao++;
		try {
			const resultado = await sincronizar(nome, caminho);
			resumo[resultado]++;
			if (resultado === "enviados") {
				console.log(`${ok} [${posicao}/${arquivos.size}] Emoji ${destaque(nome)} enviado com sucesso.`);
			}
		} catch (e) {
			resumo.falhas++;
			console.log(`${erro} [${posicao}/${arquivos.size}] Erro ao enviar o emoji ${destaque(nome)}: ${e.message || e}`);
		}
	}

	if (modo_verbose) {
		console.log(
			verbose("EMOJIS", `Ignorando ${resumo.iguais} ${plural(resumo.iguais, "emoji", "emojis")} sem mudança.`)
		);
	}
	if (resumo.enviados || resumo.falhas) {
		console.log(
			`${ok} Processo finalizado: ${resumo.enviados}/${resumo.enviados + resumo.falhas} emojis enviados com sucesso.`
		);
	} else {
		console.log(`${ok} Todos os emojis já estão sincronizados com a aplicação.`);
	}
	return resumo;
}

async function religarPaineis(client) {
	const modelo = client.database?.cargosbotao;
	if (!modelo) return 0;
	const daAplicacao = [...(await client.application.emojis.fetch()).values()];
	const porNome = new Map(daAplicacao.map((e) => [e.name, e]));
	const ids = new Set(daAplicacao.map((e) => e.id));
	let religados = 0;
	for (const painel of await modelo.find({ "botoes.emoji.id": { $nin: ["", null] } })) {
		let mudou = false;
		for (const botao of painel.botoes) {
			const id = botao.emoji?.id;
			if (!id || ids.has(id) || client.emojis?.cache.has(id)) continue;
			const novo = porNome.get(botao.emoji.nome);
			if (!novo) continue;
			botao.emoji = { id: novo.id, nome: novo.name, animado: !!novo.animated };
			mudou = true;
		}
		if (!mudou) continue;
		await painel.save();
		religados++;
	}
	if (religados) console.log(`${ok} ${religados} ${plural(religados, "painel", "painéis")} de cargos com os emojis novos.`);
	return religados;
}

module.exports = { sincronizarEmojisApp, religarPaineis, hashDe };
