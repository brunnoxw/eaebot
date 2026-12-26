function ehIsentoProtecao(protecao, user) {
	if (!user) return false;
	const bots = protecao?.bots || {};
	if ((bots.usuarios_isentos || []).includes(user.id)) return true;
	if (!bots.isentar_bots || !user.bot) return false;
	if (bots.isentar_todos_bots === false) return (bots.bots_isentos || []).includes(user.id);
	return true;
}

module.exports = { ehIsentoProtecao };
