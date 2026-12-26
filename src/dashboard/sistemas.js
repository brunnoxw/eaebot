const Servidor = require("../database/models/servidor");
const AutoRole = require("../database/models/autorole");
const Whitelist = require("../database/models/whitelist");
const Vip = require("../database/models/vips");
const { banconfig } = require("../database/models/banconfig");
const { kickconfig } = require("../database/models/kickconfig");
const { blacklistconfig } = require("../database/models/blacklistconfig");
const { boasvindas } = require("../database/models/boasvindas");
const { callcontrolconfig } = require("../database/models/callcontrolconfig");
const { callsautomaticasconfig } = require("../database/models/callsautomaticasconfig");
const { contadorconfig } = require("../database/models/contadorconfig");
const { antinukeconfig } = require("../database/models/antinukeconfig");
const { configPanela } = require("../database/models/panela");
const { InstagramConfig } = require("../database/models/instagram");
const { migrecconfig } = require("../database/models/migrec");
const { moderacaoconfig } = require("../database/models/moderacaoconfig");
const { movchatconfig } = require("../database/models/movchat");
const { primeiradamaconfig } = require("../database/models/primeiradama");
const { protecaocargosconfig } = require("../database/models/protecaocargosconfig");
const { tellonymconfig } = require("../database/models/tellonym");
const { tempocallconfig } = require("../database/models/tempocall");
const { ticketconfig } = require("../database/models/tickets");
const { unmuteconfig } = require("../database/models/unmute");

const valorEm = (obj, caminho) => caminho.split(".").reduce((o, k) => o?.[k], obj);
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

