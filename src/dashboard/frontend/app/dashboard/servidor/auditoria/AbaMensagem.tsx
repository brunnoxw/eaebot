"use client";

import { MessageSquareText, RotateCcw, Smile, Text } from "lucide-react";
import { useMemo, useState } from "react";
import { GlassPanel, Segmentos } from "@/components/dash-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { EditorMensagem } from "@/components/v2/EditorMensagem";
import { CampoTexto } from "@/components/v2/campo-texto";
import { ComponentePreview, EmojiView, fillPreview, type PreviewCtx } from "@/components/v2/discord-preview";
import { GradeEmojis, type EmojiGrade } from "@/components/v2/grade-emojis";
import { cn } from "@/lib/utils";
import { montarRegistro, type Config, type Foto, type Personalizado, type Resposta, type TipoAcao } from "./tipos";

const FOTO = "https://cdn.discordapp.com/embed/avatars/0.png";

function LinhaTipo({ tipo, valor, onChange, emojis, ctx, disabled }: { tipo: TipoAcao; valor?: Personalizado; onChange: (v: Personalizado | null) => void; emojis: EmojiGrade[]; ctx: PreviewCtx; disabled: boolean }) {
	const [aberto, setAberto] = useState(false);
	const mudar = (p: Personalizado) => {
		const novo = Object.fromEntries(Object.entries({ ...valor, ...p }).filter(([k, v]) => v && v !== tipo[k as "nome" | "emoji"]));
		onChange(Object.keys(novo).length ? novo : null);
	};
	const escolher = (emoji: string) => {
		mudar({ emoji });
		setAberto(false);
	};
	return (
		<div className="flex items-center gap-2 border border-border bg-background p-2">
			<Popover open={aberto} onOpenChange={setAberto}>
				<PopoverTrigger asChild>
					<button type="button" disabled={disabled} aria-label={`Emoji de ${tipo.nome}`} title="Trocar emoji" className="flex h-9 w-9 shrink-0 items-center justify-center border border-border transition-colors hover:border-primary disabled:pointer-events-none">
						<EmojiView value={valor?.emoji || tipo.emoji} ctx={ctx} />
					</button>
				</PopoverTrigger>
				<PopoverContent align="start" className="w-72 p-2">
					<GradeEmojis emojis={emojis} onEscolher={(e) => escolher(`{emoji:${e.nome}}`)} onTexto={escolher} />
				</PopoverContent>
			</Popover>
			<Input value={valor?.nome ?? ""} placeholder={tipo.nome} maxLength={60} disabled={disabled} aria-label={`Nome de ${tipo.nome}`} onChange={(e) => mudar({ nome: e.target.value })} className="h-9 min-w-0 flex-1" />
			{valor && !disabled && (
				<Button size="icon" variant="ghost" className="h-9 w-9 shrink-0" aria-label={`Voltar ${tipo.nome} ao padrão`} title="Voltar ao padrão" onClick={() => onChange(null)}>
					<RotateCcw className="h-3.5 w-3.5" />
				</Button>
			)}
		</div>
	);
}

