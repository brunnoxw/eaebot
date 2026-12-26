const { Events, ContainerBuilder, SeparatorSpacingSize, MessageFlags } = require("discord.js");
const { corLog } = require("../utils/coresLog");
const { detectarDesconexao } = require("../utils/desconexoes");
const { mudancaSilencio, detectarSilencio, detectarMovimento } = require("../utils/acoesVoz");
const modelos = require("../database/models/protecaodisconnect");
const { enviarLogSeAtivo } = require("./eventosLogs");
const { ehWhitelistGlobal } = require("../utils/whitelistGlobal");
require("../utils/functions");

const TIPOS = {
	desconectar: {
		titulo: "Proteção de Disconnect",
		fez: "desconectou",
		fazer: "desconectar",
		feito: "Desconectado",
		onde: "da call",
		config: modelos.protecaodisconnectconfig,
		avisos: modelos.protecaodisconnectavisos,
	},
	mover: {
		titulo: "Proteção de Mover",
		fez: "moveu",
		fazer: "mover",
		feito: "Movido",
		onde: "da call",
		config: modelos.protecaomoverconfig,
		avisos: modelos.protecaomoveravisos,
	},
	silenciar: {
		titulo: "Proteção de Silenciar",
		fez: "silenciou",
		fazer: "silenciar",
		feito: "Silenciado",
		onde: "na call",
		config: modelos.protecaosilenciarconfig,
		avisos: modelos.protecaosilenciaravisos,
	},
	ensurdecer: {
		titulo: "Proteção de Ensurdecer",
		fez: "ensurdeceu",
		fazer: "ensurdecer",
		feito: "Ensurdecido",
		onde: "na call",
		config: modelos.protecaoensurdecerconfig,
		avisos: modelos.protecaoensurdeceravisos,
	},
};

const TTL_CONFIG_MS = 60 * 1000;
const MINUTO_MS = 60 * 1000;
const { minutosParaExpirar, duracao } = require("../utils/tempoAvisos");
const cacheConfig = new Map();
const filas = new Map();

const e = (nome) => (typeof emoji === "function" ? emoji(nome) || "" : "");

async function obterConfig(guildID, tipo) {
	const salvo = cacheConfig.get(tipo);
	if (salvo && salvo.expira > Date.now() && salvo.guildID === guildID) return salvo.config;
	const config = await TIPOS[tipo].config.findOne({ guildID }).lean();
	cacheConfig.set(tipo, { config, guildID, expira: Date.now() + TTL_CONFIG_MS });
	return config;
}
function invalidarConfig(tipo) {
	if (tipo) cacheConfig.delete(tipo);
	else cacheConfig.clear();
}

function emFila(chave, fn) {
	const anterior = filas.get(chave) || Promise.resolve();
	const proxima = anterior.catch(() => {}).then(fn);
	filas.set(chave, proxima);
	proxima.finally(() => {
		if (filas.get(chave) === proxima) filas.delete(chave);
	});
	return proxima;
}

async function registrarAviso(guildID, userID, cfg, tipo) {
	const maximo = Math.max(1, Number(cfg.avisos?.maximo) || 1);
	const expiraMin = minutosParaExpirar(cfg.avisos);
	const usarAvisos = cfg.avisos?.ativo !== false;
	const agora = new Date();
	const atual = await TIPOS[tipo].avisos.findOne({ guildID, userID }).lean();
	const expirou = expiraMin > 0 && atual?.ultimo_aviso && agora - new Date(atual.ultimo_aviso) > expiraMin * MINUTO_MS;
	const avisos = !atual || expirou ? 1 : (atual.avisos || 0) + 1;
	const estourou = !usarAvisos || avisos > maximo;
	await TIPOS[tipo].avisos.updateOne(
		{ guildID, userID },
		{
			$set: estourou ? { avisos: 0, ultimo_aviso: agora, ultima_punicao: agora } : { avisos, ultimo_aviso: agora },
			$inc: { total_desconexoes: 1, total_punicoes: estourou ? 1 : 0 },
		},
		{ upsert: true }
	);
	return { avisos, maximo, expiraMin, estourou, usarAvisos };
}

async function tirarCargos(guild, membro, cfg, tipo) {
	const manter = new Set(cfg.cargos_mantidos || []);
	const cargos = membro.roles.cache
		.filter((r) => r.id !== guild.id && !r.managed && r.editable && !manter.has(r.id))
		.map((r) => r.id);
	if (cargos.length === 0) return "Nenhum cargo para tirar";
	try {
		await membro.roles.remove(cargos, `[${TIPOS[tipo].titulo.toUpperCase()}] ${TIPOS[tipo].fez} membros depois dos avisos`);
		return `${cargos.length} cargo(s) removido(s)`;
	} catch (erro) {
		return `Falha ao remover cargos: ${erro.message}`;
	}
}

