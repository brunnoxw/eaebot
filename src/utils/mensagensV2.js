const { fuso } = require("./configBot");
const { MessageFlags } = require("discord.js");
const { getEmoji } = require("./cache");

const MAX_BYTES = 24_000;
const TOPO = new Set([17, 10, 12, 14, 1, 9]);
const FILHOS = new Set([10, 12, 14, 1, 9]);

const P_SERVIDOR = [
	["servidor", "Nome do servidor", "Meu Servidor"],
	["servidor_icone", "URL do ícone do servidor", "https://cdn.discordapp.com/icons/1/a.png"],
	["membros", "Total de membros", "1.234"],
	["cor", "Cor padrão do bot (hex)", "#FFFFFF"],
	["data", "Data de agora", "30/11/2026"],
	["hora", "Hora de agora", "21:30"],
];
const P_USUARIO = [
	["usuario", "Menção do usuário", "<@1>"],
	["usuario_nome", "Nome de exibição", "Fulano"],
	["usuario_tag", "Nome de usuário", "fulano"],
	["usuario_id", "ID do usuário", "123456789012345678"],
	["usuario_avatar", "URL do avatar", "https://cdn.discordapp.com/embed/avatars/0.png"],
	["usuario_criado", "Quando a conta foi criada (relativo)", "<t:1700000000:R>"],
];

const fmtNum = (n) => Number(n || 0).toLocaleString("pt-BR");

function varsServidor(guild, cor) {
	const agora = new Date();
	return {
		servidor: guild?.name ?? "",
		servidor_icone: guild?.iconURL?.({ size: 256, extension: "png" }) ?? "",
		membros: fmtNum(guild?.memberCount),
		cor: cor || "#FFFFFF",
		data: agora.toLocaleDateString("pt-BR", { timeZone: fuso() }),
		hora: agora.toLocaleTimeString("pt-BR", { timeZone: fuso(), hour: "2-digit", minute: "2-digit" }),
	};
}

function varsUsuario(user, member, prefixo = "usuario") {
	const u = user || member?.user;
	if (!u) return {};
	return {
		[prefixo]: `<@${u.id}>`,
		[`${prefixo}_nome`]: member?.displayName || u.globalName || u.username,
		[`${prefixo}_tag`]: u.username,
		[`${prefixo}_id`]: u.id,
		[`${prefixo}_avatar`]: (member || u).displayAvatarURL?.({ size: 256, extension: "png" }) ?? "",
		[`${prefixo}_criado`]: `<t:${Math.floor(u.createdTimestamp / 1000)}:R>`,
	};
}

function parseEmoji(v) {
	if (!v) return undefined;
	if (typeof v === "object") return v.id || v.name ? { id: v.id ?? undefined, name: v.name ?? undefined, animated: !!v.animated } : undefined;
	const s = String(v).trim();
	const m = s.match(/^<(a?):(\w{2,32}):(\d{17,20})>$/);
	if (m) return { id: m[3], name: m[2], animated: m[1] === "a" };
	if (!s || s === "❓" || s === "❔") return undefined;
	return { name: s };
}

const hexToInt = (v) => {
	if (typeof v === "number") return v;
	const m = String(v ?? "").match(/^#?([0-9a-f]{6})$/i);
	return m ? Number.parseInt(m[1], 16) : null;
};

function fill(value, vars) {
	if (typeof value === "string") {
		return value
			.replace(/\{emoji:([\w-]{1,40})\}/g, (_, n) => getEmoji(n))
			.replace(/\{([a-z0-9_]{1,40})\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m));
	}
	if (Array.isArray(value)) return value.map((v) => fill(v, vars));
	if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fill(v, vars)]));
	return value;
}

function normalizarEmoji(e) {
	if (!e) return undefined;
	if (typeof e === "string") return e.trim().slice(0, 80) || undefined;
	if (e.id && /^\d{17,20}$/.test(String(e.id))) return { id: String(e.id), name: String(e.name || "emoji").slice(0, 32), animated: !!e.animated };
	const nome = String(e.name || "").trim();
	if (!nome) return undefined;
	return /^[\w-]{2,40}$/.test(nome) ? `{emoji:${nome}}` : nome.slice(0, 80);
}

