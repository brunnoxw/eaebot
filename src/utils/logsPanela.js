const servidor = require("../database/models/servidor");
const { containerLog, payloadV2 } = require("./componentesV2");
const { corLog } = require("./coresLog");

const NOMES = { admin: "Admin", primeira_dama: "Primeira Dama", pd_posse: "PD Posse", anti_ban: "Anti-Ban" };
const TIPOS = {
	cargo_adicionado: { titulo: "Cargo Especial Adicionado", texto: "foi dado pela cúpula.", cor: "adicionou" },
	cargo_removido: { titulo: "Cargo Especial Removido", texto: "foi tirado pela cúpula.", cor: "removeu" },
	cargo_readicionado: { titulo: "Cargo Especial Devolvido", texto: "foi tirado na mão, e o bot devolveu.", cor: "adicionou" },
	cargo_autor_saiu: { titulo: "Cargo Especial Removido", texto: "saiu junto, porque quem deu não está mais no servidor.", cor: "removeu" },
	cargo_nao_autorizado: { titulo: "Cargo Especial Não Autorizado", texto: "foi dado na mão, fora da cúpula, e o bot tirou.", cor: "removeu" },
};

async function enviarLogPanela(guild, { tipo, executor, membro, roleID, tipoPanela }) {
	try {
		const doc = await servidor.findOne({ guildID: guild.id }).lean();
		const canal = guild.channels.cache.get(doc?.protecao?.logs_panela);
		if (!canal?.isTextBased()) return;
		const { titulo, texto, cor } = TIPOS[tipo];
		const container = containerLog({
			cor: corLog(cor),
			titulo,
			descricao: `O cargo <@&${roleID}> ${texto}`,
			campos: [
				{ nome: tipo === "cargo_autor_saiu" ? "Quem tinha dado:" : "Quem fez:", valor: executor ? `<@${executor.id}>` : "Não identificado (visto na conferência automática)" },
				{ nome: "Membro:", valor: `<@${membro.id}>` },
				{ nome: "Tipo:", valor: NOMES[tipoPanela] || tipoPanela },
			],
			thumbnail: membro.displayAvatarURL?.({ size: 256 }),
			rodape: guild.name,
			timestamp: true,
		});
		await canal.send(payloadV2(container));
	} catch (erro) {
		console.error("[Panela] Erro ao enviar log:", erro.message);
	}
}

module.exports = { enviarLogPanela };
