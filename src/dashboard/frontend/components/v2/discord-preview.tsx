"use client";

import { ChevronDown, ExternalLink, ImageIcon, Loader2 } from "lucide-react";
import { Fragment, useState } from "react";
import type { MsgCatalog, V2 } from "@/lib/types-v2";
import { cn } from "@/lib/utils";

export type PreviewCtx = {
  vars: Record<string, string>;
  emojis: MsgCatalog["emojis"];
  emojisPadrao: Record<string, string>;
  imageUrl?: string | null;
  botName: string;
  botAvatar?: string | null;
  listas?: string[];
  opcoes?: Record<string, { value: string; label: string; description?: string; emoji?: any }[]>;
};

const emojiSrc = (name: string, id: string, animated: boolean) =>
  id === "local" ? `/emojis-bot/${name}.png` : `https://cdn.discordapp.com/emojis/${id}.${animated ? "gif" : "png"}?size=48`;

export function fillPreview(text: string, ctx: PreviewCtx) {
  const emoji = (n: string) => ctx.emojis.find((e) => e.name === n)?.formato ?? ctx.emojisPadrao[n] ?? "❔";
  return String(text ?? "")
    .replace(/\$\{emoji\(['"]([\w-]{1,40})['"]\)\}/g, (_, n) => emoji(n))
    .replace(/\{emoji:([\w-]{1,40})\}/g, (_, n) => emoji(n))
    .replace(/\{([a-z0-9_]{1,40})\}/g, (m, k) => ctx.vars[k] ?? m);
}

const INLINE =
  /(<a?:\w{2,32}:(?:\d{17,20}|local)>)|(<@&?\d+>|<@!?\d+>)|(<#\d+>)|(<t:\d+(?::[tTdDfFR])?>)|(\*\*[^*]+\*\*)|(__[^_]+__)|(\*[^*\s][^*]*\*)|(_[^_\s][^_]*_)|(~~[^~]+~~)|(`[^`]+`)|(\[[^\]]+\]\(https?:\/\/[^)\s]+\))|(<?https?:\/\/[^\s>]+>?)/g;

const DATAS: Record<string, string> = { d: "25/12/2026", D: "25 de dezembro de 2026", t: "21:30", T: "21:30:00", f: "25 de dezembro de 2026 21:30", F: "sexta-feira, 25 de dezembro de 2026 21:30", R: "há 2 minutos" };
const dataPrevia = (t: string) => DATAS[t.match(/:([tTdDfFR])>$/)?.[1] ?? "f"];

function Inline({ text }: { text: string }) {
  const out: React.ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of text.matchAll(INLINE)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push(text.slice(last, idx));
    const t = m[0];
    const k = i++;
    if (m[1]) {
      const [, a, name, id] = t.match(/<(a?):(\w+):(\d+|local)>/) ?? [];
      out.push(<img key={k} src={emojiSrc(name, id, !!a)} alt={`:${name}:`} title={`:${name}:`} className="inline-block size-[1.375em] align-[-0.3em] object-contain" />);
    } else if (m[2]) out.push(<span key={k} className="rounded-[4px] bg-[#5865f2]/30 px-0.5 font-medium text-[#c9cdfb]">@{t.startsWith("<@&") ? "cargo" : "usuário"}</span>);
    else if (m[3]) out.push(<span key={k} className="rounded-[4px] bg-[#5865f2]/30 px-0.5 font-medium text-[#c9cdfb]">#canal</span>);
    else if (m[4]) out.push(<span key={k} className="rounded-[4px] bg-white/10 px-1">{dataPrevia(t)}</span>);
    else if (m[5]) out.push(<strong key={k} className="font-semibold text-[#f2f3f5]"><Inline text={t.slice(2, -2)} /></strong>);
    else if (m[6]) out.push(<u key={k}><Inline text={t.slice(2, -2)} /></u>);
    else if (m[7] || m[8]) out.push(<em key={k}><Inline text={t.slice(1, -1)} /></em>);
    else if (m[9]) out.push(<s key={k}><Inline text={t.slice(2, -2)} /></s>);
    else if (m[10]) out.push(<code key={k} className="rounded-[4px] bg-[#1e1f22] px-1 py-0.5 font-mono text-[0.85em]">{t.slice(1, -1)}</code>);
    else if (m[11]) {
      const [, label] = t.match(/\[([^\]]+)\]/) ?? [];
      out.push(<span key={k} className="text-[#00a8fc] hover:underline">{label}</span>);
    } else out.push(<span key={k} className="text-[#00a8fc]">{t.replace(/^<|>$/g, "")}</span>);
    last = idx + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}

export function DiscordMarkdown({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <div className="space-y-0.5 text-[15px] leading-[1.375] text-[#dbdee1] break-words whitespace-pre-wrap">
      {lines.map((line, i) => {
        const key = `${i}:${line.slice(0, 12)}`;
        if (line.startsWith("### ")) return <h3 key={key} className="mt-1 text-base font-bold text-[#f2f3f5]"><Inline text={line.slice(4)} /></h3>;
        if (line.startsWith("## ")) return <h2 key={key} className="mt-1 text-xl font-bold text-[#f2f3f5]"><Inline text={line.slice(3)} /></h2>;
        if (line.startsWith("# ")) return <h1 key={key} className="mt-1 text-2xl font-bold text-[#f2f3f5]"><Inline text={line.slice(2)} /></h1>;
        if (line.startsWith("-# ")) return <p key={key} className="text-xs text-[#949ba4]"><Inline text={line.slice(3)} /></p>;
        if (line.startsWith("> ")) return <p key={key} className="border-l-4 border-[#4e5058] pl-3"><Inline text={line.slice(2)} /></p>;
        if (/^[-*] /.test(line)) return <p key={key} className="flex gap-2 pl-1"><span>•</span><span><Inline text={line.slice(2)} /></span></p>;
        return <p key={key} className="min-h-[1.375em]"><Inline text={line} /></p>;
      })}
    </div>
  );
}

const BTN_STYLE: Record<number, string> = {
  1: "bg-[#5865f2] hover:bg-[#4752c4] text-white",
  2: "bg-[#4e5058] hover:bg-[#6d6f78] text-white",
  3: "bg-[#248046] hover:bg-[#1a6334] text-white",
  4: "bg-[#da373c] hover:bg-[#a12829] text-white",
  5: "bg-[#4e5058] hover:bg-[#6d6f78] text-white",
};

export function EmojiView({ value, ctx }: { value: unknown; ctx: PreviewCtx }) {
  if (!value) return null;
  const s = typeof value === "string" ? fillPreview(value, ctx) : "";
  const m = s.match(/^<(a?):(\w+):(\d+|local)>$/) ?? (typeof value === "object" && (value as { id?: string }).id ? ["", (value as { animated?: boolean }).animated ? "a" : "", "", (value as { id: string }).id] : null);
  if (m) return <img src={emojiSrc(m[2], m[3], !!m[1])} alt="" className="size-[18px] object-contain" />;
  const name = typeof value === "object" ? (value as { name?: string }).name : s;
  return <span className="text-[16px] leading-none">{name}</span>;
}

function Gallery({ comp, ctx }: { comp: V2; ctx: PreviewCtx }) {
  const items = (comp.items ?? []).filter((it: V2) => {
    const raw = it.media?.url ?? "";
    return raw.includes("{imagem}") || !/^\{/.test(raw) || !!fillPreview(raw, ctx);
  });
  if (!items.length) return null;
  return (
    <div className={cn("grid gap-1 overflow-hidden rounded-[8px]", items.length > 1 && "grid-cols-2")}>
      {items.map((it: V2, i: number) => {
        const raw = it.media?.url ?? "";
        const url = raw.includes("{imagem}") ? ctx.imageUrl : fillPreview(raw, ctx);
        return <GalleryImage key={i} url={url} isBot={raw.includes("{imagem}")} />;
      })}
    </div>
  );
}

function GalleryImage({ url, isBot }: { url?: string | null; isBot: boolean }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div className="flex aspect-video items-center justify-center rounded-[8px] bg-[#1e1f22] px-4 text-center text-xs text-[#949ba4]">
        <ImageIcon className="mr-1.5 size-4 shrink-0" /> {isBot ? "Não foi possível gerar a prévia agora. Tente de novo em instantes." : "Imagem não carregou (confira a URL)."}
      </div>
    );
  }
  if (!url || !/^https?:|^\/|^data:image\//.test(url)) {
    return (
      <div className="flex aspect-video items-center justify-center rounded-[8px] bg-[#1e1f22] text-xs text-[#949ba4]">
        <ImageIcon className="mr-1.5 size-4" /> {isBot ? "Imagem gerada pelo bot (16:9)" : "Escolha uma imagem"}
      </div>
    );
  }
  return (
    <div className={cn("relative overflow-hidden rounded-[8px] bg-[#1e1f22]", (!isBot || !loaded) && "aspect-video")}>
      {!loaded && (
        <div className="absolute inset-0 flex items-center justify-center text-xs text-[#949ba4]">
          <Loader2 className="mr-1.5 size-4 animate-spin" /> Gerando imagem…
        </div>
      )}
      <img src={url} alt="" onLoad={() => setLoaded(true)} onError={() => setFailed(true)} className={cn("w-full transition-opacity", isBot ? "max-h-[420px] object-contain" : "h-full object-cover", loaded ? "opacity-100" : "opacity-0")} />
    </div>
  );
}

function Menu({ s, ctx }: { s: V2; ctx: PreviewCtx }) {
  const [aberto, setAberto] = useState(false);
  const opcoes = s.options?.length ? s.options : ctx.opcoes?.[s.custom_id] ?? [];
  return (
    <div>
      <button type="button" onClick={() => setAberto(!aberto)} disabled={!opcoes.length} aria-expanded={aberto} className="flex h-10 w-full items-center justify-between rounded-[8px] border border-[#1e1f22] bg-[#1e1f22] px-3 text-left text-sm text-[#949ba4]">
        {fillPreview(s.placeholder || "Selecione…", ctx)}
        <ChevronDown className={cn("size-4 transition-transform", aberto && "rotate-180")} />
      </button>
      {aberto && (
        <div className="mt-1 overflow-hidden rounded-[8px] border border-[#1e1f22] bg-[#2b2d31]">
          {opcoes.map((o: V2) => (
            <div key={o.value} className="flex items-center gap-2.5 px-3 py-2 hover:bg-[#36393f]">
              <EmojiView value={o.emoji} ctx={ctx} />
              <div className="min-w-0">
                <p className="truncate text-sm text-[#dbdee1]">{fillPreview(o.label, ctx)}</p>
                {o.description && <p className="truncate text-xs text-[#949ba4]">{fillPreview(o.description, ctx)}</p>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Button({ b, ctx }: { b: V2; ctx: PreviewCtx }) {
  if (b.style === 5 && /^\{/.test(b.url ?? "") && !fillPreview(b.url, ctx)) return null;
  return (
    <span className={cn("inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[8px] px-3.5 text-sm font-medium transition-colors", BTN_STYLE[b.style] ?? BTN_STYLE[2], b.disabled && "cursor-not-allowed opacity-50")}>
      <EmojiView value={b.emoji} ctx={ctx} />
      {b.label && fillPreview(b.label, ctx)}
      {b.style === 5 && <ExternalLink className="size-3.5 opacity-80" />}
    </span>
  );
}

export type Edicao = { vazio: React.ReactNode; envolver: (i: number, comp: V2, desenho: React.ReactNode) => React.ReactNode };

function Lista({ comps, ctx, edicao }: { comps: V2[]; ctx: PreviewCtx; edicao?: Edicao }) {
  const daLista = (b?: V2) => b?.type === 2 && !!ctx.listas?.includes(b.custom_id);
  const repete = (c: V2) => (c.type === 9 && daLista(c.accessory)) || (c.type === 1 && c.components?.some(daLista));
  return (
    <div className={edicao ? "-my-1" : "space-y-2"}>
      {edicao && !comps.length && edicao.vazio}
      {comps.map((c, i) => (
        <Fragment key={i}>
          {edicao ? edicao.envolver(i, c, <Comp c={c} ctx={ctx} />) : <Comp c={c} ctx={ctx} />}
          {repete(c) && (edicao ? <div className="py-1"><Comp c={c} ctx={ctx} /></div> : <Comp c={c} ctx={ctx} />)}
        </Fragment>
      ))}
    </div>
  );
}

export function ComponentePreview({ comp, ctx }: { comp: V2; ctx: PreviewCtx }) {
  return <Comp c={comp} ctx={ctx} />;
}

function Comp({ c, ctx, edicao }: { c: V2; ctx: PreviewCtx; edicao?: Edicao }) {
  switch (c.type) {
    case 10:
      return <DiscordMarkdown text={fillPreview(c.content ?? "", ctx)} />;
    case 14:
      return (
        <div className={c.spacing === 2 ? "py-4" : "py-0.5"}>
          <div className={c.divider !== false ? "h-px bg-[#4e5058]" : "h-px"} />
        </div>
      );
    case 12:
      return <Gallery comp={c} ctx={ctx} />;
    case 9:
      return (
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            {(c.components ?? []).map((t: V2, i: number) => (
              <DiscordMarkdown key={i} text={fillPreview(t.content ?? "", ctx)} />
            ))}
          </div>
          {c.accessory?.type === 11 ? (
            /^https:\/\//.test(fillPreview(c.accessory.media?.url ?? "", ctx)) ? (
              <img
                src={fillPreview(c.accessory.media?.url ?? "", ctx)}
                alt=""
                onError={(e) => ((e.currentTarget as HTMLImageElement).style.display = "none")}
                className="size-[85px] shrink-0 rounded-[8px] bg-[#1e1f22] object-cover"
              />
            ) : null
          ) : c.accessory?.type === 2 ? (
            <Button b={c.accessory} ctx={ctx} />
          ) : null}
        </div>
      );
    case 1: {
      const first = c.components?.[0];
      if (first?.type === 3) {
        return <Menu s={first} ctx={ctx} />;
      }
      return (
        <div className="flex flex-wrap gap-2">
          {(c.components ?? []).map((b: V2, i: number) => (
            <Button key={i} b={b} ctx={ctx} />
          ))}
        </div>
      );
    }
    case 17: {
      const accent = typeof c.accent_color === "string" ? fillPreview(c.accent_color, ctx) : c.accent_color != null ? `#${Number(c.accent_color).toString(16).padStart(6, "0")}` : null;
      return (
        <div className={cn("max-w-[560px] rounded-[8px] border border-[#2b2d31] bg-[#2b2d31]", !edicao && "overflow-hidden")} style={{ borderLeft: accent ? `4px solid ${accent}` : undefined }}>
          <div className="p-4">
            <Lista comps={c.components ?? []} ctx={ctx} edicao={edicao} />
          </div>
        </div>
      );
    }
    default:
      return null;
  }
}

export function DiscordPreview({
  components = [],
  content,
  attachmentUrl,
  ephemeral = false,
  listas,
  opcoes,
  ctx: contexto,
  edicao,
}: {
  edicao?: Edicao;
  listas?: string[];
  opcoes?: PreviewCtx["opcoes"];
  components?: V2[];
  content?: string;
  attachmentUrl?: string | null;
  ephemeral?: boolean;
  ctx: PreviewCtx;
}) {
  const ctx = { ...contexto, listas, opcoes };
  return (
    <div data-area-edicao={edicao ? "" : undefined} className={cn("rounded-[12px] bg-[#313338] p-4 font-['gg_sans','Noto_Sans',Inter,sans-serif]", ephemeral && "bg-[#373a54]/40 ring-1 ring-[#5865f2]/20")}>
      <div className="flex gap-4">
        {ctx.botAvatar ? <img src={ctx.botAvatar} alt="" className="size-10 shrink-0 rounded-discord" /> : <div className="size-10 shrink-0 rounded-discord bg-[#5865f2]" />}
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-center gap-1.5">
            <span className="font-medium text-[#f2f3f5]">{ctx.botName}</span>
            <span className="rounded-[4px] bg-[#5865f2] px-1 text-[11px] leading-4 font-semibold text-white">APP</span>
            <span className="text-xs text-[#949ba4]">hoje às 21:30</span>
          </div>
          <div className="space-y-2">
            {content != null && <DiscordMarkdown text={fillPreview(content, ctx) || "​"} />}
            {content != null && attachmentUrl && <PreviewImage url={attachmentUrl} />}
            {components.length === 1 && components[0]?.type === 17 ? <Comp c={components[0]} ctx={ctx} edicao={edicao} /> : <Lista comps={components} ctx={ctx} edicao={edicao} />}
          </div>
          {ephemeral && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-[#949ba4]">
              <span aria-hidden>👁</span> Só você pode ver esta mensagem · <span className="text-[#00a8fc]">Ignorar mensagem</span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function PreviewImage({ url }: { url: string }) {
  const [state, setState] = useState<"loading" | "ok" | "err">("loading");
  return (
    <div className="relative max-w-[520px] overflow-hidden rounded-[8px] bg-[#2b2d31]">
      {state === "loading" && (
        <div className="flex aspect-video items-center justify-center text-[#949ba4]">
          <Loader2 className="size-5 animate-spin" />
        </div>
      )}
      {state === "err" && (
        <div className="flex aspect-video items-center justify-center gap-2 text-xs text-[#949ba4]">
          <ImageIcon className="size-4" /> imagem gerada pelo bot
        </div>
      )}
      <img src={url} alt="" onLoad={() => setState("ok")} onError={() => setState("err")} className={cn("w-full", state !== "ok" && "hidden")} />
    </div>
  );
}
