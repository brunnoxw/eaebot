const { OverwriteType, PermissionFlagsBits } = require("discord.js");
const canaltrancado = require("../database/models/canaltrancado");

const FALAR = PermissionFlagsBits.SendMessages;
const STAFF = [PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageGuild, PermissionFlagsBits.ModerateMembers];

function cargosLiberados(canal) {
	const { guild } = canal;
	return [...canal.permissionOverwrites.cache.values()]
		.filter((p) => p.type === OverwriteType.Role && p.id !== guild.id && p.allow.has(FALAR))
		.map((p) => guild.roles.cache.get(p.id))
		.filter((cargo) => cargo && !cargo.managed && !cargo.permissions.any(STAFF))
		.map((cargo) => cargo.id);
}

function estadoDeTodos(canal) {
	const p = canal.permissionOverwrites.cache.get(canal.guild.id);
	if (p?.deny.has(FALAR)) return false;
	return p?.allow.has(FALAR) ? true : null;
}

const estaTrancado = (canal) => estadoDeTodos(canal) === false && !cargosLiberados(canal).length;

async function restaurar(canal, { todos, cargos }, reason) {
	const { guild, permissionOverwrites: permissoes } = canal;
	for (const id of cargos) {
		if (!guild.roles.cache.has(id) || permissoes.cache.get(id)?.deny.has(FALAR)) continue;
		await permissoes.edit(id, { SendMessages: true }, { reason });
	}
	await permissoes.edit(guild.id, { SendMessages: todos }, { reason });
}

async function trancar(canal, reason) {
	if (estaTrancado(canal)) return false;
	const { guild, permissionOverwrites: permissoes } = canal;
	const eu = guild.members.me;
	const antes = { todos: estadoDeTodos(canal), cargos: cargosLiberados(canal) };
	await canaltrancado.findOneAndUpdate({ canalID: canal.id }, { $set: { guildID: guild.id, ...antes, em: new Date() } }, { upsert: true });
	try {
		if (!eu.permissions.has(PermissionFlagsBits.Administrator)) await permissoes.edit(eu.id, { SendMessages: true }, { reason });
		await permissoes.edit(guild.id, { SendMessages: false }, { reason });
		for (const id of antes.cargos) await permissoes.edit(id, { SendMessages: null }, { reason });
	} catch (erro) {
		await restaurar(canal, antes, reason).catch(() => {});
		await canaltrancado.deleteOne({ canalID: canal.id });
		throw erro;
	}
	return true;
}

async function destrancar(canal, reason) {
	const antes = await canaltrancado.findOne({ canalID: canal.id }).lean();
	if (!antes && estadoDeTodos(canal) !== false) return false;
	await restaurar(canal, antes ? { todos: antes.todos ?? null, cargos: antes.cargos || [] } : { todos: null, cargos: [] }, reason);
	if (antes) await canaltrancado.deleteOne({ canalID: canal.id });
	return true;
}

module.exports = { estaTrancado, trancar, destrancar };
