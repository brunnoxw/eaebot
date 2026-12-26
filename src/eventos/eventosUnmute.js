const textoBot = require("../utils/textos").registrar("Unmute", {
	eventosunmute__desligado: "{emoji:erro} O sistema de unmute está desligado.",
	eventosunmute__fora_da_call: "{emoji:info} Entre em uma call e clique de novo: o Discord só deixa tirar o mute de quem está em call.",
	eventosunmute__nao_mutado: "{emoji:info} Você não está mutado no servidor.",
	eventosunmute__sem_permissao: "{emoji:lock} Você não pode usar o unmute.",
	eventosunmute__espera: "{emoji:relogio} Você já usou o unmute. Dá para usar de novo {quando}.",
	eventosunmute__pronto: "{emoji:certo} Pronto, você foi desmutado.",
	eventosunmute__falhou: "{emoji:erro} Não consegui tirar o seu mute. Avise a staff.",
});

const { Events, MessageFlags, PermissionFlagsBits: P } = require("discord.js");
const { unmuteconfig, unmuteuso } = require("../database/models/unmute");
const { containerLog, payloadV2 } = require("../utils/componentesV2");
const { corLog } = require("../utils/coresLog");
const { duracao } = require("../utils/tempoAvisos");
const cache = require("../utils/cache");
const V2 = require("../utils/mensagensV2");
const { publicarPainel } = require("../utils/painelFixo");

const { T, CONTAINER, SEP, ROW, BTN } = V2.montar;
const BOTAO = "unmute:usar";
const MINUTO_MS = 60 * 1000;
const TTL_CONFIG_MS = 60 * 1000;
const INTERVALO_DM_MS = 60 * 1000;

const DEFS = {
	painel: {
		nome: "Mensagem de unmute",
		descricao: "Mensagem fixa com o botão que tira o mute de quem clicar.",
		acoes: { unmute: "Tirar o mute" },
		selects: {},
		placeholders: [
			["tempo", "Tempo de espera entre um uso e outro", "10 minutos"],
			["canal_voz", "Call de unmute (menção)", "<#1>"],
			...V2.P_SERVIDOR,
		],
		padrao: [
			CONTAINER([
				T("## Unmute\nFoi mutado no servidor? Entre em uma call e clique no botão para tirar o mute."),
				T("-# Tempo de espera entre um uso e outro: {tempo}."),
				SEP(),
				ROW(BTN(2, "Tirar mute", null, "unmute")),
			]),
		],
	},
};

let salvo = null;
async function obterConfig(guildID) {
	if (salvo?.guildID === guildID && salvo.expira > Date.now()) return salvo.config;
	const novo = { guildID, expira: Date.now() + TTL_CONFIG_MS, config: null };
	novo.config = await unmuteconfig.findOne({ guildID }).lean();
	salvo = novo;
	return novo.config;
}
const invalidar = () => {
	salvo = null;
};

const filas = new Map();
function emFila(chave, fn) {
	const proxima = (filas.get(chave) || Promise.resolve()).catch(() => {}).then(fn);
	filas.set(chave, proxima);
	const limpar = () => {
		if (filas.get(chave) === proxima) filas.delete(chave);
	};
	proxima.then(limpar, limpar);
	return proxima;
}

const tempoDeEspera = (cfg) => (cfg.cooldown_minutos > 0 ? duracao(cfg.cooldown_minutos) : "sem espera");

function podeUsar(cfg, membro) {
	const tem = (id) => membro.roles.cache.has(id);
	if (cfg.cargos_bloqueados?.some(tem)) return false;
	return !cfg.cargos_permitidos?.length || cfg.cargos_permitidos.some(tem);
}

async function desmutar(cfg, membro, agora = Date.now()) {
	const { voice, guild } = membro;
	if (!voice?.channelId) return { status: "fora_da_call" };
	const mudar = {};
	if (voice.serverMute) mudar.mute = false;
	if (voice.serverDeaf && cfg.remover_ensurdecido !== false) mudar.deaf = false;
	if (!Object.keys(mudar).length) return { status: "nao_mutado" };
	if (!podeUsar(cfg, membro)) return { status: "sem_permissao" };

	const chave = { guildID: guild.id, userID: membro.id };
	const uso = await unmuteuso.findOne(chave).lean();
	const ultimo = uso?.ultimo ? new Date(uso.ultimo).getTime() : 0;
	const libera = ultimo + (cfg.cooldown_minutos || 0) * MINUTO_MS;
	if (libera > agora) return { status: "espera", quando: `<t:${Math.ceil(libera / 1000)}:R>` };

	await unmuteuso.updateOne(chave, { $set: { ultimo: new Date(agora) } }, { upsert: true });
	try {
		await membro.edit({ ...mudar, reason: "[Unmute] Usou o sistema de unmute" });
	} catch (erro) {
		console.error("[UNMUTE] Erro ao tirar o mute:", erro.message);
		await unmuteuso.updateOne(chave, { $set: { ultimo: uso?.ultimo ?? null } }).catch(() => {});
		return { status: "falhou" };
	}
	return { status: "pronto" };
}

const usar = (cfg, membro) => emFila(membro.id, () => desmutar(cfg, membro));

const mensagem = (r) => ({
	components: [{ type: 17, components: [T(textoBot(`eventosunmute__${r.status}`, { quando: r.quando }))] }],
	flags: MessageFlags.IsComponentsV2,
	allowedMentions: { parse: [] },
});

