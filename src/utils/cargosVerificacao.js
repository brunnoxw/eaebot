const { PermissionFlagsBits } = require("discord.js");

function motivoFalha(guild, cargoId) {
	const cargo = guild.roles.cache.get(cargoId);
	if (!cargo) return `o cargo \`${cargoId}\` não existe mais`;
	if (!guild.members.me?.permissions.has(PermissionFlagsBits.ManageRoles)) return "falta a permissão **Gerenciar cargos** para o bot";
	if (cargo.managed) return `${cargo} é de uma integração e não pode ser dado`;
	if (!cargo.editable) return `${cargo} está acima do cargo do bot; suba o cargo do bot`;
	return null;
}

async function aplicarCargosVerificado(member, cargos) {
	const membros = [...new Set(cargos.membros || [])];
	const falhas = [];
	let dados = 0;
	for (const id of membros) {
		const motivo = motivoFalha(member.guild, id);
		if (motivo) {
			falhas.push(motivo);
			continue;
		}
		try {
			await member.roles.add(id);
			dados++;
		} catch (error) {
			console.error(`[VERIFICAÇÃO] Erro ao dar o cargo ${id}:`, error);
			falhas.push(`<@&${id}>: ${error.message}`);
		}
	}
	if (!membros.length) falhas.push("nenhum cargo de membro verificado foi configurado no painel");
	if (!dados) return { dados, falhas };
	for (const id of cargos.permitidos || []) {
		if (membros.includes(id) || !member.roles.cache.has(id)) continue;
		await member.roles.remove(id).catch((error) => console.error(`[VERIFICAÇÃO] Erro ao remover o cargo ${id}:`, error));
	}
	return { dados, falhas };
}

module.exports = { aplicarCargosVerificado, motivoFalha };
