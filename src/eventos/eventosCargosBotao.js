const { Events, ContainerBuilder, MessageFlags } = require("discord.js");
const { corLog } = require("../utils/coresLog");
const { cargoAtribuivel } = require("../utils/gerenciarCargos");
const { PREFIXO, criarVerificador } = require("../utils/cargosBotao");
const { cargosbotao } = require("../database/models/cargosbotao");
require("../utils/functions");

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

const negar = (texto) => ({ tom: "saida", icone: "erro", texto });

async function aplicar(client, interaction) {
	const [, painelId, chave] = interaction.customId.split(":");
	if (!/^[a-f0-9]{24}$/.test(painelId || "")) return negar("Esse botão não é válido.");
	const { guild, user } = interaction;
	const painel = await cargosbotao.findOne({ _id: painelId, guildID: guild.id }).lean();
	const botao = painel?.botoes.find((b) => b.chave === chave);
	if (!botao) return negar("Esse botão não está mais ativo.");

	const cargo = guild.roles.cache.get(botao.cargoID);
	if (!cargo) return negar("O cargo desse botão foi apagado. Avise a staff.");
	const bloqueio = (await criarVerificador(client, guild))(cargo);
	if (bloqueio) {
		console.warn(`[CARGOS-BOTÃO] "${painel.nome}": ${cargo.name} bloqueado (${bloqueio})`);
		return negar("Esse cargo não pode ser pego por botão. Avise a staff.");
	}

	const membro = await guild.members.fetch({ user: user.id, force: true });
	if (membro.pending) return negar("Aceite as regras do servidor antes de pegar cargos.");
	if (await client.database.castigo.exists({ guildID: guild.id, membroID: user.id, finalizado: false })) {
		return negar("Você está de castigo e não pode mexer nos seus cargos.");
	}

	const motivo = `Cargos por botão: ${painel.nome}`;
	if (membro.roles.cache.has(cargo.id)) {
		if (!painel.pode_remover) return { tom: "neutro", icone: "info", texto: `Você já tem <@&${cargo.id}>.` };
		await membro.roles.remove(cargo.id, motivo);
		return { tom: "saida", icone: "certo", texto: `Tirei <@&${cargo.id}> de você.` };
	}

	const blConfig = await client.database.blcargoconfig.findOne({ guildID: guild.id }).lean();
	if (
		blConfig?.ativo &&
		blConfig.cargos_bloqueados?.includes(cargo.id) &&
		(await client.database.blcargo.exists({ guildID: guild.id, membroID: user.id }))
	) {
		return negar("Você está na blacklist desse cargo.");
	}

	await membro.roles.add(cargo.id, motivo);
	let texto = `Você recebeu <@&${cargo.id}>.`;
	if (painel.modo !== "um") return { tom: "entrada", icone: "certo", texto };

	const trocados = [];
	const falhas = [];
	for (const id of new Set(painel.botoes.map((b) => b.cargoID))) {
		if (id === cargo.id || !membro.roles.cache.has(id)) continue;
		if (!cargoAtribuivel(guild.roles.cache.get(id), guild)) continue;
		try {
			await membro.roles.remove(id, motivo);
			trocados.push(id);
		} catch {
			falhas.push(id);
		}
	}
	if (trocados.length) texto += `\nTirei ${trocados.map((id) => `<@&${id}>`).join(", ")} (só um por vez).`;
	if (falhas.length) texto += `\nNão consegui tirar ${falhas.map((id) => `<@&${id}>`).join(", ")}. Avise a staff.`;
	return { tom: "entrada", icone: "certo", texto };
}

module.exports = {
	name: Events.InteractionCreate,
	aplicar,
	async execute(client, interaction) {
		if (!interaction.isButton() || !interaction.customId.startsWith(`${PREFIXO}:`)) return;
		if (interaction.guildId !== process.env.ID_SERVIDOR) return;
		try {
			await interaction.deferReply({ flags: MessageFlags.Ephemeral });
			let r;
			try {
				r = await emFila(interaction.user.id, () => aplicar(client, interaction));
			} catch (erro) {
				console.error("[CARGOS-BOTÃO] Erro ao mudar cargo:", erro);
				r = negar("Não consegui mudar seu cargo agora. Tente de novo ou avise a staff.");
			}
			const container = new ContainerBuilder()
				.setAccentColor(corLog(r.tom))
				.addTextDisplayComponents((t) => t.setContent(`${emoji(r.icone) || ""} ${r.texto}`.trim()));
			await interaction.editReply({
				components: [container],
				flags: MessageFlags.IsComponentsV2,
				allowedMentions: { parse: [] },
			});
		} catch (erro) {
			console.error("[CARGOS-BOTÃO] Erro ao responder o clique:", erro);
		}
	},
};
