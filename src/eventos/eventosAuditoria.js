const Visual = require("../utils/auditoriaVisual");
const { PADRAO_REGISTRO } = Visual;
const textoBot = require("../utils/textos").registrar("Auditoria", {
	auditoria__registro: PADRAO_REGISTRO,
	auditoria__vazio: "-# Nenhum registro encontrado.",
	auditoria__sem_permissao_bot: "{emoji:erro} Preciso da permissão **Ver registro de auditoria**.",
});

const { Events, MessageFlags, PermissionFlagsBits } = require("discord.js");
const H = require("../utils/historicoAuditoria");
const V2 = require("../utils/mensagensV2");
const { resposta } = require("../utils/respostas");

const MAX_PECAS = 40;
const contarPecas = (v) => (Array.isArray(v) ? v.reduce((n, c) => n + 1 + contarPecas(c.components) + (c.accessory ? 1 : 0), 0) : 0);
const FILTROS = ["todos", "fez", "sofreu"];

async function tela(guild, userID, filtro = "todos", categoria = "todas", pagina = 0, periodo = "90") {
	const user = await guild.client.users.fetch(userID).catch(() => null);
	const member = guild.members.cache.get(userID) || (await guild.members.fetch(userID).catch(() => null));
	const dias = Number(periodo);
	const [r, resumo] = await Promise.all([H.consultar(guild.id, userID, filtro, categoria, pagina, dias), H.resumoPunicoes(guild.id, userID, dias)]);
	const id = (f, c, p, origem, d = periodo) => `aud:${f}:${c}:${userID}:${p}:${origem}:${d}`;
	const acoes = Object.fromEntries(FILTROS.map((f) => [f, { customId: id(f, categoria, 0, "f"), style: f === filtro ? 1 : undefined }]));
	if (r.paginas > 1) {
		acoes.anterior = { customId: id(filtro, categoria, r.pagina - 1, "a"), disabled: r.pagina === 0 };
		acoes.pagina = { customId: id(filtro, categoria, r.pagina, "n"), disabled: true };
		acoes.proxima = { customId: id(filtro, categoria, r.pagina + 1, "p"), disabled: r.pagina >= r.paginas - 1 };
	}
	const [nomes, { tipos, foto }] = await Promise.all([Visual.carregarNomes(guild, r.registros), Visual.configVisual(guild.id)]);
	const formato = Visual.formatoDiscord(nomes);
	const textos = r.registros.map((x) => Visual.montarRegistro((vars) => textoBot("auditoria__registro", vars), Visual.varsRegistro(x, formato, tipos)));
	const comFoto = r.registros.map((x, i) => ({ texto: textos[i], foto: foto === "nenhuma" ? "" : nomes.pessoas.get(foto === "alvo" ? x.alvoID : x.executorID)?.avatar || "" }));
	const vars = { ...V2.varsUsuario(user, member), usuario: `<@${userID}>`, resumo, total: String(r.total), pagina: String(r.pagina + 1), paginas: String(r.paginas) };
	const montar = (registros) =>
		resposta("auditoria", vars, {
			guild,
			acoes,
			selects: {
				categoria: { customId: id(filtro, "menu", 0, "s"), options: H.CATEGORIAS.map((c) => ({ ...c, default: c.value === categoria })) },
				periodo: { customId: id(filtro, categoria, 0, "d", "menu"), options: H.PERIODOS.map((p) => ({ ...p, default: p.value === periodo })) },
			},
			blocos: { registros: registros.length ? registros : [textoBot("auditoria__vazio")] },
		});
	const pronta = await montar(comFoto);
	return contarPecas(pronta.components) > MAX_PECAS ? montar(textos) : pronta;
}

async function abrir(interaction, userID, { filtro = "todos", categoria = "todas", periodo = "90" } = {}) {
	const { guild } = interaction;
	if (!guild.members.me.permissions.has(PermissionFlagsBits.ViewAuditLog)) {
		return interaction.reply({ content: textoBot("auditoria__sem_permissao_bot"), flags: MessageFlags.Ephemeral });
	}
	await interaction.deferReply({ flags: MessageFlags.Ephemeral });
	await H.atualizar(guild, userID);
	return interaction.editReply(await tela(guild, userID, filtro, categoria, 0, periodo));
}

async function aoInteragir(interaction) {
	if (!interaction.customId?.startsWith("aud:") || !interaction.inGuild()) return;
	const [, filtro, categoria, userID, pagina, , periodo] = interaction.customId.split(":");
	const escolha = interaction.isStringSelectMenu() ? interaction.values[0] : null;
	const cat = categoria === "menu" ? escolha : categoria;
	const per = periodo === "menu" ? escolha : periodo;
	await interaction.deferUpdate();
	return interaction.editReply(
		await tela(interaction.guild, userID, FILTROS.includes(filtro) ? filtro : "todos", cat, Number(pagina) || 0, H.PERIODOS.some((p) => p.value === per) ? per : "90")
	);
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
		const log = (e) => console.error("[AUDITORIA]", e.message);
		client.on(Events.InteractionCreate, (i) => aoInteragir(i).catch(log));
		client.on(Events.MessageDelete, (m) => H.registrarApagada(m));
		client.on(Events.MessageBulkDelete, (lista, canal) => H.registrarApagadasEmMassa(lista, canal).catch(log));
		H.sincronizar(client.guilds.cache.get(process.env.ID_SERVIDOR)).catch(log);
	},
};