const SISTEMAS = [
	{ id: "protecao_servidor", perm: ["protecao_servidor"], nome: "Proteção do Servidor", grupo: "Proteção", href: "/dashboard/protecao/protecaoservidor", modelo: Servidor, campo: "protecao.ativo" },
	{
		id: "antinuke",
		perm: ["antinuke_ver", "antinuke_configurar"],
		editar: "antinuke_configurar",
		nome: "Anti-Nuke",
		grupo: "Proteção",
		href: "/dashboard/protecao/antinuke",
		modelo: antinukeconfig,
		campo: "ativo",
		depois: (guild) => require("../utils/antinuke").invalidarConfigAntiNuke(guild.id),
	},
	{ id: "protecao_cargos", perm: ["protecao_cargos"], nome: "Proteção de Cargos", grupo: "Proteção", href: "/dashboard/protecao/protecaocargos", modelo: protecaocargosconfig, campo: "ativo" },
	{ id: "bans", perm: ["bans_blacklists"], nome: "Limite de Bans", grupo: "Moderação", href: "/dashboard/protecao/bans-blacklists", modelo: banconfig, campo: "ativo" },
	{ id: "kicks", perm: ["bans_blacklists"], nome: "Limite de Kicks", grupo: "Moderação", href: "/dashboard/protecao/bans-blacklists", modelo: kickconfig, campo: "ativo" },
	{ id: "blacklist", perm: ["bans_blacklists"], nome: "Blacklist", grupo: "Moderação", href: "/dashboard/protecao/bans-blacklists", modelo: blacklistconfig, campo: "ativo" },
	{
		id: "moderacao",
		perm: ["moderacao"],
		nome: "Moderação Automática",
		grupo: "Moderação",
		href: "/dashboard/servidor/moderacao",
		modelo: moderacaoconfig,
		campo: "ativo",
		padrao: true,
		detalhe: (d) => plural(d?.estatisticas?.dia === new Date().toISOString().slice(0, 10) ? d.estatisticas.acoes || 0 : 0, "ação hoje", "ações hoje"),
		depois: (guild) => require("../utils/moderacao").invalidarConfig(guild.id),
	},
	{
		id: "logs",
		perm: ["logs"],
		nome: "Logs",
		grupo: "Moderação",
		href: "/dashboard/servidor/logs",
		modelo: Servidor,
		ativo: (d) => eventosLog(d).some((e) => e?.ativo),
		detalhe: (d) => `${eventosLog(d).filter((e) => e?.ativo).length} de ${eventosLog(d).length} eventos`,
	},
	{
		id: "boasvindas",
		perm: ["boasvindas"],
		nome: "Boas-vindas",
		grupo: "Membros",
		href: "/dashboard/servidor/boasvindas",
		modelo: boasvindas,
		ativo: (d) => !!(d?.entrada?.ativo || d?.dm?.ativo || d?.saida?.ativo),
		detalhe: (d) => [d?.entrada?.ativo && "entrada", d?.dm?.ativo && "DM", d?.saida?.ativo && "saída"].filter(Boolean).join(", "),
	},
	{ id: "autorole", perm: ["autorole"], nome: "Autorole", grupo: "Membros", href: "/dashboard/servidor/autorole", modelo: AutoRole, campo: "config.ativo" },
	{ id: "whitelist", perm: ["whitelist"], nome: "Verificação", grupo: "Membros", href: "/dashboard/servidor/whitelist", modelo: Whitelist, campo: "configuracoes.ativo" },
	{ id: "contadores", perm: ["contadores"], nome: "Contadores", grupo: "Canais e calls", href: "/dashboard/servidor/contadores", modelo: contadorconfig, campo: "ativo" },
	{
		id: "callcontrol",
		perm: ["callcontrol"],
		nome: "Call Control",
		grupo: "Canais e calls",
		href: "/dashboard/servidor/callcontrol",
		modelo: callcontrolconfig,
		campo: "ativo",
		depois: (guild) => require("../utils/callcontrol").invalidarConfigCallControl(guild.id),
	},
	{
		id: "callsautomaticas",
		perm: ["calls_auto_ver", "calls_auto_configurar", "calls_auto_gerenciar"],
		editar: "calls_auto_configurar",
		nome: "Calls Automáticas",
		grupo: "Canais e calls",
		href: "/dashboard/servidor/callsautomaticas",
		modelo: callsautomaticasconfig,
		campo: "ativo",
		falta: (d) => !d?.nomes?.length && "Adicione pelo menos um nome de call.",
		depois: (guild) => {
			const calls = require("../eventos/eventosCallsAutomaticas");
			calls.invalidarConfig();
			calls.reconciliarTudo(guild).catch(() => {});
		},
	},
	{
		id: "unmute",
		perm: ["unmute"],
		nome: "Unmute",
		grupo: "Canais e calls",
		href: "/dashboard/servidor/unmute",
		modelo: unmuteconfig,
		campo: "ativo",
		falta: (d, guild) => require("../eventos/eventosUnmute").pendencia(d, guild),
		depois: () => require("../eventos/eventosUnmute").invalidar(),
	},
	{
		id: "panela",
		perm: ["panela"],
		nome: "Panela",
		grupo: "Membros",
		href: "/dashboard/servidor/panela",
		modelo: configPanela,
		ativo: (d) => modulosPanela(d) > 0,
		detalhe: (d) => `${modulosPanela(d)} de 4 módulos`,
	},
	{
		id: "tempocall",
		perm: ["tempocall"],
		nome: "Tempo em Call",
		grupo: "Equipe",
		href: "/dashboard/staff/tempocall",
		modelo: tempocallconfig,
		campo: "ativo",
		depois: () => require("../eventos/eventosTempocall").aoSalvarConfig(),
	},
	{
		id: "movchat",
		perm: ["movchat"],
		nome: "Movimentação de Chat",
		grupo: "Equipe",
		href: "/dashboard/staff/movchat",
		modelo: movchatconfig,
		campo: "ativo",
		depois: () => require("../eventos/eventosMovChat").invalidar(),
	},
	{ id: "migracao", perm: ["migracao"], nome: "Migração", grupo: "Equipe", href: "/dashboard/staff/migracao", modelo: migrecconfig, campo: "migracao.ativo" },
	{ id: "recrutamento", perm: ["migracao"], nome: "Recrutamento", grupo: "Equipe", href: "/dashboard/staff/migracao", modelo: migrecconfig, campo: "recrutamento.ativo" },
	{
		id: "tickets",
		perm: ["tickets"],
		nome: "Tickets",
		grupo: "Equipe",
		href: "/dashboard/outros/tickets",
		modelo: ticketconfig,
		campo: "ativo",
		falta: (d) => (!d?.categorias?.length ? "Crie pelo menos uma categoria." : !d.painel?.canal && !d.canal_threads ? "Escolha o canal do painel." : null),
	},
	{ id: "vips", perm: ["vips"], nome: "VIPs", grupo: "Comunidade", href: "/dashboard/outros/vips", modelo: Vip, campo: "configuracoes.ativo" },
	{
		id: "tellonym",
		perm: ["tellonym"],
		nome: "Tellonym",
		grupo: "Comunidade",
		href: "/dashboard/social/tellonym",
		modelo: tellonymconfig,
		campo: "ativo",
		falta: (d) => !d?.canal && "Escolha o canal dos tells.",
	},
	{
		id: "primeiradama",
		perm: ["primeiradama"],
		nome: "Primeira Dama",
		grupo: "Comunidade",
		href: "/dashboard/social/primeiradama",
		modelo: primeiradamaconfig,
		campo: "ativo",
		falta: (d, guild) => {
			const cargo = guild.roles.cache.get(d?.cargo);
			return !cargo ? "Escolha o cargo de Primeira Dama." : !cargo.editable ? `O cargo ${cargo.name} está acima do cargo do bot.` : null;
		},
	},
	{
		id: "instagram",
		perm: ["instagram"],
		nome: "Instagram",
		grupo: "Comunidade",
		href: "/dashboard/social/instagram",
		modelo: InstagramConfig,
		campo: "ativo",
		falta: (d) => !d?.canalInstagram && "Escolha o canal do Instagram.",
	},
];

