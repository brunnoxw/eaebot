const { fuso } = require("./configBot");
const esc = (s) =>
	String(s ?? "")
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");

async function buscarMensagens(canal, max = 3000) {
	const todas = [];
	let antes;
	while (todas.length < max) {
		const lote = await canal.messages.fetch({ limit: 100, ...(antes ? { before: antes } : {}) }).catch(() => null);
		if (!lote?.size) break;
		todas.push(...lote.values());
		antes = lote.last().id;
		if (lote.size < 100) break;
	}
	return todas.reverse();
}

function textoDe(m) {
	const partes = [];
	if (m.content) partes.push(m.content);
	const andar = (c) => {
		const d = c?.data ?? c;
		if (d?.type === 10 && d.content) partes.push(d.content);
		for (const x of c?.components ?? []) andar(x);
	};
	for (const c of m.components ?? []) andar(c);
	for (const e of m.embeds ?? []) partes.push([e.title, e.description].filter(Boolean).join("\n"));
	return partes.join("\n");
}

function formatar(texto, guild) {
	let t = esc(texto);
	t = t.replace(/&lt;@!?(\d+)&gt;/g, (_, id) => `<span class="mention">@${esc(guild?.members.cache.get(id)?.displayName ?? id)}</span>`);
	t = t.replace(/&lt;@&amp;(\d+)&gt;/g, (_, id) => `<span class="mention">@${esc(guild?.roles.cache.get(id)?.name ?? id)}</span>`);
	t = t.replace(/&lt;#(\d+)&gt;/g, (_, id) => `<span class="mention">#${esc(guild?.channels.cache.get(id)?.name ?? id)}</span>`);
	t = t.replace(/&lt;a?:(\w+):(\d+)&gt;/g, (_, n, id) => `<img class="emoji" alt=":${n}:" src="https://cdn.discordapp.com/emojis/${id}.png">`);
	t = t.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/`([^`]+)`/g, "<code>$1</code>");
	return t.replace(/\n/g, "<br>");
}

async function gerarTranscript(canal, { titulo, info = [] } = {}) {
	const mensagens = await buscarMensagens(canal);
	const guild = canal.guild;
	const participantes = new Map();
	const linhas = mensagens.map((m) => {
		participantes.set(m.author.id, (participantes.get(m.author.id) || 0) + 1);
		const anexos = [...m.attachments.values()]
			.map((a) =>
				/\.(png|jpe?g|gif|webp)$/i.test(a.name || "")
					? `<a href="${esc(a.url)}"><img class="anexo" src="${esc(a.url)}" alt="${esc(a.name)}"></a>`
					: `<a class="arquivo" href="${esc(a.url)}">${esc(a.name)}</a>`
			)
			.join("");
		return `<div class="msg"><img class="av" src="${esc(m.author.displayAvatarURL({ size: 64, extension: "png" }))}" alt="">
<div><div class="cab"><span class="autor${m.author.bot ? " bot" : ""}">${esc(m.member?.displayName ?? m.author.username)}</span>${m.author.bot ? '<span class="tag">BOT</span>' : ""}
<span class="hora">${new Date(m.createdTimestamp).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}</span></div>
<div class="txt">${formatar(textoDe(m), guild)}</div>${anexos}</div></div>`;
	});
	const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(titulo || canal.name)}</title><style>
:root{color-scheme:dark light;--fundo:#050505;--quadro:#0e0e0e;--alto:#171717;--linha:#262626;--forte:#5c5c5c;--texto:#fff;--apoio:#a3a3a3;--ponto:rgba(255,255,255,.09);--mono:"JetBrains Mono",ui-monospace,SFMono-Regular,Consolas,"Liberation Mono",monospace}
@media (prefers-color-scheme:light){:root{--fundo:#fafafa;--quadro:#f2f2f2;--alto:#e8e8e8;--linha:#e0e0e0;--forte:#a3a3a3;--texto:#0a0a0a;--apoio:#5c5c5c;--ponto:rgba(0,0,0,.12)}}
*{box-sizing:border-box}body{margin:0;background:var(--fundo) radial-gradient(var(--ponto) 1px,transparent 1px) 0 0/24px 24px;color:var(--texto);font-family:Inter,"Segoe UI",system-ui,-apple-system,sans-serif;font-size:15px}
.folha{max-width:980px;margin:32px auto;border:1px solid var(--linha);background:var(--quadro)}
header{border-bottom:1px solid var(--linha)}h1{margin:0;padding:28px 28px 24px;font-size:32px;font-weight:800;line-height:1.1;letter-spacing:-.04em;overflow-wrap:anywhere}
.info{display:flex;flex-wrap:wrap;gap:1px;background:var(--linha);border-top:1px solid var(--linha)}.info span{flex:1 1 200px;padding:14px 28px;background:var(--quadro);overflow-wrap:anywhere}
.info i{display:block;margin-bottom:4px;color:var(--apoio);font:600 11px/1.4 var(--mono);letter-spacing:.04em;text-transform:uppercase}.info i::before{content:"// "}.info b{font-weight:600}
.msg{display:flex;gap:16px;padding:16px 28px;border-bottom:1px solid var(--linha)}.msg>div{min-width:0;flex:1}.av{width:40px;height:40px;border:1px solid var(--forte);border-radius:4px;flex:none}
.cab{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;margin-bottom:3px}.autor{font-weight:700;letter-spacing:-.01em;overflow-wrap:anywhere}
.tag{background:var(--texto);color:var(--fundo);font:700 10px/1.6 var(--mono);padding:0 5px}.hora{color:var(--apoio);font:500 12px var(--mono)}
.txt{line-height:1.5;overflow-wrap:anywhere}.mention{background:var(--alto);border:1px solid var(--linha);font-weight:600;padding:0 4px}
.emoji{width:20px;height:20px;vertical-align:middle}.anexo{max-width:min(420px,100%);max-height:320px;border:1px solid var(--linha);margin-top:8px;display:block}
.arquivo{display:inline-block;margin:8px 8px 0 0;padding:7px 12px;border:1px solid var(--forte);color:var(--texto);font:500 13px var(--mono);text-decoration:none;overflow-wrap:anywhere}.arquivo:hover{background:var(--texto);color:var(--fundo)}
code{background:var(--alto);border:1px solid var(--linha);padding:1px 5px;font:13px var(--mono)}
main>p{margin:0;padding:28px;color:var(--apoio)}footer{padding:16px 28px;color:var(--apoio);font:500 12px var(--mono)}
@media (max-width:640px){.folha{margin:0;border:0}h1{padding:22px 16px;font-size:26px}.msg,.info span,footer{padding-left:16px;padding-right:16px}}</style></head><body>
<div class="folha"><header><h1>${esc(titulo || canal.name)}</h1><div class="info">${info.map(([k, v]) => `<span><i>${esc(k)}</i><b>${esc(v)}</b></span>`).join("")}<span><i>Mensagens</i><b>${mensagens.length}</b></span></div></header>
<main>${linhas.join("\n") || "<p>Sem mensagens.</p>"}</main><footer>Transcript gerado em ${new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}</footer></div></body></html>`;
	return { html, total: mensagens.length, participantes };
}

module.exports = { gerarTranscript, buscarMensagens };
