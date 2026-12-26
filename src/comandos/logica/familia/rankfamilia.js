const { PermissionFlagsBits } = require("discord.js");
module.exports = {
	name: "rankfamilia",
	aliases: ["rankfam", "famrank", "rankingfamilia"],
	description: "Envia o ranking de famílias com atualização automática",
	userPermissions: [PermissionFlagsBits.ManageGuild],
	botPermissions: [],
	category: "Familia",
	cooldown: 10,
	dev: false,
	run: async (client, message, args) => {
	},
};