const eventosLog = (d) => Object.values(d?.protecao?.logs_servidor || {}).flatMap((cat) => (cat && typeof cat === "object" ? Object.values(cat) : []));
const modulosPanela = (d) => ["admin", "primeira_dama", "pd_posse", "anti_ban"].filter((m) => d?.[m]?.ativo).length;
const estaAtivo = (s, doc) => (s.ativo ? s.ativo(doc) : !!(valorEm(doc, s.campo) ?? (!doc && s.padrao)));

async function listar(guild) {
	const docs = new Map();
	for (const s of SISTEMAS) if (!docs.has(s.modelo)) docs.set(s.modelo, s.modelo.findOne({ guildID: guild.id }).lean().exec());
	return Promise.all(
		SISTEMAS.map(async (s) => {
			const doc = await docs.get(s.modelo);
			return { id: s.id, perm: s.perm, editar: s.editar || s.perm[0], nome: s.nome, grupo: s.grupo, href: s.href, alternavel: !!s.campo, ativo: estaAtivo(s, doc), detalhe: s.detalhe?.(doc) || "" };
		})
	);
}

async function alternar(guild, id, ativo) {
	const s = SISTEMAS.find((x) => x.id === id && x.campo);
	if (!s) throw new Error("Esse sistema só pode ser mudado na página dele.");
	const filtro = { guildID: guild.id };
	if (ativo) {
		const motivo = s.falta?.(await s.modelo.findOne(filtro).lean(), guild);
		if (motivo) throw new Error(motivo);
	}
	await s.modelo.findOneAndUpdate(filtro, { $set: { [s.campo]: ativo } }, { upsert: true, setDefaultsOnInsert: true });
	await s.depois?.(guild);
	return s;
}

module.exports = { SISTEMAS, listar, alternar };
