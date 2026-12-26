const S = 2;
const B = {
	ban_confirmar: ["Ban", "Moderação", "Confirmar banimento", "confirm_ban_", "Confirmar", null, S],
	ban_cancelar: ["Ban", "Moderação", "Cancelar banimento", "cancel_ban_", "Cancelar", null, S],
	unban_confirmar: ["Unban", "Moderação", "Confirmar desbanimento", "confirm_unban_", "Confirmar", null, S],
	unban_cancelar: ["Unban", "Moderação", "Cancelar desbanimento", "cancel_unban_", "Cancelar", null, S],
	blacklist_adicionar: ["Blacklist", "Moderação", "Adicionar à blacklist", "add_blacklist_", "Adicionar", null, S],
	blacklist_remover: ["Blacklist", "Moderação", "Remover da blacklist", "remove_blacklist_", "Remover", null, S],
	blacklist_listar: ["Blacklist", "Moderação", "Ver a blacklist", "list_blacklist_", "Listar", null, S],
	blcargo_adicionar: ["Blacklist de cargos", "Moderação", "Bloquear cargos de alguém", "add_blcargo_", "Adicionar", null, S],
	blcargo_remover: ["Blacklist de cargos", "Moderação", "Desbloquear cargos", "remove_blcargo_", "Remover", null, S],
	blcargo_listar: ["Blacklist de cargos", "Moderação", "Ver a lista", "list_blcargo_", "Listar", null, S],
	lista_anterior: ["Blacklist", "Moderação", "Página anterior (blacklist e blacklist de cargos)", "list_prev_page_", null, "{emoji:setacurtae}", S],
	lista_pagina: ["Blacklist", "Moderação", "Número da página (blacklist e blacklist de cargos)", "list_page_info_", null, null, S],
	lista_proxima: ["Blacklist", "Moderação", "Próxima página (blacklist e blacklist de cargos)", "list_next_page_", null, "{emoji:setacurtad}", S],
	groles_adicionar: ["Gerenciar cargos", "Moderação", "Dar o cargo", "groles_add_", null, null, null],
	groles_remover: ["Gerenciar cargos", "Moderação", "Tirar o cargo", "groles_remove_", null, null, null],
	groles_aba: ["Gerenciar cargos", "Moderação", "Abas", "groles_aba_", null, null, null],
	groles_buscar: ["Gerenciar cargos", "Moderação", "Buscar cargo", "groles_buscar", null, "🔍", null],
	groles_limpar: ["Gerenciar cargos", "Moderação", "Limpar busca", "groles_limpar", null, "✖️", S],
	groles_anterior: ["Gerenciar cargos", "Moderação", "Página anterior", "groles_prev", "<", null, null],
	groles_pagina: ["Gerenciar cargos", "Moderação", "Número da página", "groles_page", null, null, null],
	groles_proxima: ["Gerenciar cargos", "Moderação", "Próxima página", "groles_next", ">", null, null],

	panela_adicionar: ["Panela", "Servidor", "Adicionar à panela", "panela_add_", null, null, null],
	panela_gerenciar: ["Panela", "Servidor", "Abrir a remoção de membros", "panela_gerenciar", "Remover membros", "{emoji:config}", S],
	panela_remover: ["Panela", "Servidor", "Remover um membro", "panela_remove_", "Remover", null, 4],
	panela_voltar: ["Panela", "Servidor", "Voltar", "panela_voltar", "Voltar", "{emoji:setacurtae}", S],
	panela_anterior: ["Panela", "Servidor", "Página anterior", "panela_prev", "<", null, null],
	panela_pagina: ["Panela", "Servidor", "Número da página", "panela_page", null, null, null],
	panela_proxima: ["Panela", "Servidor", "Próxima página", "panela_next", ">", null, null],
	whitelist_verificar: ["Verificação", "Servidor", "Verificar", "wl_verificar", "Verificar", null, null],
	whitelist_codigo: ["Verificação", "Servidor", "Usar código", "wl_codigo", "Usar Código", null, null],
	whitelist_aprovar: ["Verificação", "Servidor", "Aprovar pedido", "wl_aprovar_", "Aprovar", null, 3],
	whitelist_negar: ["Verificação", "Servidor", "Negar pedido", "wl_negar_", "Negar", null, 4],
	callcontrol_permitir: ["Call Control", "Servidor", "Permitir alguém na call", "cc_liberar_", null, null, S],
	callcontrol_pagina: ["Call Control", "Servidor", "Setas da lista", "ccl_pag_", null, null, S],
	callcontrol_contador: ["Call Control", "Servidor", "Número da página", "ccl_cnt_", null, null, S],
	callcontrol_gerenciar: ["Call Control", "Servidor", "Gerenciar a lista", "ccl_ger_", null, null, 1],

	familia_criar_call: ["Família", "Social", "Criar call", "criar_call", "Criar Call", "{emoji:add}", S],
	familia_criar_cargo: ["Família", "Social", "Criar cargo", "criar_cargo", "Criar Cargo", "{emoji:add}", S],
	familia_subdonos: ["Família", "Social", "Gerenciar sub-donos", "subdono_menu", "Gerenciar Sub-Donos", "{emoji:coroa}", S],
	familia_membros: ["Família", "Social", "Ver membros", "listar_membros", "Membros", "{emoji:family}", S],
	familia_nome: ["Família", "Social", "Alterar o nome", "alterar_nome_familia", "Alterar Nome da Família", "{emoji:edit}", S],
	familia_add_subdono: ["Família", "Social", "Adicionar sub-dono", "add_subdono", "Adicionar", "{emoji:add}", S],
	familia_rem_subdono: ["Família", "Social", "Remover sub-dono", "rem_subdono", "Remover", "{emoji:rem}", 4],
	insta_config_tiktok: ["Instagram", "Social", "Configurar TikTok", "config_tiktok_", "Configurar TikTok", null, S],
	insta_remover_tiktok: ["Instagram", "Social", "Remover TikTok", "remove_tiktok_", "Remover", null, 4],
	insta_config_instagram: ["Instagram", "Social", "Configurar Instagram", "config_instagram_", "Configurar Instagram", null, S],
	insta_remover_instagram: ["Instagram", "Social", "Remover Instagram", "remove_instagram_", "Remover", null, 4],
	insta_visibilidade: ["Instagram", "Social", "Mostrar ou esconder os dados", "toggle_visibility_", null, null, null],
	influencer_postar: ["Instagram", "Social", "Postar influencer", "finalizar_influencer", "Postar", "{emoji:enviar}", S],
	influencer_tiktok: ["Instagram", "Social", "Configurar TikTok do influencer", "436953ae10a84217db5f9763455dce1b", null, "{emoji:tiktok}", S],
	influencer_instagram: ["Instagram", "Social", "Configurar Instagram do influencer", "d9a6394b9f7541a89bf5ff9b0bd1ff94", null, "{emoji:instagram}", S],

	vip_criar_call: ["VIP", "VIP", "Criar call VIP", "criar_call", "Criar Call VIP", "{emoji:call}", 3],
	vip_criar_cargo: ["VIP", "VIP", "Criar cargo VIP", "criar_cargo", "Criar Cargo VIP", "{emoji:flag}", 3],
	vip_tipo: ["VIP", "VIP", "Escolher o tipo de VIP (/setvip)", "setvip_", null, null, S],
};

