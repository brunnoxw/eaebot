const fs = require("node:fs");
const path = require("node:path");
const util = require("node:util");
const { fileURLToPath } = require("node:url");
const { dicaPara } = require("./dicas");

const RAIZ = path.join(__dirname, "..", "..");
const ANSI = /\x1b\[[0-9;?]*[A-Za-z]/g;
const GENERICAS = /^(verbose|debug|erro|error|backend|app|api|config|warning|frontend|\d+\/\d+|🤖)$/i;

const NOMES = {
	callback: "login",
	auth: "login",
	"validate token": "login",
	jwt: "login",
	jwtauth: "login",
	rbac: "permissões",
	"comandos-rbac": "permissões",
	permissoes: "permissões",
	"anti-webhook debug": "anti-webhook",
	antwebhook: "anti-webhook",
	"instagram api": "instagram",
	instaconfig: "instagram",
	addinfluencer: "influencers",
	gerenciar: "família",
	familia: "família",
	family: "família",
	tracking: "família",
	ranking: "família",
	"ranking-familia": "família",
	"family-owner": "família",
	bansblacklist: "bans",
	limitebans: "bans",
	"limite-bans": "bans",
	"protecao-cargos": "proteção",
	protecaocargos: "proteção",
	protecaoservidor: "proteção",
	protecaodisconnect: "proteção",
	"anti-raid(spam)": "proteção",
	antispam: "proteção",
	"guild-member-add": "proteção",
	client: "configurações",
	server: "configurações",
	whitelist: "verificação",
	"message-delete-log": "logs",
	"message-update-log": "logs",
	callcontrol: "voz",
	"call-control": "voz",
	"calls-auto": "voz",
	tempocall: "tempo-call",
	tempocall_reset: "tempo-call",
	vips: "vip",
	setvip: "vip",
	monitor_cargos: "blacklist",
	blcargo: "blacklist",
	moderacao: "moderação",
	"interaction-create": "comandos",
	"message-create": "comandos",
	"command-handler": "comandos",
	"event-handler": "comandos",
	"cargos-botão": "cargos",
	groles: "cargos",
	"gerenciar-cargos": "cargos",
	"boasvindas": "boas-vindas",
	primeiradama: "primeira-dama",
	getsocialvideo: "sociais",
	checksocial: "sociais",
	functions: "bot",
	app: "api",
	index: "bot",
};

function normalizarSistema(nome) {
	const limpo = String(nome).trim().toLowerCase().replace(/\s+/g, " ");
	return NOMES[limpo] || limpo.replace(/ /g, "-");
}

function sistemaDoArquivo(arquivo) {
	const base = path.basename(arquivo).replace(/\.[^.]+$/, "").replace(/^eventos?(?=[A-Z])/, "");
	return normalizarSistema(base.replace(/([a-z])([A-Z])/g, "$1-$2"));
}

function esconderSegredos(texto) {
	const segredos = ["TOKEN", "CLIENT_SECRET", "JWT_SECRET", "SESSION_SECRET", "API_KEY_EAE", "DATABASE"]
		.map((nome) => process.env[nome])
		.filter((valor) => valor && valor.length >= 12);
	let limpo = texto.replace(/(mongodb(?:\+srv)?:\/\/)[^@\s/]+@/g, "$1***@");
	for (const valor of segredos) limpo = limpo.split(valor).join("***");
	return limpo;
}

function relativo(arquivo) {
	let caminho = arquivo.replace(/^webpack-internal:\/+(\([^)]*\)\/)?/, "");
	if (caminho.startsWith("file:")) {
		try {
			caminho = fileURLToPath(caminho);
		} catch {
			return caminho;
		}
	}
	const rel = path.isAbsolute(caminho) ? path.relative(RAIZ, caminho) : caminho;
	return rel.replace(/\\/g, "/");
}

function localDaPilha(pilha) {
	for (const linha of String(pilha || "").split("\n")) {
		const achado = linha.match(/^\s*at .*?\(?((?:file:\/\/\/?|[A-Za-z]:[\\/]|\/)[^()]*?):(\d+)(?::\d+)?\)?$/);
		if (!achado) continue;
		const arquivo = relativo(achado[1]);
		if (arquivo.startsWith("..") || path.isAbsolute(arquivo)) continue;
		if (arquivo.includes("node_modules/") || arquivo.startsWith("src/terminal/")) continue;
		return { arquivo, onde: `${arquivo}:${achado[2]}` };
	}
	return null;
}

function separarMarcas(texto) {
	let resto = texto.trimStart();
	let sistema = null;
	let marca = null;
	for (;;) {
		const etiqueta = resto.match(/^\[([^\]\n]{1,40})\]:?\s*/);
		if (etiqueta) {
			const nome = etiqueta[1].trim();
			if (/^[❌✅]/u.test(nome)) marca ??= nome[0];
			else if (!sistema && !GENERICAS.test(nome)) sistema = nome;
			resto = resto.slice(etiqueta[0].length);
			continue;
		}
		const simbolo = resto.match(/^(×|√|~|⨯|\p{Extended_Pictographic}\uFE0F?)\s*/u);
		if (!simbolo) break;
		marca ??= simbolo[1];
		resto = resto.slice(simbolo[0].length);
	}
	return { resto, sistema, marca };
}

