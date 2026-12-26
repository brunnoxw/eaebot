"use client";

import { Copy, Search, Smile } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export type EmojiItem = {
  nome: string;
  url?: string | null;
  formato?: string | null;
  label?: string | null;
  grupo?: string | null;
  pendente?: boolean;
};

export function copiar(texto: string, rotulo = texto) {
  navigator.clipboard
    ?.writeText(texto)
    .then(() => toast.success(`Copiado: ${rotulo}`))
    .catch(() => toast.error("Não deu para copiar."));
}

function EmojiGlyph({ e, className }: { e: EmojiItem; className?: string }) {
  if (e.url) return <img src={e.url} alt={`:${e.nome}:`} className={cn("size-7 object-contain", className)} loading="lazy" />;
  return <span className={cn("text-2xl leading-none", className)}>{e.formato}</span>;
}

export function EmojiPicker({
  bot,
  padrao,
  onPick,
  trigger,
  align = "start",
}: {
  bot: EmojiItem[];
  padrao: EmojiItem[];
  onPick?: (token: string) => void;
  trigger?: React.ReactNode;
  align?: "start" | "end" | "center";
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [aba, setAba] = useState<"bot" | "padrao">(bot.length ? "bot" : "padrao");
  const [hover, setHover] = useState<EmojiItem | null>(null);
  const lista = aba === "bot" ? bot : padrao;
  const filtrada = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? lista.filter((e) => e.nome.toLowerCase().includes(s) || (e.label ?? "").toLowerCase().includes(s)) : lista;
  }, [lista, q]);
  const grupos = useMemo(() => {
    if (q.trim() || aba !== "bot") return [["", filtrada]] as [string, EmojiItem[]][];
    const m = new Map<string, EmojiItem[]>();
    for (const e of filtrada) {
      const g = e.grupo ?? "Outros";
      if (!m.has(g)) m.set(g, []);
      m.get(g)?.push(e);
    }
    return [...m.entries()];
  }, [filtrada, q, aba]);
  const pendentes = bot.filter((e) => e.pendente).length;

  const escolher = (e: EmojiItem, copia: boolean) => {
    const token = `{emoji:${e.nome}}`;
    if (copia || !onPick) return copiar(token);
    onPick(token);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {trigger ?? (
          <button
            type="button"
            className="inline-flex h-7 items-center gap-1.5 border border-forte bg-background px-2 text-[11px] font-medium text-foreground transition-colors hover:bg-accent"
          >
            <Smile className="size-3.5" /> Emojis
          </button>
        )}
      </PopoverTrigger>
      <PopoverContent align={align} className="w-[360px] p-0">
        <div className="space-y-2 border-b border-border p-2">
          <div className="relative">
            <Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar emoji pelo nome…" className="h-8 pl-8 text-xs" autoFocus />
          </div>
          <div className="grid grid-cols-2 border border-border text-xs">
            {(
              [
                ["bot", `Do bot (${bot.length})`],
                ["padrao", `Padrão (${padrao.length})`],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setAba(k)}
                className={cn(" py-2 font-medium transition-colors", aba === k ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="scrollbar-thin max-h-72 space-y-2 overflow-y-auto p-2">
          {grupos.map(([g, itens]) => (
            <div key={g || "todos"}>
              {g && <p className="mb-1 px-1 rotulo text-muted-foreground">{g}</p>}
              <div className="grid grid-cols-8 gap-0.5">
                {itens.map((e) => (
                  <button
                    key={`${aba}-${e.nome}`}
                    type="button"
                    title={e.label ? `:${e.nome}: · ${e.label}` : `:${e.nome}:`}
                    onMouseEnter={() => setHover(e)}
                    onClick={(ev) => escolher(e, ev.ctrlKey || ev.metaKey)}
                    className="relative flex aspect-square items-center justify-center transition-colors hover:bg-accent"
                  >
                    <EmojiGlyph e={e} />
                    {e.pendente && <span className="absolute top-0.5 right-0.5 size-1.5 bg-primary" />}
                  </button>
                ))}
              </div>
            </div>
          ))}
          {!filtrada.length && <p className="py-6 text-center text-xs text-muted-foreground">Nenhum emoji encontrado.</p>}
        </div>
        {aba === "bot" && pendentes > 0 && (
          <p className="border-t border-border px-2.5 py-1.5 text-[11px] leading-snug text-foreground">
            <span className="mr-1 inline-block size-1.5 bg-primary align-middle" />
            {pendentes} emoji(s) ainda não enviados ao Discord: reinicie o bot para subir. Até lá o bot usa o emoji padrão.
          </p>
        )}
        <div className="flex items-center gap-2 border-t border-border px-2.5 py-2">
          {hover ? (
            <>
              <EmojiGlyph e={hover} className="size-6 text-xl" />
              <div className="min-w-0 flex-1 leading-tight">
                <code className="block truncate font-mono text-[11px] text-foreground">{`{emoji:${hover.nome}}`}</code>
                {hover.label && <span className="block truncate text-[11px] text-muted-foreground">{hover.label}</span>}
              </div>
              <Button type="button" variant="ghost" size="icon" className="size-7" title="Copiar" onClick={() => copiar(`{emoji:${hover.nome}}`)}>
                <Copy className="size-3.5" />
              </Button>
            </>
          ) : (
            <p className="text-[11px] text-muted-foreground">{onPick ? "Clique para inserir · Ctrl+clique copia" : "Clique para copiar"}</p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