async function enviarLog(guild, cfg, membro, canalID, origem) {
	const canal = guild.channels.cache.get(cfg.canal_logs);
	if (!canal?.isTextBased()) return;
	const container = containerLog({
		cor: corLog("entrada"),
		titulo: "Unmute usado",
		campos: [
			{ nome: "Quem usou:", valor: `<@${membro.id}>\n\`${membro.user.username}\`` },
			{ nome: "Call:", valor: `<#${canalID}>` },
			{ nome: "Como:", valor: origem },
		],
		rodape: guild.name,
		timestamp: true,
	});
	await canal.send(payloadV2(container)).catch(() => {});
}

async function aoClicar(interaction) {
	if (!interaction.isButton() || interaction.customId !== BOTAO) return;
	if (interaction.guildId !== process.env.ID_SERVIDOR) return;
	await interaction.deferReply({ flags: MessageFlags.Ephemeral });
	let r = { status: "falhou" };
	try {
		const { guild } = interaction;
		const cfg = await obterConfig(guild.id);
		if (!cfg?.ativo) r = { status: "desligado" };
		else {
			const membro = await guild.members.fetch(interaction.user.id);
			const canalID = membro.voice.channelId;
			r = await usar(cfg, membro);
			if (r.status === "pronto") enviarLog(guild, cfg, membro, canalID, "Botão");
		}
	} catch (erro) {
		console.error("[UNMUTE] Erro no botão:", erro);
	}
	await interaction.editReply(mensagem(r));
}

const ultimaDM = new Map();
async function avisarDM(membro, r, agora = Date.now()) {
	for (const [id, em] of ultimaDM) if (agora - em >= INTERVALO_DM_MS) ultimaDM.delete(id);
	if (r.status !== "pronto") {
		if (ultimaDM.has(membro.id)) return;
		ultimaDM.set(membro.id, agora);
	}
	await membro.send(mensagem(r)).catch(() => {});
}

async function aoMudarVoz(antes, depois) {
	if (!depois.channelId || depois.channelId === antes.channelId) return;
	if (depois.guild.id !== process.env.ID_SERVIDOR) return;
	const cfg = await obterConfig(depois.guild.id);
	if (!cfg?.ativo || depois.channelId !== cfg.canal_voz) return;
	const membro = depois.member || (await depois.guild.members.fetch(depois.id));
	if (membro.user.bot) return;

	let r = { status: "falhou" };
	try {
		r = await usar(cfg, membro);
	} catch (erro) {
		console.error("[UNMUTE] Erro na call:", erro);
	}
	if (membro.voice.channelId === cfg.canal_voz) {
		await membro.voice.disconnect("[Unmute] Call de unmute").catch((erro) => console.error("[UNMUTE] Erro ao desconectar:", erro.message));
	}
	if (r.status === "pronto") enviarLog(depois.guild, cfg, membro, cfg.canal_voz, "Entrou na call de unmute");
	if (cfg.avisar_dm !== false && r.status !== "fora_da_call") await avisarDM(membro, r);
}

async function publicar(guild) {
	const cfg = await unmuteconfig.findOne({ guildID: guild.id }).lean();
	if (!cfg?.painel?.canal) throw new Error("Escolha o canal da mensagem e salve antes de publicar.");
	const tpl = V2.escolher(cfg.painel.mensagem, DEFS.painel.padrao, DEFS.painel);
	const vars = {
		...V2.varsServidor(guild, await cache.getEmbedColor()),
		tempo: tempoDeEspera(cfg),
		canal_voz: cfg.canal_voz ? `<#${cfg.canal_voz}>` : "",
	};
	const msg = await publicarPainel(guild, cfg.painel, V2.payload(tpl, vars, { acoes: { unmute: { customId: BOTAO } } }));
	await unmuteconfig.updateOne({ guildID: guild.id }, { $set: { "painel.message_id": msg.id } });
	return msg;
}

function pendencia(cfg, guild) {
	if (!cfg?.painel?.canal && !cfg?.canal_voz) return "Escolha o canal da mensagem ou a call de unmute.";
	const eu = guild.members.me;
	const faltam = (perms, lista) => lista.filter(([p]) => !perms?.has(p)).map(([, nome]) => nome);
	const servidor = faltam(eu?.permissions, [
		[P.MuteMembers, "Silenciar membros"],
		...(cfg.remover_ensurdecido !== false ? [[P.DeafenMembers, "Ensurdecer membros"]] : []),
	]);
	if (servidor.length) return `O bot precisa da permissão ${servidor.join(" e ")} no servidor.`;
	const call = cfg.canal_voz && guild.channels.cache.get(cfg.canal_voz);
	if (cfg.canal_voz && !call) return "A call de unmute foi apagada. Escolha outra.";
	if (call) {
		const naCall = faltam(call.permissionsFor(eu), [
			[P.ViewChannel, "Ver canal"],
			[P.Connect, "Conectar"],
			[P.MuteMembers, "Silenciar membros"],
			[P.MoveMembers, "Mover membros"],
		]);
		if (naCall.length) return `O bot não tem em ${call.name}: ${naCall.join(", ")}.`;
	}
	return null;
}

let iniciado = false;
module.exports = {
	name: Events.ClientReady,
	once: true,
	DEFS,
	BOTAO,
	desmutar,
	aoClicar,
	aoMudarVoz,
	publicar,
	pendencia,
	invalidar,
	async execute(client) {
		if (iniciado) return;
		iniciado = true;
		const log = (erro) => console.error("[UNMUTE]", erro);
		client.on(Events.InteractionCreate, (i) => aoClicar(i).catch(log));
		client.on(Events.VoiceStateUpdate, (a, d) => aoMudarVoz(a, d).catch(log));
	},
};
