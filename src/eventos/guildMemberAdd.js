const { log } = require("../terminal");
const { Events } = require("discord.js");
const { ehWhitelistGlobal } = require("../utils/whitelistGlobal");
module.exports = {
	name: Events.GuildMemberAdd,
	async execute(client, membro) {
		const servidor = await client.database.servidor.findOne({
			guildID: process.env.ID_SERVIDOR,
		});
		if (!servidor) return;
		const db = servidor.protecao;
		if (!db || !db.ativo) return;
		const isento =
			(db.bots?.usuarios_isentos || []).includes(membro.id) ||
			(await ehWhitelistGlobal(membro.guild, membro.id, "protecao_servidor"));
		if (db.bots?.anti_bots_ativado && membro.user.bot && !isento) {
			if (db.bots.acao_bot === "ban") {
				membro.bannable
					? membro.ban({ reason: "[Anti-Bots] Bot detectado." }).catch(() => {})
					: log.aviso(
							"proteção",
							`Não consegui banir o bot: ${membro.user.username}(${membro.user.id})`
						);
			} else if (db.bots.acao_bot === "kick") {
				membro.kickable
					? membro
							.kick({ reason: "[Anti-Bots] Bot detectado." })
							.catch(() => {})
					: log.aviso(
							"proteção",
							`Não consegui expulsar o bot: ${membro.user.username}(${membro.user.id})`
						);
			}
			return;
		}
		if (db.anti_contas_fakes?.ativo && !membro.user.bot && !isento) {
			const agora = Date.now();
			const idadeConta = agora - membro.user.createdTimestamp;
			const diasIdade = idadeConta / (1000 * 60 * 60 * 24);
			if (diasIdade < db.anti_contas_fakes.idade_minima_conta) {
				const razao = `[Anti-Fake] Conta muito nova (${Math.floor(diasIdade)} dias)`;
				if (db.anti_contas_fakes.acao === "ban") {
					membro.bannable
						? await membro.ban({ reason: razao }).catch(() => {})
						: log.aviso(
								"proteção",
								`Não consegui banir conta fake: ${membro.user.username}(${membro.user.id})`
							);
				} else if (db.anti_contas_fakes.acao === "kick") {
					membro.kickable
						? await membro.kick({ reason: razao }).catch(() => {})
						: log.aviso(
								"proteção",
								`Não consegui expulsar conta fake: ${membro.user.username}(${membro.user.id})`
							);
				}
				return;
			}
		}
		const mutados = db.protecao_chat?.anti_spam?.usuarios_mutados || [];
		const dadosMute = mutados.find((a) => a?.id === membro.id);
		if (dadosMute) {
			const { DURACAO_MUTE_MS, removerRegistroMute } = require(
				"../utils/antispam"
			);
			const id_cargo = db.protecao_chat.anti_spam.cargo_mute;
			const cargo_mute = id_cargo
				? membro.guild.roles.cache.get(id_cargo)
				: null;
			const agora = Date.now();
			const duracao = DURACAO_MUTE_MS;
			const tempoPassado = agora - (dadosMute.timestamp || 0);
			const estaEmTimeout =
				(membro.communicationDisabledUntilTimestamp ?? 0) > agora;
			if (tempoPassado >= duracao) {
				await removerRegistroMute(client, membro.guild.id, membro.id).catch(
					() => {}
				);
			} else if (!estaEmTimeout && cargo_mute) {
				try {
					await membro.roles.add(
						cargo_mute,
						"[Anti-Raid] Reaplicado mute persistente."
					);
					log.info(
						"proteção",
						`Reaplicado cargo de mute para ${membro.user.username}(${membro.user.id}), tempo restante: ${((duracao - tempoPassado) / 1000).toFixed(0)} segundos.`
					);
				} catch (e) {
					log.erro(
						"proteção",
						`Erro ao reaplicar mute em ${membro.user.username}(${membro.user.id}): ${e.message}`
					);
				}
			}
		}

		const blacklist = await client.database.blacklist.findOne({
			membroID: membro.id,
			$or: [{ data_removido: null }, { data_removido: { $exists: false } }],
		});

		if (blacklist) {
			const autorBlacklist = await client.users
				.fetch(blacklist.autorID)
				.catch(() => null);
			const nomeAutor = autorBlacklist
				? autorBlacklist.username
				: "Usuário desconhecido";

			const motivo = blacklist.motivo || "Nenhum motivo fornecido";
			const razaoBan = `[Blacklist] Adicionado por ${nomeAutor} | Motivo: ${motivo}`;

			if (membro.bannable) {
				await membro
					.ban({
						reason: razaoBan,
						deleteMessageDays: 7,
					})
					.catch(() => {});
			}
		}
	},
};