export function AbaMensagem({ dados, config, set, podeEditar, ctx }: { dados: Resposta; config: Config; set: (p: Partial<Config>) => void; podeEditar: boolean; ctx: PreviewCtx }) {
	const categorias = dados.categorias.filter((c) => dados.tipos.some((t) => t.categoria === c.valor));
	const [categoria, setCategoria] = useState(categorias[0]?.valor ?? "");
	const emojis = useMemo<EmojiGrade[]>(
		() => [...ctx.emojis.map((e) => ({ nome: e.name, id: e.id, formato: e.formato, url: e.url })), ...Object.entries(ctx.emojisPadrao).filter(([nome]) => !ctx.emojis.some((e) => e.name === nome)).map(([nome, formato]) => ({ nome, formato }))],
		[ctx.emojis, ctx.emojisPadrao]
	);
	const modelo = config.registro ?? dados.registro.padrao;
	const exemplos = useMemo(
		() =>
			dados.registro.exemplos.map((e) => {
				const tipo = dados.tipos.find((t) => t.chave === e.chave);
				const pessoal = config.tipos[e.chave];
				const vars = { ...e.vars, emoji_acao: fillPreview(pessoal?.emoji || tipo?.emoji || "", ctx), acao: pessoal?.nome || tipo?.nome || e.vars.acao };
				return fillPreview(montarRegistro(modelo, vars, dados.registro.opcionais), ctx);
			}),
		[dados, config.tipos, modelo, ctx]
	);
	const def = useMemo(
		() => ({ ...dados.mensagem, placeholders: dados.mensagem.placeholders.map((p) => (p.chave === "registros" ? { ...p, exemplo: exemplos.slice(0, 2).join("\n\n") } : p)) }),
		[dados.mensagem, exemplos]
	);
	const mudarTipo = (chave: string, v: Personalizado | null) => {
		const { [chave]: _, ...resto } = config.tipos;
		set({ tipos: v ? { ...resto, [chave]: v } : resto });
	};

	return (
		<div className="space-y-6">
			<GlassPanel
				title="Texto de cada registro"
				description="Uma linha some sozinha quando a ação não tem aquela informação, como o motivo."
				icon={Text}
				action={
					podeEditar && config.registro !== null ? (
						<Button size="sm" variant="ghost" onClick={() => set({ registro: null })}>
							<RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Restaurar
						</Button>
					) : undefined
				}
			>
				<div className="mb-5 flex flex-wrap items-center gap-3">
					<span className="text-sm">Foto ao lado de cada registro</span>
					<Segmentos<Foto>
						valor={config.foto}
						onChange={(foto) => set({ foto })}
						disabled={!podeEditar}
						opcoes={[
							{ id: "autor", label: "De quem fez" },
							{ id: "alvo", label: "De quem sofreu" },
							{ id: "nenhuma", label: "Sem foto" },
						]}
					/>
				</div>
				<div className="grid items-start gap-5 lg:grid-cols-2">
					<div className={cn("min-w-0", !podeEditar && "pointer-events-none opacity-70")}>
						<CampoTexto valor={modelo} onChange={(v) => set({ registro: v === dados.registro.padrao ? null : v })} variaveis={dados.registro.variaveis} emojis={emojis} />
					</div>
					<div className="dark min-w-0 rounded-[8px] bg-[#313338] p-4 text-foreground">
						<ComponentePreview comp={{ type: 17, accent_color: dados.previa.cor, components: exemplos.flatMap((content, i) => [...(i ? [{ type: 14, divider: true, spacing: 1 }] : []), config.foto === "nenhuma" ? { type: 10, content } : { type: 9, components: [{ type: 10, content }], accessory: { type: 11, media: { url: FOTO } } }]) }} ctx={ctx} />
					</div>
				</div>
			</GlassPanel>

			<GlassPanel title="Emoji e nome de cada ação" description="Valem no Discord e nesta página. Deixe o nome vazio para usar o padrão." icon={Smile} bodyClassName="space-y-4">
				<Segmentos valor={categoria} onChange={setCategoria} opcoes={categorias.map((c) => ({ id: c.valor, label: c.label }))} />
				<div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
					{dados.tipos
						.filter((t) => t.categoria === categoria)
						.map((t) => (
							<LinhaTipo key={t.chave} tipo={t} valor={config.tipos[t.chave]} onChange={(v) => mudarTipo(t.chave, v)} emojis={emojis} ctx={ctx} disabled={!podeEditar} />
						))}
				</div>
			</GlassPanel>

			<GlassPanel title="Mensagem do /auditoria" description="O cartão que aparece no Discord, com os botões e os filtros." icon={MessageSquareText}>
				<EditorMensagem
					def={def}
					value={config.mensagem}
					onChange={(mensagem) => set({ mensagem })}
					onRestaurar={() => set({ mensagem: null })}
					disabled={!podeEditar}
					efemera
					cor={dados.previa.cor}
					botName={dados.previa.bot_nome}
					botAvatar={dados.previa.bot_avatar}
				/>
			</GlassPanel>
		</div>
	);
}
