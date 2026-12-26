const ehId = (v) => typeof v === "string" && /^\d{17,20}$/.test(v);

function infoUsuario(user, member) {
	return {
		id: user.id,
		nome: member?.displayName || user.globalName || user.username,
		username: user.username,
		avatar: user.displayAvatarURL({ size: 64 }),
		bot: !!user.bot,
		noServidor: !!member,
	};
}

async function buscarUsuarios(client, guild, termo) {
	const q = String(termo || "").trim().toLowerCase().slice(0, 100);
	if (ehId(q)) {
		const member = guild.members.cache.get(q);
		const user = member?.user || (await client.users.fetch(q).catch(() => null));
		return user ? [infoUsuario(user, member)] : [];
	}
	return guild.members.cache
		.filter((m) =>
			q
				? [m.user.username, m.user.globalName, m.displayName].some((nome) =>
						nome?.toLowerCase().includes(q)
					)
				: m.user.bot
		)
		.sort(
			(a, b) =>
				Number(b.user.bot) - Number(a.user.bot) || a.displayName.localeCompare(b.displayName)
		)
		.first(25)
		.map((m) => infoUsuario(m.user, m));
}

async function infoDosIds(client, guild, ids) {
	return Promise.all(
		(ids || []).map(async (id) => {
			const member = guild.members.cache.get(id);
			const user = member?.user || (await client.users.fetch(id).catch(() => null));
			return user
				? infoUsuario(user, member)
				: { id, nome: id, avatar: null, bot: false, noServidor: false };
		})
	);
}

const limparIds = (lista, max = 100) =>
	[...new Set((Array.isArray(lista) ? lista : []).filter(ehId))].slice(0, max);

module.exports = { ehId, infoUsuario, buscarUsuarios, infoDosIds, limparIds };
