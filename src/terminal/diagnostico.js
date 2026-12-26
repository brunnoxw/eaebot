const os = require("node:os");

const LIMITE = 3000;
const numero = (n) => Number(n).toLocaleString("pt-BR");
const plural = (n, um, varios) => `${numero(n)} ${n === 1 ? um : varios}`;

function tamanho(bytes) {
	const mb = bytes / 1024 / 1024;
	if (mb >= 1024) return `${(mb / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} GB`;
	return `${mb.toLocaleString("pt-BR", { maximumFractionDigits: mb < 10 ? 1 : 0 })} MB`;
}

function textoLimpo(texto) {
	return String(texto ?? "")
		.normalize("NFKC")
		.replace(/[^\p{Script=Latin}\p{N}\p{P}$+<=>|~^` ]/gu, "")
		.replace(/\s+/g, " ")
		.trim();
}

async function tentar(fn, limite = LIMITE) {
	let timer;
	const tempo = new Promise((ok) => {
		timer = setTimeout(ok, limite, null);
	});
	try {
		return await Promise.race([Promise.resolve().then(fn), tempo]);
	} catch {
		return null;
	} finally {
		clearTimeout(timer);
	}
}

async function medir(fn) {
	let menor = null;
	for (let i = 0; i < 2; i++) {
		const inicio = performance.now();
		await fn();
		const ms = Math.max(1, Math.round(performance.now() - inicio));
		menor = menor === null ? ms : Math.min(menor, ms);
	}
	return menor;
}

function ping(ms, bom, medio) {
	if (ms === null) return { nome: "Ping", valor: "sem resposta", estado: "falhou" };
	const estado = ms <= bom ? "ok" : ms <= medio ? "aviso" : "falhou";
	return { nome: "Ping", valor: `${numero(ms)}ms, ${{ ok: "ótimo", aviso: "normal", falhou: "lento" }[estado]}`, estado };
}

function memoria() {
	const uso = tamanho(process.memoryUsage().rss);
	const limite = process.constrainedMemory?.() || 0;
	return limite > 0 && limite < os.totalmem() ? `${uso} de ${tamanho(limite)}` : `${uso} no bot, ${tamanho(os.freemem())} livres`;
}

function sistema() {
	if (process.platform === "win32") return os.version().replace(/^Microsoft /, "");
	return `${{ linux: "Linux", darwin: "macOS" }[process.platform] || process.platform} ${os.release().split("-")[0]}`;
}

const linha = (nome, valor, estado) => (valor ? { nome, valor, ...(estado ? { estado } : {}) } : null);

async function coletar({ client, guild, db }) {
	const { Routes, PermissionFlagsBits, version } = require("discord.js");
	const [pingDiscord, contagem, pingBanco, info, dados] = await Promise.all([
		tentar(() => medir(() => client.rest.get(Routes.gateway()))),
		tentar(() => client.rest.get(Routes.guild(guild.id), { query: new URLSearchParams({ with_counts: "true" }) })),
		tentar(() => medir(() => db.command({ ping: 1 }))),
		tentar(() => db.command({ buildInfo: 1 })),
		tentar(() => db.command({ dbStats: 1 })),
	]);
	const online = contagem?.approximate_presence_count;
	const emCall = guild.voiceStates.cache.filter((v) => v.channelId).size;
	const admin = guild.members.me?.permissions.has(PermissionFlagsBits.Administrator);
	const boosts = guild.premiumSubscriptionCount || 0;
	const nucleos = os.cpus().length;
	const secoes = [
		{
			nome: "Servidor",
			linhas: [
				linha("Nome", textoLimpo(guild.name) || guild.id),
				linha("Membros", `${numero(guild.memberCount)}${online ? `, ${numero(online)} online` : ""}`),
				linha("Estrutura", `${plural(guild.channels.cache.size, "canal", "canais")}, ${plural(guild.roles.cache.size, "cargo", "cargos")}`),
				linha("Em call", emCall ? plural(emCall, "pessoa", "pessoas") : "ninguém"),
				linha("Boost", boosts ? `nível ${guild.premiumTier || 0}, ${plural(boosts, "impulso", "impulsos")}` : "nenhum"),
			],
		},
		{
			nome: "Bot",
			linhas: [
				linha("Conta", client.user.tag),
				ping(pingDiscord, 250, 600),
				linha("Acesso", admin ? "Administrador" : "sem Administrador", admin ? "ok" : "aviso"),
				linha("Versão", `discord.js ${version}`),
			],
		},
		{
			nome: "Banco de dados",
			linhas: [
				linha("Nome", dados?.db || db?.databaseName),
				ping(pingBanco, 100, 300),
				linha("Dados", dados && `${plural(dados.objects, "registro", "registros")}, ${tamanho(dados.dataSize)}`),
				linha("Versão", info?.version && `MongoDB ${info.version}`),
			],
		},
		{
			nome: "Máquina",
			linhas: [
				linha("Sistema", sistema()),
				linha("Memória", memoria()),
				linha("Núcleos", nucleos ? numero(nucleos) : null),
				linha("Versão", `Node ${process.versions.node}`),
			],
		},
	].map((s) => ({ ...s, linhas: s.linhas.filter(Boolean) }));
	const semResposta = [pingDiscord === null && "Discord", pingBanco === null && "banco"].filter(Boolean);
	return { secoes, semResposta };
}

module.exports = { coletar, tamanho, textoLimpo };
