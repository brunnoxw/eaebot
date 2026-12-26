const textoBot = require("../../../utils/textos").registrar("Tickets (/ticket)", {
	ticket_slash__use_este_comando_dentro: "{emoji:erro} Use este comando dentro de um ticket aberto.",
	ticket_slash__suporte_pode_fazer_isso: "{emoji:lock} Só o suporte pode fazer isso.",
	ticket_slash__bots_nao: "{emoji:erro} Bots não.",
	ticket_slash__voce_nao_pode_fechar: "{emoji:lock} Você não pode fechar este ticket.",
	ticket_slash__ticket_fechado: "{emoji:certo} Ticket fechado.",
	ticket_slash__suporte_pode_renomear: "{emoji:lock} Só o suporte pode renomear.",
	ticket_slash__assumido: "{emoji:certo} Ticket assumido.",
	ticket_slash__renomeado: "{emoji:certo} Renomeado.",
	ticket_slash__suporte_pode_assumir: "{emoji:lock} Só o suporte pode assumir.",
});

const { ApplicationCommandType, ApplicationCommandOptionType, MessageFlags } = require("discord.js");
const { fecharTicket, alterarMembros, ticketDaThread, ehSuporte, obterConfig, definirAtendente, payloadRanking } = require("../../../eventos/eventosTickets");

const responder = (interaction, texto) =>
	interaction.reply({ content: texto, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });

module.exports = {
	name: "ticket",
	description: "Comandos do ticket atual (use dentro de um ticket)",
	type: ApplicationCommandType.ChatInput,
	userPermissions: [],
	cooldown: 2,
	options: [
		{
			name: "adicionar",
			description: "Adiciona alguém ao ticket",
			type: ApplicationCommandOptionType.Subcommand,
			options: [{ name: "usuario", description: "Quem adicionar", type: ApplicationCommandOptionType.User, required: true }],
		},
		{
			name: "remover",
			description: "Remove alguém do ticket",
			type: ApplicationCommandOptionType.Subcommand,
			options: [{ name: "usuario", description: "Quem remover", type: ApplicationCommandOptionType.User, required: true }],
		},
		{
			name: "fechar",
			description: "Fecha o ticket",
			type: ApplicationCommandOptionType.Subcommand,
			options: [{ name: "motivo", description: "Motivo do fechamento", type: ApplicationCommandOptionType.String, required: false, max_length: 500 }],
		},
		{
			name: "renomear",
			description: "Renomeia o ticket",
			type: ApplicationCommandOptionType.Subcommand,
			options: [{ name: "nome", description: "Novo nome", type: ApplicationCommandOptionType.String, required: true, max_length: 90 }],
		},
		{ name: "assumir", description: "Assume o ticket", type: ApplicationCommandOptionType.Subcommand },
		{
			name: "ranking",
			description: "Mostra quem mais atende (só a equipe)",
			type: ApplicationCommandOptionType.Subcommand,
			options: [
				{
					name: "periodo",
					description: "Período do ranking",
					type: ApplicationCommandOptionType.String,
					required: false,
					choices: [
						{ name: "Últimos 7 dias", value: "semana" },
						{ name: "Últimos 30 dias", value: "mes" },
						{ name: "Desde o início", value: "total" },
					],
				},
			],
		},
	],
	run: async (client, interaction) => {
		const cfg = (await obterConfig(interaction.guild.id)) || {};
		const member = await interaction.guild.members.fetch(interaction.user.id);
		if (interaction.options.getSubcommand() === "ranking") {
			const alvos = [{}, ...(cfg.departamentos || []).map((d) => ({ departamento: d.id })), ...(cfg.categorias || []).map((c) => ({ categoria: c.id }))];
			if (!alvos.some((a) => ehSuporte(cfg, member, a))) return responder(interaction, textoBot("ticket_slash__suporte_pode_fazer_isso"));
			return interaction.reply(await payloadRanking(interaction.guild, interaction.options.getString("periodo")));
		}
		const ticket = await ticketDaThread(interaction.channelId);
		if (!ticket) return responder(interaction, textoBot("ticket_slash__use_este_comando_dentro"));
		const suporte = ehSuporte(cfg, member, ticket);
		const dono = ticket.userID === member.id;
		const sub = interaction.options.getSubcommand();

		if (sub === "adicionar" || sub === "remover") {
			if (!suporte && !(sub === "adicionar" && dono && cfg.dono_pode_adicionar)) return responder(interaction, textoBot("ticket_slash__suporte_pode_fazer_isso"));
			const alvo = interaction.options.getUser("usuario");
			if (alvo.bot) return responder(interaction, textoBot("ticket_slash__bots_nao"));
			const feitos = await alterarMembros(interaction.guild, ticket, [alvo.id], sub === "adicionar" ? "add" : "rem", member.id);
			return responder(interaction, feitos.length ? "Feito." : "Nada mudou (o autor do ticket não pode ser removido).");
		}
		if (sub === "fechar") {
			if (!suporte && !(dono && cfg.dono_pode_fechar !== false)) return responder(interaction, textoBot("ticket_slash__voce_nao_pode_fechar"));
			await interaction.deferReply({ flags: MessageFlags.Ephemeral });
			await fecharTicket(interaction.guild, ticket, member.id, interaction.options.getString("motivo") || "");
			return interaction.editReply({ content: textoBot("ticket_slash__ticket_fechado") }).catch(() => {});
		}
		if (sub === "renomear") {
			if (!suporte) return responder(interaction, textoBot("ticket_slash__suporte_pode_renomear"));
			await interaction.channel.setName(interaction.options.getString("nome")).catch(() => null);
			return responder(interaction, textoBot("ticket_slash__renomeado"));
		}
		if (sub === "assumir") {
			if (!suporte) return responder(interaction, textoBot("ticket_slash__suporte_pode_assumir"));
			await interaction.deferReply({ flags: MessageFlags.Ephemeral });
			await definirAtendente(interaction.guild, ticket, member, member.id);
			return interaction.editReply({ content: textoBot("ticket_slash__assumido") }).catch(() => {});
		}
	},
};
