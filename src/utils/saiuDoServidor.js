const MEMBRO_SAIU = 10007;

async function saiuDoServidor(guild, userID) {
	if (guild.members.cache.has(userID)) return false;
	return guild.members.fetch(userID).then(
		() => false,
		(erro) => erro?.code === MEMBRO_SAIU
	);
}

module.exports = { saiuDoServidor };