async function avisarPorDM(executor, guild, alvo, canalNome, r, tipo) {
	const t = TIPOS[tipo];
	const linhas = r.estourou
		? [
				`${e("erro")} Você ${t.fez} ${alvo} ${t.onde} **${canalNome}** em **${guild.name}**${r.usarAvisos ? " de novo" : ""}.`,
				r.usarAvisos
					? `Você passou de **${r.maximo}** ${r.maximo === 1 ? "aviso" : "avisos"} e perdeu seus cargos.`
					: `Não é permitido ${t.fazer} membros na call: você perdeu seus cargos.`,
			]
		: [
				`${e("alerta")} Você ${t.fez} ${alvo} ${t.onde} **${canalNome}** em **${guild.name}**. Isso não é permitido.`,
				r.avisos >= r.maximo
					? `Aviso **${r.avisos}/${r.maximo}**. Este é o seu último aviso: na próxima, você perde seus cargos.`
					: `Aviso **${r.avisos}/${r.maximo}**. Se passar de ${r.maximo} avisos, você perde seus cargos.`,
				...(r.expiraMin > 0 ? [`Os avisos zeram após ${duracao(r.expiraMin)} sem ${t.fazer} ninguém.`] : []),
			];
	const container = new ContainerBuilder()
		.setAccentColor(corLog(r.estourou ? "punicao" : "atualizacao"))
		.addTextDisplayComponents((t) => t.setContent(linhas.map((l) => `-# ${l}`).join("\n")));
	await executor.send({ components: [container], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
}

async function processar(client, oldState, { tipo, canalId, destino, detectar }) {
	const guild = oldState.guild;
	const cfg = await obterConfig(guild.id, tipo);
	if (!cfg?.ativo) return;
	const ignorados = new Set(cfg.canais_ignorados || []);
	for (const id of [canalId, destino].filter(Boolean)) {
		const parentId = guild.channels.cache.get(id)?.parentId;
		if (ignorados.has(id) || (parentId && ignorados.has(parentId))) return;
	}
	const canal = guild.channels.cache.get(canalId);

	const executor = await detectar();
	if (!executor || executor.bot || executor.id === oldState.id) return;
	if (executor.id === client.user.id || executor.id === guild.ownerId) return;
	if (await ehWhitelistGlobal(guild, executor.id, "protecao_disconnect")) return;
	if ((cfg.whitelist?.usuarios || []).includes(executor.id)) return;
	const membro = await guild.members.fetch({ user: executor.id, force: true }).catch(() => null);
	if (!membro || membro.user.bot) return;
	if ((cfg.whitelist?.cargos || []).some((id) => membro.roles.cache.has(id))) return;

	const info = TIPOS[tipo];
	await emFila(`${tipo}:${executor.id}`, async () => {
		const r = await registrarAviso(guild.id, executor.id, cfg, tipo);
		const alvo = `<@${oldState.id}>`;
		const canalNome = canal?.name || "desconhecida";
		const resultado = r.estourou ? await tirarCargos(guild, membro, cfg, tipo) : `Aviso ${r.avisos}/${r.maximo} enviado por DM`;
		await avisarPorDM(membro.user, guild, alvo, canalNome, r, tipo);

		const container = new ContainerBuilder()
			.setAccentColor(corLog(r.estourou ? "punicao" : "atualizacao"))
			.addTextDisplayComponents((t) => t.setContent(`## ${guild.name} - ${info.titulo}`))
			.addSeparatorComponents((s) => s.setSpacing(SeparatorSpacingSize.Small))
			.addTextDisplayComponents((t) =>
				t.setContent(
					[
						`### ${r.estourou ? "Perdeu os cargos" : "Aviso"}`,
						`**${e("staff")} Quem ${info.fez}**\n<@${executor.id}>\n\`${membro.user.username}\``,
						"",
						`**${e("users")} ${info.feito}**\n${alvo}`,
						"",
						`**${e("voice")} Call**\n${canal ? `<#${canal.id}>` : `\`${canalNome}\``}${destino ? ` → <#${destino}>` : ""}`,
						"",
						`**${e("protecao")} Resultado**\n${resultado}`,
					].join("\n")
				)
			)
			.addSeparatorComponents((s) => s.setSpacing(SeparatorSpacingSize.Small))
			.addTextDisplayComponents((t) => t.setContent(`-# <t:${Math.floor(Date.now() / 1000)}:F>`));
		await enviarLogSeAtivo(client, guild, "protecao.desconexao", container).catch(() => {});
	});
}

let iniciado = false;

function acoesDoEvento(oldState, newState) {
	const origem = oldState.channelId;
	const destino = newState.channelId;
	if (!origem) return [];
	if (!destino) return [{ tipo: "desconectar", canalId: origem, detectar: () => detectarDesconexao(oldState) }];
	const acoes = [];
	if (origem !== destino) {
		acoes.push({ tipo: "mover", canalId: origem, destino, detectar: () => detectarMovimento(oldState, destino) });
	}
	for (const [tipo, campo] of [["silenciar", "mute"], ["ensurdecer", "deaf"]]) {
		if (mudancaSilencio(oldState, newState, campo) === true) {
			acoes.push({ tipo, canalId: destino, detectar: () => detectarSilencio(oldState, campo, true) });
		}
	}
	return acoes;
}

module.exports = {
	name: Events.ClientReady,
	once: true,
	TIPOS,
	invalidarConfig,
	minutosParaExpirar,
	async execute(client) {
		if (iniciado) return;
		iniciado = true;
		client.on(Events.VoiceStateUpdate, (oldState, newState) => {
			if (oldState.guild.id !== process.env.ID_SERVIDOR) return;
			if ((newState.member || oldState.member)?.user.bot) return;
			for (const acao of acoesDoEvento(oldState, newState)) {
				processar(client, oldState, acao).catch((erro) => console.error("[PROTEÇÃO-VOZ] Erro:", erro));
			}
		});
	},
};