function sanitizar(json, def = {}) {
	const acoes = { ...def.acoes, ...def.listas };
	const selects = def.selects || {};
	if (!Array.isArray(json) || !json.length || json.length > 10) throw new Error("A mensagem precisa ter de 1 a 10 componentes.");
	if (JSON.stringify(json).length > MAX_BYTES) throw new Error("Mensagem grande demais.");
	let total = 0;
	let textos = 0;
	const str = (v, max) => String(v ?? "").slice(0, max);

	const botao = (b) => {
		const style = Number(b.style);
		if (![1, 2, 3, 4, 5].includes(style)) throw new Error("Estilo de botão inválido.");
		const out = { type: 2, style };
		if (b.label) out.label = str(b.label, 80);
		if (b.emoji) out.emoji = normalizarEmoji(b.emoji);
		if (style === 5) {
			if (!/^(https:\/\/\S+|\{[a-z0-9_]+\})$/.test(String(b.url ?? ""))) throw new Error("Botão de link precisa de uma URL https.");
			out.url = str(b.url, 512);
		} else {
			if (!acoes[b.custom_id]) throw new Error(`O botão "${b.label || b.custom_id}" usa uma ação que não existe nesta mensagem.`);
			out.custom_id = b.custom_id;
		}
		if (!out.label && !out.emoji) throw new Error("Botão precisa de texto ou emoji.");
		if (b.disabled) out.disabled = true;
		return out;
	};

	const comp = (c, nivel) => {
		if (++total > 40) throw new Error("Máximo de 40 componentes.");
		const type = Number(c?.type);
		if (!(nivel === 0 ? TOPO : FILHOS).has(type)) throw new Error(`Componente tipo ${c?.type} não é permitido aqui.`);
		switch (type) {
			case 17: {
				const comps = (c.components ?? []).map((x) => comp(x, 1));
				if (!comps.length) throw new Error("O container está vazio.");
				return {
					type,
					accent_color: typeof c.accent_color === "string" ? str(c.accent_color, 20) : (c.accent_color ?? null),
					spoiler: !!c.spoiler,
					components: comps,
				};
			}
			case 10: {
				const content = str(c.content, 4000);
				textos += content.length;
				return { type, content: content || "​" };
			}
			case 14:
				return { type, divider: c.divider !== false, spacing: c.spacing === 2 ? 2 : 1 };
			case 12: {
				const items = (c.items ?? []).slice(0, 10).map((it) => ({
					media: { url: str(it.media?.url ?? it.url, 512) },
					...(it.description ? { description: str(it.description, 256) } : {}),
					...(it.spoiler ? { spoiler: true } : {}),
				}));
				if (!items.length) throw new Error("Galeria sem imagens.");
				return { type, items };
			}
			case 9: {
				const texts = (c.components ?? []).slice(0, 3).map((t) => {
					const content = str(t.content, 4000);
					textos += content.length;
					return { type: 10, content: content || "​" };
				});
				if (!texts.length) throw new Error("Seção sem texto.");
				let accessory;
				if (c.accessory?.type === 11) accessory = { type: 11, media: { url: str(c.accessory.media?.url, 512) } };
				else if (c.accessory?.type === 2) accessory = botao(c.accessory);
				else throw new Error("Seção precisa de miniatura ou botão.");
				return { type, components: texts, accessory };
			}
			case 1: {
				const items = c.components ?? [];
				if (items.length === 1 && Number(items[0]?.type) === 3) {
					const s = items[0];
					if (!selects[s.custom_id]) throw new Error(`Menu "${s.custom_id}" não existe nesta mensagem.`);
					const menu = { type: 3, custom_id: s.custom_id, placeholder: str(s.placeholder, 150) };
					const conhecidas = new Set((def.opcoes?.[s.custom_id] || []).map((o) => o.value));
					const vistas = new Set();
					const opcoes = (Array.isArray(s.options) ? s.options : [])
						.filter((o) => conhecidas.has(o?.value) && !vistas.has(o.value) && vistas.add(o.value))
						.map((o) => {
							if (!String(o.label ?? "").trim()) throw new Error("Toda opção do menu precisa de um nome.");
							const emoji = normalizarEmoji(o.emoji);
							return { value: o.value, label: str(o.label, 100), ...(o.description ? { description: str(o.description, 100) } : {}), ...(emoji ? { emoji } : {}) };
						});
					if (opcoes.length) menu.options = opcoes;
					return { type, components: [menu] };
				}
				if (!items.length || items.length > 5) throw new Error("Linha de botões precisa de 1 a 5 botões.");
				return {
					type,
					components: items.map((b) => {
						if (Number(b?.type) !== 2) throw new Error("Uma linha não pode misturar botões e menus.");
						return botao(b);
					}),
				};
			}
			default:
				throw new Error("Componente inválido.");
		}
	};
	const out = json.map((c) => comp(c, 0));
	if (def.exigeImagem && !JSON.stringify(out.filter((c) => c.type === 12 || c.type === 17)).includes('"url":"{imagem}"')) throw new Error("Deixe uma galeria com {imagem}: é ela que guarda a foto.");
	if (textos > 4000) throw new Error("O texto total passa de 4000 caracteres.");
	return out;
}

