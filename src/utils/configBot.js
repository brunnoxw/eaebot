const { ActivityType } = require("discord.js");

const FUSO_PADRAO = "America/Sao_Paulo";
const STATUS_PADRAO = "Gerenciando seu servidor Discord";
const TIPOS = {
	playing: ActivityType.Playing,
	streaming: ActivityType.Streaming,
	listening: ActivityType.Listening,
	watching: ActivityType.Watching,
	competing: ActivityType.Competing,
};
const TROCA_STATUS_MS = 30 * 1000;

const atual = { fuso: FUSO_PADRAO, apagarComando: false, slashAtivo: true };
let rotacao = null;

function fusoValido(valor) {
	if (typeof valor !== "string" || !valor) return false;
	try {
		new Intl.DateTimeFormat("pt-BR", { timeZone: valor });
		return true;
	} catch {
		return false;
	}
}

function definirConfig(config) {
	atual.fuso = fusoValido(config?.fuso_horario) ? config.fuso_horario : FUSO_PADRAO;
	atual.apagarComando = config?.deletar_mensagem_usuario === true;
	atual.slashAtivo = config?.permitir_slash_commands !== false;
}

function aplicarStatus(client, config) {
	clearInterval(rotacao);
	rotacao = null;
	const mensagens = (config?.status_mensagens || []).filter((m) => typeof m === "string" && m.trim());
	if (!mensagens.length) mensagens.push(STATUS_PADRAO);
	const type = TIPOS[config?.status_tipo] ?? ActivityType.Playing;
	let i = 0;
	const mostrar = () => {
		try {
			client.user?.setActivity(mensagens[i], { type });
		} catch (e) {
			console.error("[STATUS] Erro ao trocar o status:", e.message);
		}
		i = (i + 1) % mensagens.length;
	};
	mostrar();
	if (mensagens.length > 1) {
		rotacao = setInterval(mostrar, TROCA_STATUS_MS);
		rotacao.unref?.();
	}
}

function aplicarConfig(client, config) {
	definirConfig(config);
	aplicarStatus(client, config);
}

module.exports = {
	aplicarConfig,
	definirConfig,
	aplicarStatus,
	fuso: () => atual.fuso,
	apagarComando: () => atual.apagarComando,
	slashAtivo: () => atual.slashAtivo,
};
