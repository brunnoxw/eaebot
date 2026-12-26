const textoBot = require("../utils/textos").registrar("Histórico", {
	historico__registro: "{emoji_tipo} **{tipo}** · {quando}\n{emoji:motivo} {motivo}\n-# {detalhes}",
	historico__vazio: "-# Nenhuma punição encontrada.",
});

const { Events, MessageFlags } = require("discord.js");
const H = require("../utils/historicoPunicoes");
const V2 = require("../utils/mensagensV2");
const { getEmoji } = require("../utils/cache");
const { atualizar } = require("../utils/historicoAuditoria");
const { resposta } = require("../utils/respostas");

const NOMES = { ban: ["Ban", "ban"], castigo: ["Castigo", "relogio"], kick: ["Kick", "block"] };

function textoDoItem(item) {
	const [tipo, emoji] = NOMES[item.tipo];
	const detalhes = [item.executorID ? `por ${H.pessoa(item.executorID)}` : "", item.como, item.situacao].filter(Boolean).join(" · ");
	const motivo = String(item.motivo || "").replace(/`/g, "").replace(/\s+/g, " ").trim().slice(0, 400);
	return textoBot("historico__registro", {
		emoji_tipo: getEmoji(emoji),
		tipo,
		quando: `${H.hora(item.em, "f")} (${H.hora(item.em, "R")})`,
		motivo: motivo && motivo !== "Nenhum motivo fornecido" ? motivo : "Nenhum motivo informado",
		detalhes,
	});
}

async function tela(guild, userID, tipo = "todos", pagina = 0) {
	const [user, member, itens] = await Promise.all([
		guild.client.users.fetch(userID).catch(() => null),
		guild.members.fetch(userID).catch(() => null),
		H.buscar(guild.id, userID),
	]);
	const r = H.paginar(itens, tipo, pagina);
	const id = (p, origem, t = tipo) => `hist:${userID}:${t}:${p}:${origem}`;
	const acoes = {};
	if (r.paginas > 1) {
		acoes.anterior = { customId: id(r.pagina - 1, "a"), disabled: r.pagina === 0 };
		acoes.pagina = { customId: id(r.pagina, "n"), disabled: true };
		acoes.proxima = { customId: id(r.pagina + 1, "p"), disabled: r.pagina >= r.paginas - 1 };
	}
	return resposta(
		"historico",
		{
			usuario_nome: userID,
			usuario_tag: userID,
			usuario_id: userID,
			usuario_avatar: "",
			usuario_criado: "",
			...V2.varsUsuario(user, member),
			usuario: `<@${userID}>`,
			castigos: String(H.contar(itens, "castigo")),
			bans: String(H.contar(itens, "ban")),
			kicks: String(H.contar(itens, "kick")),
			total: String(itens.length),
			pagina: String(r.pagina + 1),
			paginas: String(r.paginas),
		},
		{
			guild,
			acoes,
			selects: itens.length ? { tipo: { customId: id(0, "s", "menu"), options: H.TIPOS.map((t) => ({ ...t, default: t.value === tipo })) } } : {},
			blocos: { registros: r.itens.length ? r.itens.map(textoDoItem) : [textoBot("historico__vazio")] },
		}
	);
}

async function abrir(interaction, userID) {
	await interaction.deferReply({ flags: MessageFlags.Ephemeral });
	await atualizar(interaction.guild, userID);
	return interaction.editReply(await tela(interaction.guild, userID));
}

async function aoInteragir(interaction) {
	if (!interaction.customId?.startsWith("hist:") || !interaction.inGuild()) return;
	const [, userID, tipo, pagina] = interaction.customId.split(":");
	const escolhido = interaction.isStringSelectMenu() ? interaction.values[0] : tipo;
	await interaction.deferUpdate();
	return interaction.editReply(await tela(interaction.guild, userID, H.TIPOS.some((t) => t.value === escolhido) ? escolhido : "todos", Number(pagina) || 0));
}

let iniciado = false;
module.exports = {
	name: Events.ClientReady,
	once: true,
	abrir,
	tela,
	async execute(client) {
		if (iniciado) return;
		iniciado = true;
		client.on(Events.InteractionCreate, (i) => aoInteragir(i).catch((e) => console.error("[HISTÓRICO]", e.message)));
	},
};