function nivelDoTexto(marca, texto) {
	if (marca && /^[×❌⨯]/u.test(marca)) return "erro";
	if (/^(erro|falha)\b/i.test(texto)) return "erro";
	if (marca && /^[⚠⛔]/u.test(marca)) return "aviso";
	return "detalhe";
}

function causaDoErro(e) {
	const nome = e.name && !/^(Error|DiscordAPIError.*|HTTPError)$/.test(e.name) && !String(e.message).startsWith(e.name) ? `${e.name}: ` : "";
	const mensagem = String(e.message || e.name || "").split("\n    at ")[0].trim();
	const extra = e.cause ? e.cause.code || e.cause.message : null;
	const codigo = e.code !== undefined && !mensagem.includes(String(e.code)) ? ` (${e.code})` : "";
	return `${nome}${mensagem}${codigo}${extra && !mensagem.includes(extra) ? `: ${extra}` : ""}`;
}

const ehErro = (v) => v instanceof Error || (v && typeof v === "object" && typeof v.stack === "string" && typeof v.message === "string");

function paraTexto(valor, amplo) {
	if (typeof valor === "string") return valor;
	const texto = util.inspect(valor, { depth: amplo ? 4 : 2, breakLength: Infinity, compact: true, maxArrayLength: 20 });
	const limite = amplo ? 1200 : 240;
	return texto.length > limite ? `${texto.slice(0, limite)}…` : texto;
}

function localDoInicio(texto) {
	const inicio = String(texto || "").match(/^((?:[A-Za-z]:)?[^\n:*?"<>|]+\.[cm]?[jt]sx?):(\d+)\s*\n/);
	if (!inicio || inicio[1].includes("node_modules") || inicio[1].startsWith("node:")) return null;
	return `${relativo(inicio[1])}:${inicio[2]}`;
}

function lerTextoDeErro(texto) {
	if (!/\n\s+at |^\w*Error\b/m.test(texto)) return null;
	const linha = texto.match(/^(?:Uncaught )?(\w*Error(?: \[[^\]]+\])?): ([^\n]*)/m);
	return {
		causa: linha ? `${linha[1]}: ${linha[2]}` : texto.split("\n").find((l) => l.trim())?.trim() || "",
		onde: localDoInicio(texto) || localDaPilha(texto)?.onde || null,
	};
}

const RUIDO = [/inferred your workspace root/i, /^Fast Refresh/i, /DeprecationWarning|ExperimentalWarning/];
const ehRuido = (texto) => RUIDO.some((regra) => regra.test(texto));

const usaEnvLocal = fs.existsSync(path.join(RAIZ, ".env.local"));

function adaptarDica(dica) {
	if (!dica || usaEnvLocal || dica.includes(".env.example")) return dica;
	return dica.replace("no .env.local", "no .env ou nas variáveis da hospedagem");
}

function montar({ nivel, sistema, titulo, erro, detalhes, local, pilha, onde, dica }) {
	const causa = erro ? causaDoErro(erro) : detalhes || null;
	const lugar = onde || localDoInicio(erro?.stack) || localDaPilha(erro?.stack)?.onde || local?.onde || null;
	const registro = {
		nivel,
		sistema: normalizarSistema(sistema || (local ? sistemaDoArquivo(local.arquivo) : "bot")),
		titulo: esconderSegredos(titulo || (causa ? "" : "Erro inesperado")),
		causa: causa ? esconderSegredos(causa) : null,
		onde: nivel === "erro" ? lugar : null,
		pilha: nivel === "erro" && (erro?.stack || pilha) ? esconderSegredos(erro?.stack || pilha) : null,
		hora: Date.now(),
	};
	if (nivel === "erro") registro.dica = adaptarDica(dica || dicaPara(`${erro?.code ?? ""} ${registro.causa || ""} ${registro.titulo}`));
	return registro;
}

function lerConsole(metodo, args, pilhaChamada, amplo) {
	const erro = args.find(ehErro) || null;
	const partes = args.filter((a) => a !== erro).map((a) => paraTexto(a, amplo).replace(ANSI, ""));
	const { resto, sistema, marca } = separarMarcas(partes.join(" ").trim());
	let nivel = metodo === "error" ? "erro" : metodo === "warn" ? "aviso" : metodo === "log" ? nivelDoTexto(marca, resto) : "detalhe";
	if (erro && nivel === "detalhe") nivel = "erro";
	if (nivel === "aviso" && ehRuido(resto)) nivel = "detalhe";
	const limpo = resto.replace(/^[=\s-]+|[=\s]+$/g, "").trim();
	if (nivel !== "erro") return { nivel, sistema, titulo: limpo.replace(/\s*\n\s*/g, " ").replace(/:$/, ""), erro, pilhaChamada };
	if (!erro) {
		const lido = lerTextoDeErro(limpo);
		if (lido) return { nivel, sistema, titulo: "", detalhes: lido.causa, onde: lido.onde, pilha: limpo, pilhaChamada };
		const corte = limpo.search(/:\s/);
		if (corte > 0 && limpo.length - corte > 4) {
			return { nivel, sistema, titulo: limpo.slice(0, corte), detalhes: limpo.slice(corte + 1).trim(), pilhaChamada };
		}
	}
	return { nivel, sistema, titulo: limpo.replace(/:$/, ""), erro, pilhaChamada };
}

module.exports = { RAIZ, ANSI, ehRuido, montar, lerConsole, lerTextoDeErro, localDaPilha, normalizarSistema };
