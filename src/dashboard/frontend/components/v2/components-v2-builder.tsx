"use client"

import { SeletorCor } from "@/components/SeletorCor";
import { createContext, useContext, useState, useCallback, useMemo, useRef, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import {
	TooltipProvider,
} from "@/components/ui/tooltip"
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
	DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover"
import {
	Plus,
	Trash2,
	Type,
	Minus,
	SquareMousePointer,
	Code2,
	MoreHorizontal,
	ArrowDown,
	ChevronDown,
	GripVertical,
	ArrowUp,
	ImageIcon,
	Copy,
	ClipboardPaste,
	Info,
	ExternalLink,
	Smile,
	Columns2,
	Hash,
	Link2,
	Zap,
	Pencil,
	FileIcon,
	Check,
	X,
	Repeat,
	Box,
} from "lucide-react"
import {
	DndContext,
	closestCenter,
	PointerSensor,
	useSensor,
	useSensors,
	type DragEndEvent,
} from "@dnd-kit/core"
import {
	SortableContext,
	verticalListSortingStrategy,
	horizontalListSortingStrategy,
	useSortable,
	arrayMove,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { Segmentos } from "@/components/dash-ui"
import { cn } from "@/lib/utils"
import { AreaEdicao, Linha, PecaArrastavel, type PecaNova, useBlocoArrastavel } from "./area-edicao"
import { CampoTexto, ehVariavelDeImagem, nomeVariavel, type Variavel } from "./campo-texto"
import { EmojiPicker } from "./emoji-picker"
import type { Edicao } from "./discord-preview"
import { GradeEmojis } from "./grade-emojis"
import { acoesDe, conferir, copiarBloco, LIMITE, pecasDe, type RegrasDef } from "./regras"
import { PlaceholderChips } from "./text-composer"

const CT = {
  ACTION_ROW: 1,
  BUTTON: 2,
  STRING_SELECT: 3,
  SECTION: 9,
  TEXT_DISPLAY: 10,
  THUMBNAIL: 11,
  MEDIA_GALLERY: 12,
  FILE: 13,
  SEPARATOR: 14,
  CONTAINER: 17,
} as const

const BUTTON_STYLES: Record<number, { label: string; cls: string; icon: string }> = {
  1: { label: "Blurple", cls: "bg-[#5865F2] hover:bg-[#4752c4] text-white", icon: "B" },
  2: { label: "Cinza", cls: "bg-[#4e5058] hover:bg-[#6d6f78] text-white", icon: "C" },
  3: { label: "Verde", cls: "bg-[#248046] hover:bg-[#1a6334] text-white", icon: "V" },
  4: { label: "Vermelho", cls: "bg-[#da373c] hover:bg-[#a12d31] text-white", icon: "X" },
  5: { label: "Link", cls: "bg-[#4e5058] hover:bg-[#6d6f78] text-white", icon: "L" },
}

const BUTTON_STYLES_DISABLED: Record<number, string> = {
  1: "bg-[#5865F2]/40 text-white/50",
  2: "bg-[#4e5058]/40 text-white/50",
  3: "bg-[#248046]/40 text-white/50",
  4: "bg-[#da373c]/40 text-white/50",
  5: "bg-[#4e5058]/40 text-white/50",
}

export type SysOpcao = { value: string; label: string; description?: string; emoji?: any }
export type SysBtn = { custom_id: string; label: string; style: number; description: string; repete?: boolean }
export type SysSelect = { custom_id: string; label: string; placeholder: string; opcoes?: SysOpcao[] }
type SysCtx = { buttons: SysBtn[]; selects: SysSelect[]; mixMode: boolean; imageUrl: string | null; emojis: any[]; placeholders: { key: string; description: string }[]; usadas: Set<string> }
const SystemContext = createContext<SysCtx>({ buttons: [], selects: [], mixMode: false, imageUrl: null, emojis: [], placeholders: [], usadas: new Set() })
const useSys = () => useContext(SystemContext)

let MIX_DEFAULT_BTN: string | null = null
function generateButtonId(): string {
  return MIX_DEFAULT_BTN ?? generateCustomId()
}

const TIPOS: Record<number, { nome: string; icone: typeof Type }> = {
  [CT.TEXT_DISPLAY]: { nome: "Texto", icone: Type },
  [CT.SECTION]: { nome: "Texto", icone: Columns2 },
  [CT.ACTION_ROW]: { nome: "Botões", icone: SquareMousePointer },
  [CT.MEDIA_GALLERY]: { nome: "Imagens", icone: ImageIcon },
  [CT.SEPARATOR]: { nome: "Divisória", icone: Minus },
  [CT.FILE]: { nome: "Arquivo", icone: FileIcon },
}

function generateCustomId(): string {
  const chars = "0123456789abcdef"
  let id = ""
  for (let i = 0; i < 32; i++) id += chars[Math.floor(Math.random() * chars.length)]
  return id
}

function getButtonColor(style: number, disabled?: boolean): string {
  if (disabled) return BUTTON_STYLES_DISABLED[style] || BUTTON_STYLES_DISABLED[2]
  return BUTTON_STYLES[style]?.cls || BUTTON_STYLES[2].cls
}

interface ComponentsV2BuilderProps {
  value: any[]
  onChange: (value: any[]) => void
  placeholders?: { key: string; description: string }[]
  availableEmojis?: { nome: string; id: string; formato: string; url?: string; animated?: boolean }[]
  systemButtons?: SysBtn[]
  systemSelects?: SysSelect[]
  mixMode?: boolean
  imageUrl?: string | null
  aberto: number | null
  onAbrir: (i: number | null) => void
  acoes?: React.ReactNode
  extras?: React.ReactNode
  regras?: Omit<RegrasDef, "acoes">
  previa: (edicao?: Edicao) => React.ReactNode
  desenhar: (comp: any) => React.ReactNode
}

export default function ComponentsV2Builder({
  value,
  onChange,
  placeholders = [],
  availableEmojis = [],
  systemButtons = [],
  systemSelects = [],
  mixMode = false,
  imageUrl = null,
  aberto,
  onAbrir,
  acoes,
  extras,
  regras,
  previa,
  desenhar,
}: ComponentsV2BuilderProps) {
  MIX_DEFAULT_BTN = mixMode ? (systemButtons[0]?.custom_id ?? null) : null
  const [viewMode, setViewMode] = useState<"visual" | "json">("visual")
  const [verVariaveis, setVerVariaveis] = useState(false)
  const [jsonText, setJsonText] = useState("")
  const [jsonError, setJsonError] = useState<string | null>(null)
  const [isContainer, setIsContainer] = useState(() =>
    value.length === 1 && value[0]?.type === CT.CONTAINER && Array.isArray(value[0]?.components)
  )
  const [containerColor, setContainerColor] = useState<number | string | null>(() =>
    value.length === 1 && value[0]?.type === CT.CONTAINER ? (value[0]?.accent_color ?? null) : null
  )

  useEffect(() => {
    const ehContainer = value.length === 1 && value[0]?.type === CT.CONTAINER && Array.isArray(value[0]?.components)
    setIsContainer(ehContainer)
    setContainerColor(ehContainer ? (value[0]?.accent_color ?? null) : null)
  }, [value])

  const innerComponents = useMemo(() => {
    if (value.length === 1 && value[0]?.type === CT.CONTAINER && Array.isArray(value[0]?.components)) {
      return value[0].components as any[]
    }
    return value
  }, [value])

  const situacao = useMemo(
    () => conferir(innerComponents, isContainer, {
      acoes: Object.fromEntries([...systemButtons.map((x) => [x.custom_id, x.label]), ...systemSelects.map((x) => [x.custom_id, x.label])]),
      ...regras,
    }),
    [innerComponents, isContainer, systemButtons, systemSelects, regras]
  )
  const sysCtx = useMemo(
    () => ({ buttons: systemButtons, selects: systemSelects, mixMode, imageUrl, emojis: availableEmojis, placeholders, usadas: situacao.usadas }),
    [systemButtons, systemSelects, mixMode, imageUrl, availableEmojis, placeholders, situacao.usadas]
  )

  const emitChange = useCallback((newInner: any[]) => {
    if (isContainer) {
      onChange([{ type: CT.CONTAINER, accent_color: containerColor, spoiler: false, components: newInner }])
    } else {
      onChange(newInner)
    }
  }, [isContainer, containerColor, onChange])

  const toggleContainer = useCallback((enabled: boolean) => {
    setIsContainer(enabled)
    const current = innerComponents
    if (enabled) {
      onChange([{ type: CT.CONTAINER, accent_color: containerColor, spoiler: false, components: current }])
    } else {
      onChange([...current])
    }
  }, [innerComponents, containerColor, onChange])

  const updateContainerColor = useCallback((color: number | string | null) => {
    setContainerColor(color)
    if (isContainer) {
      onChange([{ type: CT.CONTAINER, accent_color: color, spoiler: false, components: innerComponents }])
    }
  }, [isContainer, innerComponents, onChange])

  const mover = useCallback((de: number, para: number) => {
    if (para < 0 || para >= innerComponents.length) return
    emitChange(arrayMove([...innerComponents], de, para))
    if (aberto === null) return
    const ordem = arrayMove(innerComponents.map((_: any, i: number) => i), de, para)
    onAbrir(ordem.indexOf(aberto))
  }, [innerComponents, emitChange, aberto, onAbrir])

  const switchToJson = useCallback(() => {
    setJsonText(JSON.stringify(value, null, 2))
    setJsonError(null)
    setViewMode("json")
  }, [value])

  const applyJson = useCallback(() => {
    try {
      const parsed = JSON.parse(jsonText)
      if (Array.isArray(parsed)) {
        if (parsed.length > 0 && parsed[0]?.type === CT.CONTAINER && parsed[0]?.components) {
          setIsContainer(true)
          setContainerColor(parsed[0].accent_color ?? null)
        } else {
          setIsContainer(false)
        }
        onChange(parsed)
      } else if (parsed?.components && Array.isArray(parsed.components)) {
        setIsContainer(false)
        onChange(parsed.components)
      } else {
        setJsonError("Formato inválido. Esperado: array de componentes ou objeto com campo components.")
        return
      }
      setJsonError(null)
      setViewMode("visual")
    } catch (e: any) {
      setJsonError(`Erro de sintaxe JSON: ${e.message}`)
    }
  }, [jsonText, onChange])

  const importFromClipboard = useCallback(async () => {
    try {
      const text = await navigator.clipboard.readText()
      const parsed = JSON.parse(text)
      if (Array.isArray(parsed)) {
        if (parsed[0]?.type === CT.CONTAINER && parsed[0]?.components) {
          setIsContainer(true)
          setContainerColor(parsed[0].accent_color ?? null)
        } else {
          setIsContainer(false)
        }
        onChange(parsed)
      } else if (parsed?.components) {
        setIsContainer(false)
        onChange(parsed.components)
      }
    } catch {  }
  }, [onChange])

  const exportToClipboard = useCallback(() => {
    navigator.clipboard.writeText(JSON.stringify(value, null, 2))
  }, [value])

  const exportAsContainer = useCallback(() => {
    if (isContainer) {
      navigator.clipboard.writeText(JSON.stringify(value, null, 2))
    } else {
      const container = [{
        type: CT.CONTAINER,
        accent_color: null,
        spoiler: false,
        components: value,
      }]
      navigator.clipboard.writeText(JSON.stringify(container, null, 2))
    }
  }, [value, isContainer])

  const adicionar = useCallback((novo: any, posicao = innerComponents.length) => {
    emitChange([...innerComponents.slice(0, posicao), novo, ...innerComponents.slice(posicao)])
    onAbrir(posicao)
  }, [innerComponents, emitChange, onAbrir])

  const novos: PecaNova[] = [
    { nome: "Texto", icone: Type, amostra: <span className="text-left leading-tight"><span className="block text-sm font-bold text-[#f2f3f5]">Título</span><span className="block text-xs text-[#dbdee1]">Seu texto aqui</span></span>, criar: () => ({ type: CT.TEXT_DISPLAY, content: "" }) },
    { nome: "Botões", icone: SquareMousePointer, amostra: <span className="flex gap-1.5">{[1, 2].map((s) => <span key={s} className={`rounded-[6px] px-2.5 py-1 text-xs font-medium ${getButtonColor(s)}`}>Botão</span>)}</span>, criar: () => ({ type: CT.ACTION_ROW, components: [novoBotao(systemButtons, situacao.usadas)] }) },
    { nome: "Imagens", icone: ImageIcon, amostra: <span className="flex h-12 w-20 items-center justify-center rounded-[6px] bg-[#1e1f22]"><ImageIcon className="h-5 w-5 text-[#949ba4]" /></span>, criar: () => ({ type: CT.MEDIA_GALLERY, items: [{ media: { url: "" } }] }) },
    { nome: "Divisória", icone: Minus, amostra: <span className="block h-px w-full min-w-24 bg-[#6d6f78]" />, criar: () => ({ type: CT.SEPARATOR, divider: true, spacing: 1 }) },
    ...systemSelects.map((s) => ({ nome: s.label, icone: Hash, amostra: <span className="flex h-8 w-full min-w-32 items-center justify-between rounded-[6px] bg-[#1e1f22] px-2.5 text-xs text-[#949ba4]"><span className="truncate">{s.placeholder}</span><ChevronDown className="h-3.5 w-3.5 shrink-0" /></span>, criar: () => ({ type: CT.ACTION_ROW, components: [{ type: CT.STRING_SELECT, custom_id: s.custom_id, placeholder: s.placeholder }] }) })),
  ]

  const removeComponent = useCallback((index: number) => {
    emitChange(innerComponents.filter((_: any, i: number) => i !== index))
    onAbrir(null)
  }, [innerComponents, emitChange, onAbrir])

  const duplicateComponent = useCallback((index: number) => {
    const clone = copiarBloco(innerComponents[index])
    if (!clone) return
    const arr = [...innerComponents]
    arr.splice(index + 1, 0, clone)
    emitChange(arr)
    onAbrir(index + 1)
  }, [innerComponents, emitChange, onAbrir])

  const updateComponent = useCallback((index: number, updated: any) => {
    const arr = [...innerComponents]
    arr[index] = updated
    emitChange(arr)
  }, [innerComponents, emitChange])

  const total = innerComponents.length
  const semVaga = (comp: any) => {
    if (!isContainer && total >= LIMITE.fora) return `Sem a caixa em volta cabem ${LIMITE.fora} blocos.`
    if (situacao.pecas + pecasDe(comp) > LIMITE.pecas) return `O Discord aceita ${LIMITE.pecas} peças por mensagem.`
    if (acoesDe(comp).some((id) => situacao.usadas.has(id))) return "Já está na mensagem."
    return undefined
  }
  const consertar = (id: string) => {
    const acao = systemButtons.find((s) => s.custom_id === id)
    if (!acao) return
    const linha = innerComponents.findIndex((c: any) => c.type === CT.ACTION_ROW && c.components?.length < LIMITE.botoes && c.components.every((x: any) => x.type === CT.BUTTON))
    if (linha < 0) return adicionar({ type: CT.ACTION_ROW, components: [botaoDaAcao(acao)] })
    updateComponent(linha, { ...innerComponents[linha], components: [...innerComponents[linha].components, botaoDaAcao(acao)] })
    onAbrir(linha)
  }

  return (
    <SystemContext.Provider value={sysCtx}>
    <TooltipProvider delayDuration={300}>
    <AreaEdicao onSoltarNovo={(p, posicao) => adicionar(p.criar(), posicao)} onMover={mover} desenhar={(i) => desenhar(innerComponents[i])}>
      {(linha, arrastando) => (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">{viewMode === "json" ? "Editar como JSON" : "Arraste os componentes para dentro da mensagem. Clique em qualquer parte dela para editar."}</p>
          <div className="ml-auto flex items-center gap-1">
            {acoes}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Mais opções">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuItem className="gap-2.5" onClick={() => { setViewMode("visual"); setVerVariaveis((v) => !v) }}>
                  <Info className="h-4 w-4" /> {verVariaveis ? "Esconder variáveis e emojis" : "Ver variáveis e emojis"}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="gap-2.5" onClick={exportToClipboard}>
                  <Copy className="h-4 w-4" /> Copiar mensagem
                </DropdownMenuItem>
                <DropdownMenuItem className="gap-2.5" onClick={importFromClipboard}>
                  <ClipboardPaste className="h-4 w-4" /> Colar mensagem copiada
                </DropdownMenuItem>
                <DropdownMenuItem className="gap-2.5" onClick={exportAsContainer}>
                  <ExternalLink className="h-4 w-4" /> Copiar para discord.builders
                </DropdownMenuItem>
                <DropdownMenuItem className="gap-2.5" onClick={() => (viewMode === "json" ? setViewMode("visual") : switchToJson())}>
                  <Code2 className="h-4 w-4" /> {viewMode === "json" ? "Voltar ao editor" : "Editar como JSON"}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="gap-2.5 text-destructive focus:text-destructive"
                  onClick={() => { setIsContainer(false); setContainerColor(null); onChange([]) }}
                >
                  <Trash2 className="h-4 w-4" /> Limpar tudo
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {verVariaveis && viewMode === "visual" && (
          <PlaceholdersBar placeholders={placeholders} availableEmojis={availableEmojis} extras={extras} onFechar={() => setVerVariaveis(false)} />
        )}

        <div className="grid gap-4 [@container(min-width:52rem)]:grid-cols-2">
        <div className="min-w-0">
          {previa(viewMode === "json" ? undefined : {
            vazio: <p className={cn("rounded-[4px] border-2 border-dashed px-3 py-10 text-center text-sm", linha !== null ? "border-[#5865f2] text-[#f2f3f5]" : "border-[#4e5058] text-[#949ba4]")}>{linha !== null ? "Solte aqui" : "Arraste um componente para cá"}</p>,
            envolver: (i, comp, desenho) => (
              <Bloco
                indice={i}
                comp={comp}
                erros={situacao.porBloco[i]}
                aberto={aberto === i}
                sumido={arrastando === i}
                ocupado={arrastando !== null || linha !== null}
                linha={linha === i ? "antes" : linha === total && i === total - 1 ? "depois" : null}
                desenho={desenho}
                onAbrir={() => onAbrir(i)}
                onFechar={() => onAbrir(null)}
                onUpdate={(u: any) => updateComponent(i, u)}
                onRemove={() => removeComponent(i)}
                onDuplicate={copiarBloco(comp) && !semVaga({ type: CT.TEXT_DISPLAY }) ? () => duplicateComponent(i) : undefined}
                onSubir={i > 0 ? () => mover(i, i - 1) : undefined}
                onDescer={i < total - 1 ? () => mover(i, i + 1) : undefined}
              />
            ),
          })}
        </div>
        {viewMode === "visual" && (
          <div className="order-first min-w-0 space-y-3 [@container(min-width:52rem)]:sticky [@container(min-width:52rem)]:top-20 [@container(min-width:52rem)]:order-none [@container(min-width:52rem)]:self-start">
            <div className="grid grid-cols-2 gap-2">
              {novos.map((n) => <PecaArrastavel key={n.nome} peca={n} bloqueio={semVaga(n.criar())} onAdicionar={() => adicionar(n.criar())} />)}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border border-border bg-card p-3">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                <Switch checked={isContainer} onCheckedChange={toggleContainer} aria-label="Caixa em volta da mensagem" />
                Caixa em volta
              </label>
              {isContainer && (
                <div className="flex items-center gap-1">
                  <span className="mr-1 text-xs text-muted-foreground">Cor da lateral</span>
                  <SeletorCor
                    compacto
                    rotulo="Cor da lateral"
                    value={typeof containerColor === "number" ? `#${containerColor.toString(16).padStart(6, "0")}` : typeof containerColor === "string" && /^#[0-9a-f]{6}$/i.test(containerColor) ? containerColor : "#000000"}
                    onChange={(cor) => updateContainerColor(Number.parseInt(cor.slice(1), 16))}
                  />
                  {([["{cor}", "Do servidor"], [null, "Sem cor"]] as const).map(([cor, rotulo]) => (
                    <button
                      key={rotulo}
                      type="button"
                      aria-pressed={containerColor === cor}
                      onClick={() => updateContainerColor(cor)}
                      className={`border px-1.5 py-0.5 text-[11px] transition-colors ${containerColor === cor ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:border-forte hover:text-foreground"}`}
                    >
                      {rotulo}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <Avisos situacao={situacao} acoes={systemButtons} onAdicionarBotao={consertar} onAdicionarImagem={() => adicionar({ type: CT.MEDIA_GALLERY, items: [{ media: { url: "{imagem}" } }] })} />
          </div>
        )}

        {viewMode === "json" && (
          <div className="min-w-0 space-y-3">
            <div className="relative overflow-hidden border border-border">
              <div className="flex items-center justify-between px-3 py-1.5 border-b border-border bg-card">
                <span className="text-[11px] text-muted-foreground font-mono">components.json</span>
                <span className="text-[11px] text-muted-foreground">{innerComponents.length} componentes{isContainer ? " (container)" : ""}</span>
              </div>
              <Textarea
                value={jsonText}
                onChange={(e) => { setJsonText(e.target.value); setJsonError(null) }}
                className="font-mono text-xs min-h-[350px] bg-background text-foreground border-0 rounded-none resize-y focus-visible:ring-0"
                placeholder="Cole o JSON do discord.builders aqui..."
                spellCheck={false}
              />
            </div>
            {jsonError && (
              <div className="flex items-center gap-2 p-2 border border-destructive">
                <X className="w-4 h-4 text-destructive flex-shrink-0" />
                <p className="text-xs text-destructive">{jsonError}</p>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-muted-foreground">Compatível com discord.builders / formato Container ou array</p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => setViewMode("visual")}>Cancelar</Button>
                <Button size="sm" className="h-7 text-xs" onClick={applyJson}>
                  <Check className="w-3.5 h-3.5 mr-1" />
                  Aplicar
                </Button>
              </div>
            </div>
          </div>
        )}
        </div>
      </div>
      )}
    </AreaEdicao>
    </TooltipProvider>
    </SystemContext.Provider>
  )
}

function novoBotao(sistema: SysBtn[], usadas: Set<string>) {
  const livre = sistema.find((s) => !usadas.has(s.custom_id))
  if (!livre) return { type: CT.BUTTON, style: 5, label: "Link", url: "https://" }
  return botaoDaAcao(livre)
}

const botaoDaAcao = (s: SysBtn) => ({ type: CT.BUTTON, style: 2, label: s.label.split(" (")[0].slice(0, 80), custom_id: s.custom_id })

function tipoDoBloco(comp: any) {
  if (comp.type === CT.ACTION_ROW && comp.components?.[0]?.type === CT.STRING_SELECT) return { nome: "Menu", icone: Hash }
  return TIPOS[comp.type] ?? { nome: "Bloco", icone: Box }
}

function Avisos({ situacao, acoes, onAdicionarBotao, onAdicionarImagem }: { situacao: ReturnType<typeof conferir>; acoes: SysBtn[]; onAdicionarBotao: (id: string) => void; onAdicionarImagem: () => void }) {
  const { gerais, faltam, faltaImagem, letras, pecas } = situacao
  return (
    <div className="space-y-2">
      <p className="flex flex-wrap gap-x-4 text-[11px] text-muted-foreground">
        <span className={cn(letras > LIMITE.letras && "text-destructive")}>{letras.toLocaleString("pt-BR")} de {LIMITE.letras.toLocaleString("pt-BR")} letras</span>
        <span className={cn(pecas > LIMITE.pecas && "text-destructive")}>{pecas} de {LIMITE.pecas} peças</span>
      </p>
      {(gerais.length > 0 || faltam.length > 0 || faltaImagem) && (
        <div role="alert" className="space-y-2 border border-destructive p-3 text-xs">
          {gerais.map((g) => <p key={g}>{g}</p>)}
          {faltam.map((id) => (
            <div key={id} className="flex flex-wrap items-center justify-between gap-2">
              <span>Esta mensagem precisa do botão <b>{acoes.find((s) => s.custom_id === id)?.label ?? id}</b> ligado.</span>
              <Button type="button" size="sm" variant="outline" className="h-7 text-xs" disabled={situacao.usadas.has(id)} onClick={() => onAdicionarBotao(id)}><Plus className="mr-1 h-3 w-3" /> Pôr botão</Button>
            </div>
          ))}
          {faltaImagem && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>Esta mensagem precisa da imagem do bot: é ela que guarda a foto.</span>
              <Button type="button" size="sm" variant="outline" className="h-7 text-xs" onClick={onAdicionarImagem}><Plus className="mr-1 h-3 w-3" /> Pôr imagem</Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function Bloco({ indice, comp, erros, aberto, sumido, ocupado, linha, desenho, onAbrir, onFechar, onUpdate, onRemove, onDuplicate, onSubir, onDescer }: {
  indice: number
  comp: any
  erros?: string[]
  aberto: boolean
  sumido: boolean
  ocupado: boolean
  linha: "antes" | "depois" | null
  desenho: React.ReactNode
  onAbrir: () => void
  onFechar: () => void
  onUpdate: (u: any) => void
  onRemove: () => void
  onDuplicate?: () => void
  onSubir?: () => void
  onDescer?: () => void
}) {
  const { emojis } = useSys()
  const { setNodeRef, pegar } = useBlocoArrastavel(indice)
  const caixa = useRef<HTMLDivElement | null>(null)
  const tipo = tipoDoBloco(comp)
  const menu = comp.type === CT.ACTION_ROW && comp.components?.some((c: any) => c.type === CT.STRING_SELECT)
  const botoes = comp.type === CT.ACTION_ROW && !menu
  const conta = botoes ? `${comp.components?.length ?? 0}/${LIMITE.botoes}` : comp.type === CT.MEDIA_GALLERY ? `${comp.items?.length ?? 0}/${LIMITE.imagens}` : null
  const vazio = comp.type === CT.TEXT_DISPLAY && !comp.content?.trim()

  useEffect(() => {
    if (aberto) caixa.current?.scrollIntoView({ block: "nearest", behavior: "smooth" })
  }, [aberto])

  return (
    <div
      ref={(el) => { setNodeRef(el); caixa.current = el }}
      data-bloco={indice}
      tabIndex={0}
      aria-label={`${tipo.nome}, clique para editar`}
      {...pegar}
      onDragStart={(e) => e.preventDefault()}
      onClick={(e) => { if (!aberto && e.currentTarget.contains(e.target as Node)) onAbrir() }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && aberto && e.currentTarget.contains(e.target as Node)) return onFechar()
        if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return
        e.preventDefault()
        onAbrir()
      }}
      className={cn(
        "group/bloco relative -mx-2 cursor-grab scroll-my-24 touch-manipulation rounded-[4px] px-2 py-1 outline outline-1 transition-[outline-color,background-color,opacity] [-webkit-touch-callout:none] active:cursor-grabbing",
        aberto ? "outline-[#5865f2]" : erros ? "outline-[#f23f43]" : "outline-transparent focus-visible:outline-white/50",
        !aberto && !ocupado && "hover:bg-white/[0.04]",
        sumido && "opacity-25"
      )}
    >
      {linha && <Linha onde={linha} />}
      <div
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "absolute -top-5 right-1 z-10 flex h-7 select-none items-center overflow-hidden rounded-[6px] border border-[#1e1f22] bg-[#111214] text-[#dbdee1] transition-opacity",
          ocupado ? "pointer-events-none opacity-0" : aberto ? "opacity-100" : "pointer-events-none opacity-0 group-hover/bloco:pointer-events-auto group-hover/bloco:opacity-100"
        )}
      >
        <span className="flex h-full items-center gap-1 pl-1.5 pr-2 text-[11px] font-medium">
          <GripVertical className="h-3.5 w-3.5 text-[#949ba4]" /> {tipo.nome}{conta && <span className="text-[#949ba4]">{conta}</span>}
        </span>
        {([["Subir", ArrowUp, onSubir], ["Descer", ArrowDown, onDescer], ["Duplicar", Copy, onDuplicate], ["Apagar", Trash2, onRemove]] as const).map(([rotulo, Icone, acao]) => acao && (
          <button key={rotulo} type="button" aria-label={`${rotulo} ${tipo.nome}`} title={rotulo} onClick={acao} className={cn("flex h-full w-7 items-center justify-center text-[#b5bac1] transition-colors hover:bg-white/10", rotulo === "Apagar" ? "hover:text-[#f23f43]" : "hover:text-white")}>
            <Icone className="h-3.5 w-3.5" />
          </button>
        ))}
      </div>

      {botoes ? <InlineActionRow comp={comp} onUpdate={onUpdate} availableEmojis={emojis} />
        : vazio ? <p className="text-[15px] italic text-[#949ba4]">{aberto ? "Seu texto aparece aqui" : "Clique para escrever"}</p>
        : <div className="pointer-events-none select-none">{desenho}</div>}

      {aberto && !botoes && (
        <div data-editor="" className="mt-2 cursor-default space-y-3 border-t border-white/10 pb-1 pt-3">
          {comp.type === CT.SEPARATOR && <BlocoDivisoria comp={comp} onUpdate={onUpdate} />}
          {(comp.type === CT.TEXT_DISPLAY || comp.type === CT.SECTION) && <BlocoTexto comp={comp} onUpdate={onUpdate} />}
          {comp.type === CT.MEDIA_GALLERY && <BlocoImagens comp={comp} onUpdate={onUpdate} />}
          {comp.type === CT.FILE && <InlineFile comp={comp} onUpdate={onUpdate} />}
          {menu && <InlineActionRow comp={comp} onUpdate={onUpdate} availableEmojis={emojis} />}
          <Button type="button" size="sm" className="h-8" onClick={onFechar}><Check className="mr-1.5 h-3.5 w-3.5" /> Pronto</Button>
        </div>
      )}
      {erros?.map((e) => <p key={e} role="alert" className="mt-1 text-xs text-[#ff8f8f]">{e}</p>)}
    </div>
  )
}

function BlocoDivisoria({ comp, onUpdate }: { comp: any; onUpdate: (c: any) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Segmentos valor={comp.divider === false ? "espaco" : "linha"} onChange={(v) => onUpdate({ ...comp, divider: v === "linha" })} opcoes={[{ id: "linha", label: "Linha" }, { id: "espaco", label: "Só espaço" }]} />
      <Segmentos valor={comp.spacing === 2 ? "grande" : "pequeno"} onChange={(v) => onUpdate({ ...comp, spacing: v === "grande" ? 2 : 1 })} opcoes={[{ id: "pequeno", label: "Pequeno" }, { id: "grande", label: "Grande" }]} />
    </div>
  )
}

function CampoImagem({ valor, onChange }: { valor: string; onChange: (url: string) => void }) {
  const { placeholders, imageUrl } = useSys()
  const prontas: Variavel[] = placeholders.filter((p) => ehVariavelDeImagem(p) && p.key !== "imagem")
  if (imageUrl || valor === "{imagem}" || placeholders.some((p) => p.key === "imagem")) prontas.push({ key: "imagem", description: "Imagem do bot" })
  const rotulo = (v: Variavel) => {
    const nome = nomeVariavel(v).replace(/^URL d[aeo]s? /i, "")
    return nome.charAt(0).toUpperCase() + nome.slice(1)
  }
  return (
    <div className="space-y-2">
      {prontas.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {prontas.map((v) => {
            const ativa = valor === `{${v.key}}`
            return (
              <button key={v.key} type="button" aria-pressed={ativa} onClick={() => onChange(`{${v.key}}`)} className={cn("border px-2 py-1 text-xs transition-colors", ativa ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-forte")}>
                {rotulo(v)}
              </button>
            )
          })}
        </div>
      )}
      <Input value={valor} onChange={(e) => onChange(e.target.value.trim())} placeholder="Ou cole um link: https://..." aria-label="Link da imagem" className="h-9 text-xs" />
    </div>
  )
}

function BlocoTexto({ comp, onUpdate }: { comp: any; onUpdate: (c: any) => void }) {
  const { buttons, placeholders, emojis, usadas } = useSys()
  const textos: any[] = comp.type === CT.SECTION ? comp.components || [] : [comp]
  const lado = comp.type === CT.SECTION ? comp.accessory : null
  const tipoLado = !lado ? "nada" : lado.type === CT.THUMBNAIL ? "imagem" : lado.style === 5 ? "link" : "botao"
  const repete = buttons.find((s) => s.repete && s.custom_id === lado?.custom_id)
  const primeiraImagem = placeholders.find((p) => ehVariavelDeImagem(p) && p.key.endsWith("avatar")) ?? placeholders.find((p) => ehVariavelDeImagem(p) && p.key !== "imagem")

  const mudarLado = (tipo: string) => {
    if (tipo === tipoLado) return
    if (tipo === "nada") return onUpdate({ type: CT.TEXT_DISPLAY, content: textos.map((t) => t.content || "").join("\n") })
    const accessory =
      tipo === "imagem" ? { type: CT.THUMBNAIL, media: { url: primeiraImagem ? `{${primeiraImagem.key}}` : "" } }
      : tipo === "link" ? { type: CT.BUTTON, style: 5, label: "Link", url: "https://" }
      : novoBotao(buttons, usadas)
    onUpdate({ type: CT.SECTION, components: textos.map((t) => ({ type: CT.TEXT_DISPLAY, content: t.content || "" })), accessory })
  }

  return (
    <>
      {repete && <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Repeat className="h-3.5 w-3.5" /> Este bloco se repete para cada item da lista.</p>}
      {textos.map((t, i) => (
        <CampoTexto
          key={i}
          focar={i === 0}
          valor={t.content || ""}
          onChange={(content) => onUpdate(comp.type === CT.SECTION ? { ...comp, components: textos.map((x, k) => (k === i ? { type: CT.TEXT_DISPLAY, content } : x)) } : { ...comp, content })}
          variaveis={placeholders}
          emojis={emojis}
        />
      ))}
      <CampoPopover rotulo="Ao lado do texto">
        <Segmentos
          valor={tipoLado}
          onChange={mudarLado}
          opcoes={[{ id: "nada", label: "Nada" }, { id: "imagem", label: "Imagem" }, ...(tipoLado === "botao" || buttons.some((s) => !usadas.has(s.custom_id)) ? [{ id: "botao", label: "Botão" }] : []), { id: "link", label: "Link" }]}
        />
      </CampoPopover>
      {tipoLado === "imagem" && <CampoImagem valor={lado.media?.url || ""} onChange={(url) => onUpdate({ ...comp, accessory: { ...lado, media: { url } } })} />}
      {(tipoLado === "botao" || tipoLado === "link") && (
        <Popover>
          <PopoverTrigger asChild>
            <button type="button" className={`inline-flex max-w-full items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-sm font-medium transition-all hover:brightness-110 ${getButtonColor(lado.style, lado.disabled)}`}>
              {lado.emoji && <EmojiDisplay emoji={lado.emoji} />}
              <span className="truncate">{lado.label || (lado.emoji ? "" : "vazio")}</span>
              <Pencil className="h-3 w-3 opacity-60" />
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-72 p-0" align="start">
            <ButtonEditPopover button={lado} onUpdate={(accessory: any) => onUpdate({ ...comp, accessory })} onRemove={() => mudarLado("nada")} availableEmojis={emojis} />
          </PopoverContent>
        </Popover>
      )}
    </>
  )
}

function BlocoImagens({ comp, onUpdate }: { comp: any; onUpdate: (c: any) => void }) {
  const items: any[] = comp.items || []
  const mudar = (i: number, novo: any) => onUpdate({ ...comp, items: items.map((x, k) => (k === i ? novo : x)) })
  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <div key={i} className="space-y-2 border border-border bg-background p-3">
          {items.length > 1 && (
            <div className="flex items-center gap-1">
              <span className="mr-auto text-xs font-medium">Imagem {i + 1}</span>
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7" aria-label={`Subir imagem ${i + 1}`} title="Subir" disabled={i === 0} onClick={() => onUpdate({ ...comp, items: arrayMove([...items], i, i - 1) })}><ArrowUp className="h-3.5 w-3.5" /></Button>
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7 hover:text-destructive" aria-label={`Apagar imagem ${i + 1}`} title="Apagar" onClick={() => onUpdate({ ...comp, items: items.filter((_, k) => k !== i) })}><Trash2 className="h-3.5 w-3.5" /></Button>
            </div>
          )}
          <CampoImagem valor={item.media?.url || ""} onChange={(url) => mudar(i, { ...item, media: { url } })} />
          <div className="flex flex-wrap items-center gap-3">
            <Input value={item.description || ""} onChange={(e) => mudar(i, { ...item, description: e.target.value || null })} placeholder="Descrição (opcional)" aria-label="Descrição da imagem" className="h-9 min-w-0 flex-1 basis-40 text-xs" />
            <label className="flex cursor-pointer items-center gap-2 text-xs">
              <Switch checked={item.spoiler === true} onCheckedChange={(v: boolean) => mudar(i, { ...item, spoiler: v || undefined })} /> Spoiler
            </label>
          </div>
        </div>
      ))}
      {items.length < 10 && (
        <Button type="button" variant="outline" size="sm" onClick={() => onUpdate({ ...comp, items: [...items, { media: { url: "" } }] })}>
          <Plus className="mr-1.5 h-3.5 w-3.5" /> Outra imagem
        </Button>
      )}
    </div>
  )
}

function InlineActionRow({ comp, onUpdate, availableEmojis }: { comp: any; onUpdate: (c: any) => void; availableEmojis: any[] }) {
  const { buttons: SYSTEM_BUTTONS, selects: SYSTEM_SELECTS, usadas } = useSys()
  const items: any[] = comp.components || []
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }))
  const buttonIds = useMemo(() => items.map((_: any, i: number) => `btn-${i}`), [items.length])
  const hasSelect = items.some((c: any) => c.type === CT.STRING_SELECT)

  if (hasSelect) {
    const selectComp = items.find((c: any) => c.type === CT.STRING_SELECT)
    const sysSel = SYSTEM_SELECTS.find((x) => x.custom_id === selectComp?.custom_id)
    return (
      <MenuDoSistema
        menu={selectComp}
        sistema={sysSel}
        onUpdate={(m: any) => onUpdate({ ...comp, components: [m] })}
        availableEmojis={availableEmojis}
      />
    )
  }

  const updateButton = (idx: number, updated: any) => {
    const newItems = [...items]
    newItems[idx] = updated
    onUpdate({ ...comp, components: newItems })
  }
  const removeButton = (idx: number) => {
    onUpdate({ ...comp, components: items.filter((_: any, i: number) => i !== idx) })
  }
  const addLink = () => {
    if (items.length >= 5) return
    onUpdate({ ...comp, components: [...items, { type: CT.BUTTON, style: 5, label: "Link", url: "https://" }] })
  }
  const addSystemBtn = (sysBtn: SysBtn) => {
    if (items.length >= 5) return
    onUpdate({ ...comp, components: [...items, { type: CT.BUTTON, style: sysBtn.style, label: sysBtn.label.split(" (")[0].slice(0, 80), custom_id: sysBtn.custom_id }] })
  }
  const handleButtonDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIndex = buttonIds.indexOf(String(active.id))
    const newIndex = buttonIds.indexOf(String(over.id))
    if (oldIndex < 0 || newIndex < 0) return
    onUpdate({ ...comp, components: arrayMove([...items], oldIndex, newIndex) })
  }

  return (
    <div className="space-y-2">
    <div className="flex flex-wrap items-center gap-1.5">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleButtonDragEnd}>
        <SortableContext items={buttonIds} strategy={horizontalListSortingStrategy}>
          {items.map((btn: any, idx: number) => (
            <SortableButtonPill
              key={buttonIds[idx]}
              id={buttonIds[idx]}
              button={btn}
              onUpdate={(u: any) => updateButton(idx, u)}
              onRemove={() => removeButton(idx)}
              availableEmojis={availableEmojis}
            />
          ))}
        </SortableContext>
      </DndContext>

      {items.length < 5 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-dashed border-[#6d6f78] px-2.5 text-xs text-[#b5bac1] transition-colors hover:border-white hover:text-white">
              <Plus className="h-3.5 w-3.5" /> Botão
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" side="top" collisionPadding={12} className="w-60">
            <DropdownMenuItem onClick={addLink} className="gap-2">
              <Link2 className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-xs">Abrir um link</span>
            </DropdownMenuItem>
            {SYSTEM_BUTTONS.length > 0 && <DropdownMenuSeparator />}
            {SYSTEM_BUTTONS.map((sysBtn) => (
              <DropdownMenuItem
                key={sysBtn.custom_id}
                onClick={() => addSystemBtn(sysBtn)}
                className="gap-2"
                disabled={usadas.has(sysBtn.custom_id)}
              >
                <Zap className="w-3.5 h-3.5 text-foreground" />
                <span className="text-xs">{sysBtn.label}{sysBtn.repete ? " (um por item)" : ""}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
    </div>
  )
}

function SortableButtonPill({ id, button, onUpdate, onRemove, availableEmojis }: {
  id: string
  button: any
  onUpdate: (u: any) => void
  onRemove: () => void
  availableEmojis: any[]
}) {
  const { buttons: SYSTEM_BUTTONS } = useSys()
  const [popoverOpen, setPopoverOpen] = useState(false)
  const wasDragging = useRef(false)
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id })
  const style = { transform: CSS.Transform.toString(transform), transition }
  const isSys = SYSTEM_BUTTONS.some((s) => s.custom_id === button.custom_id)
  const bColor = getButtonColor(button.style, button.disabled)

  useEffect(() => {
    if (isDragging) {
      wasDragging.current = true
      setPopoverOpen(false)
    }
  }, [isDragging])

  useEffect(() => {
    if (!isDragging && wasDragging.current) {
      const t = setTimeout(() => { wasDragging.current = false }, 200)
      return () => clearTimeout(t)
    }
  }, [isDragging])

  return (
    <Popover open={popoverOpen} onOpenChange={(open) => {
      if (wasDragging.current) return
      setPopoverOpen(open)
    }}>
      <PopoverTrigger asChild>
        <div
          ref={setNodeRef}
          style={style}
          {...attributes}
          {...listeners}
          title="Clique para editar o botão"
          className={`inline-flex h-8 items-center gap-1.5 px-3.5 rounded-[8px] text-sm font-medium cursor-grab active:cursor-grabbing select-none transition-all hover:brightness-110 ${bColor}${isDragging ? " opacity-50 z-50" : ""}`}
        >
          {button.emoji && <EmojiDisplay emoji={button.emoji} />}
          <span className="truncate max-w-[120px]">{button.label || "..."}</span>
          {button.style === 5 && <ExternalLink className="w-3 h-3 opacity-60" />}
        </div>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-0" align="start" side="bottom">
        <ButtonEditPopover
          button={button}
          onUpdate={onUpdate}
          onRemove={onRemove}
          availableEmojis={availableEmojis}
          isSys={isSys}
        />
      </PopoverContent>
    </Popover>
  )
}

function CampoPopover({ rotulo, dica, children }: { rotulo: string; dica?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-foreground">{rotulo}</Label>
      {children}
      {dica && <p className="text-[11px] leading-snug text-muted-foreground">{dica}</p>}
    </div>
  )
}

function ListaAcoes({ valor, onChange }: { valor: string; onChange: (id: string) => void }) {
  const { buttons, usadas } = useSys()
  if (!buttons.length) return <p className="border border-border bg-background p-2 text-xs text-muted-foreground">Esta mensagem só aceita botões de link.</p>
  return (
    <div role="radiogroup" aria-label="O que o botão faz" className="max-h-44 space-y-0.5 overflow-y-auto border border-border bg-background p-1">
      {buttons.map((s) => {
        const ativo = s.custom_id === valor
        return (
          <button
            key={s.custom_id}
            type="button"
            role="radio"
            aria-checked={ativo}
            disabled={!ativo && usadas.has(s.custom_id)}
            title={!ativo && usadas.has(s.custom_id) ? "Já tem um botão com esta ação na mensagem" : undefined}
            onClick={() => onChange(s.custom_id)}
            className={`flex w-full items-center gap-2 px-2 py-1.5 text-left text-xs transition-colors ${ativo ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-accent disabled:pointer-events-none disabled:opacity-40"}`}
          >
            <Zap className={`h-3.5 w-3.5 shrink-0 ${ativo ? "" : "text-muted-foreground"}`} />
            <span className="min-w-0 flex-1 leading-snug">{s.label}</span>
            {ativo && <Check className="h-3.5 w-3.5 shrink-0" />}
          </button>
        )
      })}
    </div>
  )
}

function ButtonEditPopover({ button, onUpdate, onRemove, availableEmojis, removeLabel }: {
  button: any
  onUpdate: (u: any) => void
  onRemove: () => void
  availableEmojis: any[]
  isSys?: boolean
  removeLabel?: string
}) {
  const { buttons, mixMode } = useSys()
  const link = button.style === 5
  const semRotulo = !button.label?.trim() && !button.emoji
  const mudarEstilo = (s: number) => {
    const updated: any = { ...button, style: s }
    if (s === 5) { delete updated.custom_id; updated.url = updated.url || "" }
    else { delete updated.url; if (!updated.custom_id) updated.custom_id = generateButtonId() }
    onUpdate(updated)
  }

  return (
    <div>
      <div className="flex min-h-[72px] items-center justify-center rounded-t-[6px] border-b border-border bg-[#2b2d31] p-4">
        <span className={`inline-flex max-w-full items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-sm font-medium ${getButtonColor(button.style, button.disabled)}`}>
          {button.emoji && <EmojiDisplay emoji={button.emoji} />}
          {button.label && <span className="truncate">{button.label}</span>}
          {semRotulo && <span className="opacity-60">vazio</span>}
          {link && <ExternalLink className="h-3 w-3 opacity-60" />}
        </span>
      </div>

      <div className="max-h-[min(26rem,60vh)] space-y-4 overflow-y-auto p-3">
        <CampoPopover rotulo="Texto" dica={semRotulo ? "Coloque um texto ou um emoji: o Discord não aceita botão vazio." : undefined}>
          <Input
            value={button.label || ""}
            maxLength={80}
            onChange={(e) => onUpdate({ ...button, label: e.target.value })}
            placeholder="Sem texto, só o emoji"
            className="h-8 text-xs"
            autoFocus
          />
        </CampoPopover>

        <CampoPopover rotulo="Emoji">
          <div className="flex items-center gap-1.5">
            <EmojiInput value={button.emoji} onChange={(emoji: any) => onUpdate({ ...button, emoji: emoji || null })} availableEmojis={availableEmojis} />
            {button.emoji && (
              <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label="Tirar o emoji" onClick={() => onUpdate({ ...button, emoji: null })}>
                <X className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </CampoPopover>

        <CampoPopover rotulo="Cor">
          <div className="grid grid-cols-5 gap-1.5">
            {([1, 2, 3, 4, 5] as const).filter((s) => s === 5 || !mixMode || buttons.length > 0).map((s) => (
              <button
                key={s}
                type="button"
                aria-label={BUTTON_STYLES[s].label}
                aria-pressed={button.style === s}
                onClick={() => mudarEstilo(s)}
                className={`flex h-8 items-center justify-center rounded-[6px] transition-all ${BUTTON_STYLES[s].cls} ${button.style === s ? "ring-2 ring-primary ring-offset-2 ring-offset-popover" : "opacity-60 hover:opacity-100"}`}
              >
                {s === 5 ? <Link2 className="h-3.5 w-3.5" /> : button.style === s ? <Check className="h-3.5 w-3.5" /> : null}
              </button>
            ))}
          </div>
        </CampoPopover>

        {link ? (
          <CampoPopover rotulo="Link">
            <Input value={button.url || ""} onChange={(e) => onUpdate({ ...button, url: e.target.value })} placeholder="https://… ou {link}" className="h-8 font-mono text-xs" />
          </CampoPopover>
        ) : (
          <CampoPopover rotulo="O que faz">
            <ListaAcoes valor={button.custom_id || ""} onChange={(custom_id) => onUpdate({ ...button, custom_id })} />
          </CampoPopover>
        )}

        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-foreground">Clicável</p>
            <p className="text-[11px] text-muted-foreground">Desligado, o botão aparece apagado.</p>
          </div>
          <Switch checked={button.disabled !== true} onCheckedChange={(v: boolean) => onUpdate({ ...button, disabled: v ? undefined : true })} />
        </div>
      </div>

      <div className="border-t border-border p-1.5">
        <button
          type="button"
          onClick={onRemove}
          className="flex w-full items-center gap-2 px-2 py-1.5 text-left text-xs text-destructive/80 transition-colors hover:text-destructive"
        >
          <Trash2 className="h-3.5 w-3.5" />
          {removeLabel || "Remover botão"}
        </button>
      </div>
    </div>
  )
}

export type BotaoComando = { label?: string; emoji?: any; style?: number }

export function EditorBotao({ padrao, valor, onChange, availableEmojis, disabled }: {
  padrao: { texto: string | null; emoji: string | null; estilo: number | null }
  valor: BotaoComando | null
  onChange: (v: BotaoComando | null) => void
  availableEmojis: any[]
  disabled?: boolean
}) {
  const v = valor || {}
  const texto = v.label ?? padrao.texto ?? "{texto}"
  const emoji = v.emoji === undefined ? padrao.emoji : v.emoji
  const estilo = v.style ?? padrao.estilo ?? 2
  const mudar = (p: BotaoComando) => onChange({ ...v, ...p })
  const ctx = useMemo(() => ({ buttons: [], selects: [], mixMode: true, imageUrl: null, emojis: availableEmojis, placeholders: [], usadas: new Set<string>() }), [availableEmojis])
  return (
    <SystemContext.Provider value={ctx}>
      <TooltipProvider delayDuration={300}>
        <div className={`grid gap-4 md:grid-cols-[minmax(0,1fr)_260px] ${disabled ? "pointer-events-none opacity-70" : ""}`}>
          <div className="grid gap-4 sm:grid-cols-2">
            <CampoPopover rotulo="Texto" dica={padrao.texto === null ? "{texto} é o que o bot escreve sozinho (ex.: 1/3)." : undefined}>
              <Input value={texto} maxLength={80} onChange={(e) => mudar({ label: e.target.value })} placeholder="Sem texto, só o emoji" />
            </CampoPopover>
            <CampoPopover rotulo="Emoji">
              <div className="flex items-center gap-1.5">
                <EmojiInput value={emoji} onChange={(e: any) => mudar({ emoji: e || null })} availableEmojis={availableEmojis} />
                {emoji && (
                  <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label="Tirar o emoji" onClick={() => mudar({ emoji: null })}>
                    <X className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </CampoPopover>
            <CampoPopover rotulo="Cor" dica={padrao.estilo === null && !v.style ? "Hoje a cor muda conforme a situação. Se escolher uma, ela fica fixa." : undefined}>
              <div className="grid grid-cols-4 gap-1.5">
                {[1, 2, 3, 4].map((s) => {
                  const ativo = v.style ? v.style === s : padrao.estilo === s
                  return (
                    <button key={s} type="button" aria-label={BUTTON_STYLES[s].label} aria-pressed={ativo} onClick={() => mudar({ style: s })} className={`flex h-8 items-center justify-center rounded-[6px] transition-all ${BUTTON_STYLES[s].cls} ${ativo ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : "opacity-60 hover:opacity-100"}`}>
                      {ativo && <Check className="h-3.5 w-3.5" />}
                    </button>
                  )
                })}
              </div>
            </CampoPopover>
          </div>
          <div className="flex min-h-[96px] items-center justify-center rounded-[12px] bg-[#2b2d31] p-4">
            <span className={`inline-flex max-w-full items-center gap-1.5 rounded-[6px] px-3.5 py-1.5 text-sm font-medium ${getButtonColor(estilo)}`}>
              {emoji && <EmojiDisplay emoji={emoji} />}
              {texto && <span className="truncate">{texto.replace("{texto}", "Texto do bot")}</span>}
              {!emoji && !texto && <span className="opacity-60">vazio</span>}
            </span>
          </div>
        </div>
      </TooltipProvider>
    </SystemContext.Provider>
  )
}

function MenuDoSistema({ menu, sistema, onUpdate, availableEmojis }: { menu: any; sistema?: SysSelect; onUpdate: (m: any) => void; availableEmojis: any[] }) {
  const padrao = sistema?.opcoes || []
  const opcoes: SysOpcao[] = menu?.options?.length ? menu.options : padrao
  const ocultas = padrao.filter((o) => !opcoes.some((x) => x.value === o.value))
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }))
  const mudar = (options: SysOpcao[]) => onUpdate({ ...menu, options })
  const soltar = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    mudar(arrayMove([...opcoes], opcoes.findIndex((o) => o.value === active.id), opcoes.findIndex((o) => o.value === over.id)))
  }
  return (
    <div className="space-y-2">
      <CampoPopover rotulo="Texto do menu fechado">
        <Input value={menu?.placeholder || ""} onChange={(e) => onUpdate({ ...menu, placeholder: e.target.value })} placeholder="Selecione uma opção..." maxLength={150} className="h-9 text-xs" />
      </CampoPopover>
      {padrao.length > 0 ? (
        <>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={soltar}>
            <SortableContext items={opcoes.map((o) => o.value)} strategy={verticalListSortingStrategy}>
              <div className="space-y-1">
                {opcoes.map((o, i) => (
                  <SortableSelectOption
                    key={o.value}
                    id={o.value}
                    opt={o}
                    fixa
                    onUpdate={(novo: any) => mudar(opcoes.map((x, k) => (k === i ? novo : x)))}
                    onRemove={() => opcoes.length > 1 && mudar(opcoes.filter((_, k) => k !== i))}
                    availableEmojis={availableEmojis}
                    disabled={false}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
          {ocultas.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] text-muted-foreground">Escondidas:</span>
              {ocultas.map((o) => (
                <button key={o.value} type="button" onClick={() => mudar([...opcoes, o])} className="inline-flex items-center gap-1 border border-dashed border-border px-2 py-0.5 text-[11px] text-muted-foreground transition-colors hover:border-primary hover:text-foreground">
                  <Plus className="h-3 w-3" /> {o.label}
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <p className="text-[11px] text-muted-foreground">As opções são preenchidas pelo bot na hora.</p>
      )}
    </div>
  )
}

function SortableSelectOption({ id, opt, onUpdate, onRemove, availableEmojis, disabled, fixa }: {
  fixa?: boolean
  id: string
  opt: any
  onUpdate: (u: any) => void
  onRemove: () => void
  availableEmojis: any[]
  disabled: boolean
}) {
  const [popoverOpen, setPopoverOpen] = useState(false)
  const wasDragging = useRef(false)
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id })
  const style = { transform: CSS.Transform.toString(transform), transition }

  useEffect(() => {
    if (isDragging) {
      wasDragging.current = true
      setPopoverOpen(false)
    }
  }, [isDragging])

  useEffect(() => {
    if (!isDragging && wasDragging.current) {
      const t = setTimeout(() => { wasDragging.current = false }, 200)
      return () => clearTimeout(t)
    }
  }, [isDragging])

  return (
    <Popover open={popoverOpen} onOpenChange={(open) => {
      if (wasDragging.current) return
      setPopoverOpen(open)
    }}>
      <PopoverTrigger asChild>
        <div
          ref={setNodeRef}
          style={style}
          {...attributes}
          {...listeners}
          className={`flex cursor-grab select-none items-center gap-2 border border-border px-2.5 py-1.5 transition-colors active:cursor-grabbing ${isDragging ? "z-50 opacity-50 " : ""}${disabled ? "text-muted-foreground" : "bg-background hover:border-forte"}`}>
            {opt.emoji && <EmojiDisplay emoji={opt.emoji} />}
            <div className="flex-1 min-w-0">
              <span className="text-sm truncate block">{opt.label || "..."}</span>
              {opt.description && <span className="text-[11px] text-muted-foreground truncate block">{opt.description}</span>}
            </div>
            {opt.default && (
              <Badge className="text-[11px] px-1 h-4 bg-[#5865F2]/20 text-[#5865F2] border-[#5865F2]/30">Padrão</Badge>
            )}
          </div>
      </PopoverTrigger>
      <PopoverContent className="w-56 p-3 space-y-2" align="start">
        <div className="space-y-1">
          <Label className="rotulo text-muted-foreground">Nome</Label>
          <Input
            value={opt.label || ""}
            onChange={(e) => onUpdate({ ...opt, label: e.target.value })}
            className="h-7 text-xs"
            autoFocus
          />
        </div>
        <div className="space-y-1">
          <Label className="rotulo text-muted-foreground">Descrição</Label>
          <Input
            value={opt.description || ""}
            onChange={(e) => onUpdate({ ...opt, description: e.target.value || null })}
            placeholder="Opcional"
            className="h-7 text-xs"
          />
        </div>
        <div className="space-y-1">
          <Label className="rotulo text-muted-foreground">Emoji</Label>
          <EmojiInput
            value={opt.emoji}
            onChange={(emoji: any) => onUpdate({ ...opt, emoji })}
            availableEmojis={availableEmojis}
          />
        </div>
        {!fixa && (
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">Padrão</span>
          <Switch
            checked={opt.default === true}
            onCheckedChange={(v: boolean) => onUpdate({ ...opt, default: v || false })}
            className="scale-75"
          />
        </div>
        )}
        <Separator />
        <button
          onClick={onRemove}
          className="w-full text-left flex items-center gap-2 px-1 py-1 text-xs text-destructive/70 hover:text-destructive transition-colors"
        >
          <Trash2 className="w-3 h-3" />
          {fixa ? "Esconder opção" : "Remover opção"}
        </button>
      </PopoverContent>
    </Popover>
  )
}

function InlineFile({ comp, onUpdate }: { comp: any; onUpdate: (c: any) => void }) {
  return (
    <div className="flex items-center gap-3 p-2.5 bg-secondary border border-border">
      <FileIcon className="w-8 h-8 text-muted-foreground flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <Input
          value={comp.file?.url || ""}
          onChange={(e) => onUpdate({ ...comp, file: { url: e.target.value } })}
          placeholder="attachment://arquivo.pdf"
          className="h-7 text-xs font-mono"
        />
      </div>
      <div className="flex items-center gap-1.5 flex-shrink-0">
        <Switch
          checked={comp.spoiler === true}
          onCheckedChange={(v: boolean) => onUpdate({ ...comp, spoiler: v || undefined })}
          className="scale-75"
        />
        <span className="text-[11px] text-muted-foreground">Spoiler</span>
      </div>
    </div>
  )
}

export function EmojiDisplay({ emoji }: { emoji: any }) {
  const { emojis } = useSys()
  if (!emoji) return null
  const ref = typeof emoji === "string" ? emoji.match(/^\{emoji:([a-zA-Z0-9_]+)\}$/) : null
  if (ref) {
    const e = emojis.find((x: any) => x.nome === ref[1])
    if (e?.url) return <img src={e.url} alt={`:${ref[1]}:`} className="w-4 h-4 inline-block object-contain" />
    if (e?.formato) return <span className="text-sm leading-none">{e.formato}</span>
  }
  if (typeof emoji === "string") return <span className="text-sm leading-none">{emoji}</span>
  if (emoji.id) {
    const animated = emoji.animated || false
    const url = `https://cdn.discordapp.com/emojis/${emoji.id}.${animated ? "gif" : "webp"}?size=48`
    return <img src={url} alt={`:${emoji.name}:`} className="w-4 h-4 inline-block object-contain" />
  }
  return <span className="text-sm leading-none">{emoji.name || ""}</span>
}

function PlaceholdersBar({ placeholders, availableEmojis, extras, onFechar }: { placeholders: { key: string; description: string }[]; availableEmojis: any[]; extras?: React.ReactNode; onFechar: () => void }) {
  const bot = availableEmojis
    .filter((e: any) => e.url || e.id)
    .map((e: any) => ({ nome: e.nome, url: e.url || `https://cdn.discordapp.com/emojis/${e.id}.${e.animated ? "gif" : "webp"}?size=48`, label: e.label, grupo: e.grupo, pendente: e.pendente }))
  const padrao = availableEmojis.filter((e: any) => !e.url && !e.id).map((e: any) => ({ nome: e.nome, formato: e.formato }))
  return (
    <div className="space-y-2 border border-border bg-card p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 rotulo text-muted-foreground">
          <Info className="h-3.5 w-3.5" /> Variáveis · clique para copiar
        </span>
        <div className="flex items-center gap-1">
          {availableEmojis.length > 0 && <EmojiPicker bot={bot} padrao={padrao} align="end" />}
          {extras}
          <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Fechar" onClick={onFechar}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <PlaceholderChips placeholders={placeholders.map((p) => ({ chave: p.key, descricao: p.description, exemplo: "" }))} />
    </div>
  )
}

function emojiParaTexto(value: any): string {
  if (!value) return ""
  if (typeof value === "string") return value
  if (value.id) return `<${value.animated ? "a" : ""}:${value.name || "emoji"}:${value.id}>`
  return value.name ? `{emoji:${value.name}}` : ""
}

export function EmojiInput({ value, onChange, availableEmojis }: {
  value: any
  onChange: (emoji: any) => void
  availableEmojis: any[]
}) {
  const [aberto, setAberto] = useState(false)
  const texto = useMemo(() => emojiParaTexto(value), [value])
  const nome = useMemo(() => texto.match(/^\{emoji:([\w-]+)\}$/)?.[1] ?? texto.match(/^<a?:(\w+):\d+>$/)?.[1] ?? null, [texto])
  const usar = (v: any) => {
    onChange(v)
    setAberto(false)
  }

  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex h-8 min-w-0 flex-1 items-center gap-2 overflow-hidden border border-border bg-background px-2 text-left text-xs transition-colors hover:bg-muted"
        >
          {value ? (
            <>
              <span className="flex h-5 w-5 shrink-0 items-center justify-center"><EmojiDisplay emoji={value} /></span>
              <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-muted-foreground">{nome ? `:${nome}:` : texto}</span>
            </>
          ) : (
            <>
              <Smile className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="flex-1 truncate text-muted-foreground">Escolher emoji</span>
            </>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(20rem,calc(100vw-2rem))] p-2" align="end">
        <GradeEmojis emojis={availableEmojis} atual={nome} onEscolher={(e) => usar(e.url || e.id ? `{emoji:${e.nome}}` : e.formato)} onTexto={usar} />
        {value && (
          <button type="button" onClick={() => usar(null)} className="mt-2 w-full border-t border-border px-1 pt-2 text-left text-xs text-muted-foreground transition-colors hover:text-foreground">
            Tirar o emoji
          </button>
        )}
      </PopoverContent>
    </Popover>
  )
}

