const { Events } = require("discord.js");
const { containerLog } = require("../utils/componentesV2");
const { corLog } = require("../utils/coresLog");
const { enviarLogSeAtivo, verificarLogConfig } = require("./eventosLogs");

const CACHE_MS = 15 * 1000;
const ativos = new Map();

async function logAtiva(client, guildId, caminho) {
	const hit = ativos.get(caminho);
	if (hit && hit.expira > Date.now()) return hit.valor;
	const cfg = await verificarLogConfig(client, guildId, caminho);
	const valor = !!(cfg.ativo && cfg.channelID);
	ativos.set(caminho, { valor, expira: Date.now() + CACHE_MS });
	return valor;
}

const campo = (icone, nome, valor) => ({ nome: `${emoji(icone)} ${nome}`, valor });
const crase = (v) => `\`${String(v || "nenhum").replace(/`/g, "'").slice(0, 200)}\``;

async function registrar(client, guild, caminho, { titulo, cor = "atualizacao", user, campos }) {
	try {
		if (!guild || guild.id !== process.env.ID_SERVIDOR) return;
		if (!(await logAtiva(client, guild.id, caminho))) return;
		const container = containerLog({
			cor: corLog(cor),
			titulo: `${guild.name} - ${titulo}`,
			campos: [
				user ? campo("users", "Membro", `<@${user.id}>${user.username ? `\n\`${user.username}\`` : ""}`) : null,
				...campos,
			].filter(Boolean),
			thumbnail: user?.displayAvatarURL?.({ size: 128 }),
			rodape: guild.name,
			timestamp: true,
		});
		await enviarLogSeAtivo(client, guild, caminho, container);
	} catch (e) {
		console.error(`[LOGS] Erro ao registrar ${caminho}:`, e.message);
	}
}

function mudancasUsuario(antes, depois) {
	const campos = [];
	if (antes.username !== depois.username) campos.push(["Nome de usuário", antes.username, depois.username]);
	if (antes.globalName !== depois.globalName) campos.push(["Nome de exibição", antes.globalName, depois.globalName]);
	const lista = campos.map(([n, a, b]) => campo("info", n, `${crase(a)} → ${crase(b)}`));
	if (antes.avatar !== depois.avatar) lista.push(campo("info", "Avatar", "Avatar alterado"));
	return lista;
}

module.exports = {
	name: Events.ClientReady,
	once: true,
	mudancasUsuario,
	registrarAdvertencia: (client, message, { regra, motivo, aviso, limite }) =>
		registrar(client, message.guild, "moderacao.membro_advertido", {
			titulo: "Membro Advertido",
			cor: "punicao",
			user: message.author,
			campos: [
				campo("protecao", "Regra", regra),
				campo("motivo", "Motivo", motivo),
				campo("warn", "Aviso", `${aviso}/${limite}`),
				campo("channel", "Canal", `<#${message.channelId}>`),
			],
		}),
	async execute(client) {
		client.on(Events.GuildMemberUpdate, (antes, depois) => {
			if (antes.partial) return;
			if (antes.nickname !== depois.nickname) {
				registrar(client, depois.guild, "membros.apelido_alterado", {
					titulo: "Apelido Alterado",
					user: depois.user,
					campos: [campo("info", "Apelido", `${crase(antes.nickname)} → ${crase(depois.nickname)}`)],
				});
			}
			const campos = [];
			if (antes.avatar !== depois.avatar) campos.push(campo("info", "Avatar no servidor", "Avatar alterado"));
			if (!!antes.premiumSince !== !!depois.premiumSince) {
				campos.push(campo("info", "Boost", depois.premiumSince ? "Começou a impulsionar" : "Parou de impulsionar"));
			}
			if (campos.length) {
				registrar(client, depois.guild, "membros.membro_atualizado", { titulo: "Membro Atualizado", user: depois.user, campos });
			}
		});

		client.on(Events.UserUpdate, (antes, depois) => {
			if (antes.partial || depois.bot) return;
			const campos = mudancasUsuario(antes, depois);
			const guild = client.guilds.cache.get(process.env.ID_SERVIDOR);
			if (campos.length && guild?.members.cache.has(depois.id)) {
				registrar(client, guild, "membros.membro_atualizado", { titulo: "Membro Atualizado", user: depois, campos });
			}
		});

		client.on(Events.MessageBulkDelete, (mensagens, canal) => {
			const autores = [...new Set([...mensagens.values()].map((m) => m.author?.id).filter(Boolean))];
			registrar(client, canal.guild, "mensagens.mensagens_em_massa", {
				titulo: "Mensagens em Massa Deletadas",
				cor: "saida",
				campos: [
					campo("channel", "Canal", `<#${canal.id}>`),
					campo("msg", "Quantidade", `${mensagens.size} mensagens`),
					autores.length
						? campo("users", "Autores", autores.slice(0, 15).map((id) => `<@${id}>`).join(", ") + (autores.length > 15 ? ` e mais ${autores.length - 15}` : ""))
						: null,
				],
			});
		});

		client.on("raw", async ({ t, d }) => {
			if (t !== "MESSAGE_REACTION_ADD" && t !== "MESSAGE_REACTION_REMOVE") return;
			const guild = client.guilds.cache.get(d.guild_id);
			if (!guild) return;
			const entrou = t === "MESSAGE_REACTION_ADD";
			const caminho = `mensagens.${entrou ? "reacao_adicionada" : "reacao_removida"}`;
			if (!(await logAtiva(client, guild.id, caminho))) return;
			const user = await client.users.fetch(d.user_id).catch(() => null);
			if (user?.bot) return;
			const reacao = d.emoji.id ? `<${d.emoji.animated ? "a" : ""}:${d.emoji.name}:${d.emoji.id}>` : d.emoji.name;
			registrar(client, guild, caminho, {
				titulo: entrou ? "Reação Adicionada" : "Reação Removida",
				cor: entrou ? "entrada" : "saida",
				user: user || { id: d.user_id },
				campos: [
					campo("info", "Reação", reacao),
					campo("msg", "Mensagem", `https://discord.com/channels/${guild.id}/${d.channel_id}/${d.message_id}`),
				],
			});
		});

		client.on(Events.VoiceStateUpdate, (antes, depois) => {
			const member = depois.member || antes.member;
			if (!member || member.user.bot) return;
			const canalId = depois.channelId || antes.channelId;
			const comparar = (a, b, caminho, inicio, fim) => {
				if (!!a === !!b) return;
				registrar(client, depois.guild, caminho, {
					titulo: b ? inicio : fim,
					cor: b ? "entrada" : "saida",
					user: member.user,
					campos: [campo("voice", "Call", `<#${canalId}>`)],
				});
			};
			comparar(antes.streaming, depois.streaming, "voz.inicio_fim_stream", "Stream Iniciada", "Stream Encerrada");
			comparar(antes.selfVideo, depois.selfVideo, "voz.camera_ligada_desligada", "Câmera Ligada", "Câmera Desligada");
		});
	},
};