const REGISTRO = Object.entries(B).map(([chave, [sistema, categoria, nome, id, texto, emoji, estilo]]) => ({ chave, sistema, categoria, nome, id, texto, emoji, estilo }));
const repetidos = new Set(REGISTRO.map((r) => r.id).filter((id, i, todos) => todos.indexOf(id) !== i));
const combina = (r, b) => (r.id.endsWith("_") ? b.custom_id.startsWith(r.id) : b.custom_id === r.id) && (!repetidos.has(r.id) || b.label === r.texto);

function limpar(v) {
	if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error("Botão inválido.");
	const { normalizarEmoji } = require("./mensagensV2");
	const out = {};
	if (typeof v.label === "string") out.label = v.label.trim().slice(0, 80);
	if (v.emoji === null) out.emoji = null;
	else if (v.emoji) out.emoji = normalizarEmoji(v.emoji);
	if ([1, 2, 3, 4].includes(v.style)) out.style = v.style;
	return out;
}

function aplicar(b, salvos) {
	const r = REGISTRO.find((x) => salvos[x.chave] && combina(x, b));
	if (!r) return;
	const { preencher } = require("./textos");
	const { parseEmoji } = require("./mensagensV2");
	const v = salvos[r.chave];
	const original = { label: b.label, emoji: b.emoji };
	if (v.style) b.style = v.style;
	if ("label" in v) b.label = preencher(v.label, { texto: original.label || "" }).slice(0, 80) || undefined;
	if ("emoji" in v) b.emoji = v.emoji ? parseEmoji(typeof v.emoji === "string" ? preencher(v.emoji) : v.emoji) : undefined;
	if (!b.label && !b.emoji) Object.assign(b, original);
}

function aplicarEm(componentes, salvos) {
	if (!salvos || !Object.keys(salvos).length) return;
	const andar = (c) => {
		if (!c || typeof c !== "object") return;
		if (c.type === 2 && c.custom_id) aplicar(c, salvos);
		if (c.accessory) andar(c.accessory);
		for (const x of c.components || []) andar(x);
	};
	for (const c of componentes || []) andar(c);
}

module.exports = { REGISTRO, limpar, aplicarEm, existe: (chave) => Object.hasOwn(B, chave) };
