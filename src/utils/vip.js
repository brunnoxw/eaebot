const Vip = require("../database/models/vips");
const UserVip = require("../database/models/uservip");
const { containerLog, payloadV2 } = require("./componentesV2");
const { corLog } = require("./coresLog");
const { marcarAcaoBot } = require("./antinuke");

const DIA = 24 * 3600_000;

const configDe = (guildID) => Vip.findOne({ guildID }).lean();
const tipoPorNomeOuId = (cfg, ref) => (cfg?.tiposVip || []).find((t) => t.nome === ref || String(t._id) === String(ref)) || null;

async function log(guild, cfg, titulo, acao, campos) {
	const canal = guild.channels.cache.get(cfg?.configuracoes?.canalLogs);
	if (!canal?.isTextBased()) return;
	await canal.send(payloadV2(containerLog({ cor: corLog(acao), titulo, campos, rodape: guild.name, timestamp: true }))).catch(() => {});
}

async function dm(member, chave, vars) {
	if (!member) return;
	const { resposta } = require("./respostas");
	const V2 = require("./mensagensV2");
	const payload = await resposta(chave, { ...V2.varsUsuario(member.user, member), ...vars }, { guild: member.guild, mencoes: { parse: [] } });
	await member.send(payload).catch(() => {});
}

const ts = (d) => `<t:${Math.floor(new Date(d).getTime() / 1000)}:f>`;

function cargosDoTipo(guild, tipo) {
	return [tipo?.atribuirCargo ? tipo.cargoVip : null, tipo?.cargoSeparador].filter((id) => id && guild.roles.cache.get(id)?.editable);
}

async function concederVip(guild, { userId, tipoRef, dias, porId }) {
	const cfg = await configDe(guild.id);
	const tipo = tipoPorNomeOuId(cfg, tipoRef);
	if (!tipo) throw new Error("Tipo de VIP não encontrado.");
	if (tipo.status === "Inativo") throw new Error(`O VIP ${tipo.nome} está desativado.`);
	const qtdDias = Math.max(1, Math.min(3650, Number(dias) || tipo.diasPadrao || 30));
	const member = await guild.members.fetch(userId).catch(() => null);
	if (!member) throw new Error("Usuário não está no servidor.");
	if (await UserVip.exists({ guildID: guild.id, userID: userId, ativo: true })) throw new Error("Usuário já possui VIP ativo. Use renovar.");

	const cargos = cargosDoTipo(guild, tipo);
	for (const id of cargos) await member.roles.add(id, `VIP ${tipo.nome}`).catch(() => {});
	const vip = await UserVip.create({
		userID: userId,
		guildID: guild.id,
		tipoVip: tipo.nome,
		dataInicio: new Date(),
		dataFim: new Date(Date.now() + qtdDias * DIA),
		adicionadoPor: porId,
		ativo: true,
		username: member.user.username,
		avatar: member.displayAvatarURL({ size: 128, extension: "png" }),
		cargosDados: cargos,
	});
	await dm(member, "vip_concedido", {
		tipo: tipo.nome,
		icone: tipo.icone || "💎",
		dias: String(qtdDias),
		expira: ts(vip.dataFim),
		mensagem: cfg?.configuracoes?.mensagemBoasVindas || "Parabéns! Você agora é um membro VIP!",
	});
	await log(guild, cfg, "VIP concedido", "adicionou", [
		{ nome: "Membro:", valor: `<@${userId}>` },
		{ nome: "Tipo:", valor: tipo.nome },
		{ nome: "Duração:", valor: `${qtdDias} dias (até ${ts(vip.dataFim)})` },
		{ nome: "Por:", valor: porId ? `<@${porId}>` : "Sistema" },
	]);
	return vip;
}