const urlOk = (u) => /^(https:\/\/|attachment:\/\/)\S+$/.test(String(u || ""));

function renderizar(tpl, vars = {}, { acoes = {}, selects = {}, slots = {}, listas = {}, blocos = {} } = {}) {
	const usaImagem = JSON.stringify(tpl).includes("{imagem}");
	const resolvido = fill(tpl, vars);

	let item = {};
	const mapBotao = (b) => {
		const emoji = parseEmoji(b.emoji);
		const label = b.label?.trim() ? b.label.slice(0, 80) : emoji ? undefined : "…";
		if (b.style === 5) return urlOk(b.url) && /^https:/.test(b.url) ? { ...b, label, emoji } : null;
		const a = item[b.custom_id] || acoes[b.custom_id];
		if (!a) return null;
		return { type: 2, style: a.style ?? b.style, label, emoji, custom_id: a.customId, disabled: !!(a.disabled || b.disabled) };
	};
	const repetida = (c) => {
		const botoes = c.type === 9 ? [c.accessory] : c.type === 1 ? c.components : [];
		return botoes.map((b) => b?.type === 2 && b.custom_id).find((id) => Array.isArray(listas[id]));
	};
	const mapComp = (c) => {
		const lista = !Object.keys(item).length && repetida(c);
		if (lista) {
			return listas[lista].flatMap((it) => {
				item = { [lista]: it };
				const pronto = mapComp(fill(c, it.vars || {}));
				item = {};
				return pronto;
			});
		}
		if (c.type === 17) {
			const components = c.components.map(mapComp).flat().filter(Boolean);
			return components.length ? { ...c, accent_color: hexToInt(c.accent_color), components } : null;
		}
		if (c.type === 10) {
			const bloco = blocos[c.content.trim().match(/^\{(\w+)\}$/)?.[1]];
			if (bloco) return bloco.flatMap((b, i) => [...(i ? [SEP()] : []), /^https:\/\//.test(b?.foto || "") ? THUMB(b.texto, b.foto) : T(b?.texto ?? b)]);
			for (const [k, textos] of Object.entries(blocos)) c = { ...c, content: c.content.replaceAll(`{${k}}`, () => textos.map((b) => b?.texto ?? b).join("\n\n")) };
		}
		if (c.type === 10) return c.content?.replace(/[#>*_\-\s`~|]/g, "") ? c : null;
		if (c.type === 12) {
			const items = c.items.filter((it) => urlOk(it.media.url));
			return items.length ? { ...c, items } : null;
		}
		if (c.type === 9) {
			const texto = { type: 10, content: c.components.map((t) => t.content).join("\n") };
			if (c.accessory.type === 2) {
				const btn = mapBotao(c.accessory);
				return btn ? { ...c, accessory: btn } : texto;
			}
			return /^https:\/\//.test(c.accessory.media.url) ? c : texto;
		}
		if (c.type === 1) {
			if (c.components[0]?.type === 3) {
				const s = selects[c.components[0].custom_id];
				if (!s?.options?.length) return null;
				const editadas = c.components[0].options;
				const options = (editadas ? editadas.filter((o) => s.options.some((x) => x.value === o.value)).map((o) => ({ ...o, emoji: parseEmoji(o.emoji), default: s.options.find((x) => x.value === o.value).default })) : s.options).slice(0, 25);
				if (!options.length) return null;
				return {
					type: 1,
					components: [
						{
							type: 3,
							custom_id: s.customId,
							placeholder: c.components[0].placeholder || undefined,
							options,
							disabled: !!s.disabled,
							min_values: s.min ?? 1,
							max_values: Math.min(s.max ?? 1, options.length),
						},
					],
				};
			}
			const slot = c.components.find((b) => b.type === 2 && Array.isArray(slots[b.custom_id]));
			if (slot) return slots[slot.custom_id].length ? slots[slot.custom_id] : null;
			const botoes = c.components.map(mapBotao).filter(Boolean);
			return botoes.length ? { type: 1, components: botoes } : null;
		}
		return c;
	};
	return { components: resolvido.map(mapComp).flat().filter(Boolean), usaImagem };
}

function payload(tpl, vars, runtime = {}, { arquivos = [], ephemeral = false, mencoes } = {}) {
	const { components, usaImagem } = renderizar(tpl, vars, runtime);
	const out = {
		components: components.length ? components : [{ type: 10, content: "​" }],
		flags: MessageFlags.IsComponentsV2 | (ephemeral ? MessageFlags.Ephemeral : 0),
		allowedMentions: mencoes ?? { parse: ["users"] },
	};
	if (usaImagem && arquivos.length) out.files = arquivos;
	return out;
}

function escolher(personalizado, padrao, def) {
	if (personalizado) {
		try {
			return sanitizar(personalizado, def);
		} catch {
		}
	}
	return padrao;
}

function definicaoParaApi(chave, def) {
	return {
		chave,
		nome: def.nome,
		descricao: def.descricao,
		imagem: !!def.imagem,
		acoes: def.acoes || {},
		selects: def.selects || {},
		listas: def.listas || {},
		opcoes: def.opcoes || {},
		placeholders: (def.placeholders || []).map(([c, d, e]) => ({ chave: c, descricao: d, exemplo: e })),
		padrao: def.padrao,
		obrigatorias: def.obrigatorias || [],
		exigeImagem: !!def.exigeImagem,
	};
}

const T = (content) => ({ type: 10, content });
const SEP = (spacing = 1) => ({ type: 14, divider: true, spacing });
const IMG = (url = "{imagem}") => ({ type: 12, items: [{ media: { url } }] });
const BTN = (style, label, emoji, custom_id) => ({ type: 2, style, label, emoji, custom_id });
const LINK = (label, url, emoji) => ({ type: 2, style: 5, label, url, emoji });
const ROW = (...components) => ({ type: 1, components });
const SELECT = (custom_id, placeholder) => ROW({ type: 3, custom_id, placeholder });
const CONTAINER = (components, accent = "{cor}") => ({ type: 17, accent_color: accent, components });
const THUMB = (texto, url) => ({ type: 9, components: [T(texto)], accessory: { type: 11, media: { url } } });

module.exports = {
	P_SERVIDOR,
	P_USUARIO,
	varsServidor,
	varsUsuario,
	fill,
	parseEmoji,
	normalizarEmoji,
	hexToInt,
	sanitizar,
	renderizar,
	payload,
	escolher,
	definicaoParaApi,
	montar: { T, SEP, IMG, BTN, LINK, ROW, SELECT, CONTAINER, THUMB },
};
