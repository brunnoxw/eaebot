const { ChannelType, OverwriteType, PermissionFlagsBits, Events } = require("discord.js");

const TIPOS_PROTEGIDOS = new Set([
	ChannelType.GuildText,
	ChannelType.GuildVoice,
	ChannelType.GuildCategory,
	ChannelType.GuildAnnouncement,
	ChannelType.GuildStageVoice,
	ChannelType.GuildForum,
	ChannelType.GuildMedia,
]);

const snapCargos = new Map();
const snapCanais = new Map();
const remapeados = new Map();
const filas = new Map();
const estado = { pronto: false, carregadoEm: null };
let carregando = null;

const guildAlvo = (guild) => !!guild && guild.id === process.env.ID_SERVIDOR;

function emFila(chave, fn) {
	const anterior = filas.get(chave) || Promise.resolve();
	const proxima = anterior.catch(() => {}).then(fn);
	filas.set(chave, proxima);
	proxima
		.catch((erro) => console.error(`[SNAPSHOT] Erro na fila ${chave}:`, erro))
		.finally(() => {
			if (filas.get(chave) === proxima) filas.delete(chave);
		});
	return proxima;
}

function fotoCargo(role, membros) {
	return {
		id: role.id,
		nome: role.name,
		cores: [
			role.colors?.primaryColor ?? role.color ?? 0,
			role.colors?.secondaryColor ?? null,
			role.colors?.tertiaryColor ?? null,
		],
		hoist: !!role.hoist,
		mencionavel: !!role.mentionable,
		permissoes: role.permissions.bitfield.toString(),
		emoji: role.unicodeEmoji ?? null,
		posicao: role.position,
		gerenciado: !!role.managed,
		membros: membros || new Set(role.members.keys()),
	};
}

const CAMPOS_CARGO = ["nome", "cores", "hoist", "mencionavel", "permissoes", "emoji"];

function lerOverwrites(canal) {
	return [...(canal.permissionOverwrites?.cache.values() || [])]
		.map((o) => ({
			id: o.id,
			tipo: o.type,
			allow: o.allow.bitfield.toString(),
			deny: o.deny.bitfield.toString(),
		}))
		.sort((a, b) => a.id.localeCompare(b.id));
}

function fotoCanal(canal) {
	return {
		id: canal.id,
		nome: canal.name,
		tipo: canal.type,
		parentId: canal.parentId ?? null,
		posicao: canal.rawPosition ?? canal.position ?? 0,
		topico: canal.topic ?? null,
		nsfw: !!canal.nsfw,
		slowmode: canal.rateLimitPerUser ?? 0,
		bitrate: canal.bitrate ?? null,
		limite: canal.userLimit ?? null,
		regiao: canal.rtcRegion ?? null,
		qualidade: canal.videoQualityMode ?? null,
		arquivamento: canal.defaultAutoArchiveDuration ?? null,
		overwrites: lerOverwrites(canal),
	};
}

const CAMPOS_CANAL = {
	nome: "name",
	topico: "topic",
	nsfw: "nsfw",
	slowmode: "rateLimitPerUser",
	bitrate: "bitrate",
	limite: "userLimit",
	regiao: "rtcRegion",
	qualidade: "videoQualityMode",
};

const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const protegivel = (canal) => !!canal && !canal.isThread?.() && TIPOS_PROTEGIDOS.has(canal.type);

function overwritesValidas(guild, lista) {
	return lista
		.map((o) => ({ ...o, id: remapeados.get(o.id) || o.id }))
		.filter((o) => o.tipo === OverwriteType.Member || guild.roles.cache.has(o.id))
		.sort((a, b) => a.id.localeCompare(b.id));
}

const overwritesExistentes = (guild, lista) =>
	lista.filter((o) => o.tipo === OverwriteType.Member || guild.roles.cache.has(o.id));