async function renovarVip(guild, vip, dias, porId) {
	const cfg = await configDe(guild.id);
	const qtd = Math.max(1, Math.min(3650, Number(dias) || 30));
	const base = Math.max(Date.now(), new Date(vip.dataFim).getTime());
	vip.dataFim = new Date(base + qtd * DIA);
	vip.renovacoes = (vip.renovacoes || 0) + 1;
	vip.avisadoExpiracao = false;
	await vip.save();
	const member = await guild.members.fetch(vip.userID).catch(() => null);
	await dm(member, "vip_renovado", { tipo: vip.tipoVip, dias: String(qtd), expira: ts(vip.dataFim) });
	await log(guild, cfg, "VIP renovado", "editou", [
		{ nome: "Membro:", valor: `<@${vip.userID}>` },
		{ nome: "Tipo:", valor: vip.tipoVip },
		{ nome: "Novo vencimento:", valor: ts(vip.dataFim) },
		{ nome: "Por:", valor: porId ? `<@${porId}>` : "Sistema" },
	]);
	return vip;
}

async function encerrarVip(guild, vip, { motivo = "Expirado", porId = "", expirou = false } = {}) {
	const cfg = await configDe(guild.id);
	const member = await guild.members.fetch(vip.userID).catch(() => null);
	if (vip.call?.id) {
		const canal = guild.channels.cache.get(vip.call.id);
		if (canal) {
			marcarAcaoBot(canal.id);
			await canal.delete(`VIP encerrado: ${motivo}`).catch(() => {});
		}
	}
	if (vip.cargo?.id) {
		const cargo = guild.roles.cache.get(vip.cargo.id);
		if (cargo) {
			marcarAcaoBot(cargo.id);
			await cargo.delete(`VIP encerrado: ${motivo}`).catch(() => {});
		}
	}
	if (member && cfg?.configuracoes?.removerCargoExpirado !== false) {
		const tipo = tipoPorNomeOuId(cfg, vip.tipoVip);
		const cargos = [...new Set([...(vip.cargosDados || []), ...cargosDoTipo(guild, tipo)])];
		for (const id of cargos) if (member.roles.cache.has(id)) await member.roles.remove(id, `VIP encerrado: ${motivo}`).catch(() => {});
	}
	vip.ativo = false;
	vip.motivoRemocao = motivo;
	vip.dataRemocao = new Date();
	vip.removidoPor = porId;
	await vip.save();
	if (expirou) {
		await dm(member, "vip_expirado", {
			tipo: vip.tipoVip,
			mensagem: cfg?.configuracoes?.mensagemExpiracao || "Seu VIP expirou. Obrigado por ter sido um membro VIP!",
		});
	}
	await log(guild, cfg, expirou ? "VIP expirado" : "VIP removido", "removeu", [
		{ nome: "Membro:", valor: `<@${vip.userID}>` },
		{ nome: "Tipo:", valor: vip.tipoVip },
		{ nome: "Motivo:", valor: motivo },
		...(porId ? [{ nome: "Por:", valor: `<@${porId}>` }] : []),
	]);
}

async function verificarVips(guild) {
	const cfg = await configDe(guild.id);
	for (const vip of await UserVip.find({ guildID: guild.id, ativo: true, dataFim: { $lte: new Date() } })) {
		await encerrarVip(guild, vip, { motivo: "Expirado", expirou: true }).catch((e) => console.error("[VIP] Expirar:", e.message));
	}
	const conf = cfg?.configuracoes;
	if (conf?.notificarExpiracao === false) return;
	const dias = Math.max(1, Number(conf?.diasAvisoExpiracao) || 3);
	const limite = new Date(Date.now() + dias * DIA);
	for (const vip of await UserVip.find({ guildID: guild.id, ativo: true, avisadoExpiracao: { $ne: true }, dataFim: { $lte: limite } })) {
		const member = await guild.members.fetch(vip.userID).catch(() => null);
		await dm(member, "vip_expirando", { tipo: vip.tipoVip, expira: `<t:${Math.floor(vip.dataFim.getTime() / 1000)}:R>` });
		vip.avisadoExpiracao = true;
		await vip.save();
	}
}

module.exports = { concederVip, renovarVip, encerrarVip, verificarVips, tipoPorNomeOuId, configDe };
