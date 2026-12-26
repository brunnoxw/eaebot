const { Events } = require("discord.js");
const { registrarEntrada } = require("../utils/auditoria");
const { registrar } = require("../utils/historicoAuditoria");

module.exports = {
	name: Events.GuildAuditLogEntryCreate,
	execute(_client, entry, guild) {
		registrarEntrada(entry, guild);
		registrar(entry, guild);
	},
};