const chaveOverwrites = (lista) => lista.map((o) => `${o.id}:${o.tipo}:${o.allow}:${o.deny}`).join("|");
const paraDiscord = (lista) =>
	lista.map((o) => ({ id: o.id, type: o.tipo, allow: BigInt(o.allow), deny: BigInt(o.deny) }));

function mascaraPermissoes(guild, bits) {
	const me = guild.members.me;
	const valor = BigInt(bits);
	if (!me || me.permissions.has(PermissionFlagsBits.Administrator)) return valor;
	return valor & me.permissions.bitfield;
}

function opcoesCargo(guild, snap) {
	const cores = guild.features.includes("ENHANCED_ROLE_COLORS")
		? { primaryColor: snap.cores[0] || 0, secondaryColor: snap.cores[1] ?? null, tertiaryColor: snap.cores[2] ?? null }
		: { primaryColor: snap.cores[0] || 0, secondaryColor: null, tertiaryColor: null };
	const opcoes = {
		name: snap.nome,
		colors: cores,
		hoist: snap.hoist,
		mentionable: snap.mencionavel,
		permissions: mascaraPermissoes(guild, snap.permissoes),
	};
	if (guild.features.includes("ROLE_ICONS")) opcoes.unicodeEmoji = snap.emoji;
	return opcoes;
}

async function carregarSnapshot(guild) {
	await guild.members.fetch().catch((erro) => {
		console.error("[SNAPSHOT] Não deu para buscar todos os membros:", erro.message);
	});
	snapCargos.clear();
	snapCanais.clear();
	for (const role of guild.roles.cache.values()) snapCargos.set(role.id, fotoCargo(role));
	for (const canal of guild.channels.cache.values()) {
		if (protegivel(canal)) snapCanais.set(canal.id, fotoCanal(canal));
	}
	estado.pronto = true;
	estado.carregadoEm = new Date();
	console.log(`[SNAPSHOT] Pronto: ${snapCargos.size} cargos e ${snapCanais.size} canais.`);
}

function aoAtualizarMembro(_old, membro) {
	if (!estado.pronto || !guildAlvo(membro.guild)) return;
	for (const [id, snap] of snapCargos) {
		if (!membro.guild.roles.cache.has(id)) continue;
		if (membro.roles.cache.has(id)) snap.membros.add(membro.id);
		else snap.membros.delete(membro.id);
	}
}

function garantirSnapshot(client, guild) {
	if (!carregando) {
		client.on(Events.GuildMemberUpdate, (o, n) => {
			try {
				aoAtualizarMembro(o, n);
			} catch (erro) {
				console.error("[SNAPSHOT] Erro ao atualizar membro:", erro);
			}
		});
		client.on(Events.GuildMemberRemove, (membro) => {
			if (!guildAlvo(membro.guild)) return;
			for (const snap of snapCargos.values()) snap.membros.delete(membro.id);
		});
		carregando = carregarSnapshot(guild).catch((erro) =>
			console.error("[SNAPSHOT] Erro ao montar o snapshot:", erro)
		);
	}
	return carregando;
}

function resumoSnapshot() {
	let categorias = 0;
	let overwrites = 0;
	for (const c of snapCanais.values()) {
		if (c.tipo === ChannelType.GuildCategory) categorias++;
		overwrites += c.overwrites.length;
	}
	return {
		pronto: estado.pronto,
		carregado_em: estado.carregadoEm,
		cargos: snapCargos.size,
		canais: snapCanais.size - categorias,
		categorias,
		overwrites,
	};
}

module.exports = {
	TIPOS_PROTEGIDOS,
	CAMPOS_CARGO,
	CAMPOS_CANAL,
	snapCargos,
	snapCanais,
	remapeados,
	estado,
	guildAlvo,
	emFila,
	fotoCargo,
	fotoCanal,
	lerOverwrites,
	igual,
	protegivel,
	overwritesValidas,
	overwritesExistentes,
	chaveOverwrites,
	paraDiscord,
	mascaraPermissoes,
	opcoesCargo,
	carregarSnapshot,
	garantirSnapshot,
	resumoSnapshot,
};
