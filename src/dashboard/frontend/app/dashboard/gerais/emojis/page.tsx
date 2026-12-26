"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Check, CheckSquare, Copy, Loader2, RefreshCw, Search, Smile, Sparkles, Trash2, X } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, GlassPanel, Section, StatTile, Carregando } from "@/components/dash-ui";
import { EmojiUploadDialog } from "@/components/v2/emoji-upload-dialog";
import { confirmar } from "@/components/Confirmar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";
import { api } from "@/lib/api";
import type { AppEmoji } from "@/lib/types-v2";
import { cn } from "@/lib/utils";

type Resposta = { sucesso: boolean; emojis: AppEmoji[]; emojisPadrao: Record<string, string>; stats?: { count: number; ready: boolean } };

function copiar(texto: string, rotulo: string) {
	navigator.clipboard
		?.writeText(texto)
		.then(() => toast.success(`Copiado: ${rotulo}`))
		.catch(() => toast.error("Não deu para copiar."));
}

export default function EmojisPage() {
	const { can } = useAuth();
	const podeEditar = can("gerenciar_emojis");
	const [dados, setDados] = useState<Resposta | null>(null);
	const [erro, setErro] = useState<string | null>(null);
	const [q, setQ] = useState("");
	const [recarregando, setRecarregando] = useState(false);
	const [selecionando, setSelecionando] = useState(false);
	const [marcados, setMarcados] = useState<string[]>([]);
	const [apagando, setApagando] = useState(0);

	useEffect(() => {
		api
			.get("/api/emojis")
			.then((r: Resposta) => setDados(r))
			.catch((e: any) => setErro(e?.message || "Erro ao carregar"));
	}, []);

	const filtro = q.trim().toLowerCase();
	const emojis = useMemo(() => (dados?.emojis ?? []).filter((e) => e.name.toLowerCase().includes(filtro)), [dados, filtro]);
	const padroes = useMemo(() => {
		const enviados = new Set((dados?.emojis ?? []).map((e) => e.name));
		return Object.entries(dados?.emojisPadrao ?? {})
			.filter(([nome]) => nome.includes(filtro))
			.map(([nome, unicode]) => ({ nome, unicode, personalizado: enviados.has(nome) }));
	}, [dados, filtro]);

	const recarregar = async () => {
		try {
			setRecarregando(true);
			setDados(await api.post("/api/emojis/recarregar", {}));
			toast.success("Emojis recarregados do Discord.");
		} catch (e: any) {
			toast.error(e?.message || "Erro ao recarregar.");
		} finally {
			setRecarregando(false);
		}
	};
	const remover = async (lista: AppEmoji[]) => {
		const um = lista.length === 1;
		const ok = await confirmar({
			titulo: um ? `Apagar :${lista[0].name}:?` : `Apagar ${lista.length} emojis?`,
			descricao: "Eles são apagados da aplicação no Discord e não dá para desfazer. Mensagens que usam voltam ao emoji padrão.",
			acao: "Apagar",
			perigo: true,
		});
		if (!ok) return;
		let falhas = 0;
		for (const [i, e] of lista.entries()) {
			setApagando(lista.length - i);
			try {
				await api.delete(`/api/emojis/${e.id}`);
				setDados((d) => (d ? { ...d, emojis: d.emojis.filter((x) => x.id !== e.id) } : d));
				setMarcados((m) => m.filter((id) => id !== e.id));
			} catch {
				falhas++;
			}
		}
		setApagando(0);
		if (falhas) toast.error(`${falhas} ${falhas === 1 ? "emoji não foi apagado" : "emojis não foram apagados"}. Tente de novo.`);
		else {
			toast.success(um ? "Emoji apagado" : `${lista.length} emojis apagados`);
			setSelecionando(false);
		}
	};
	const alternar = (id: string) => setMarcados((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				eyebrow="Bot"
				title="Emojis"
				description="Emojis da aplicação do bot. Use em qualquer mensagem como {emoji:nome}; quem sobe aqui já fica disponível na hora."
				icon={Smile}
				actions={
					<div className="flex items-center gap-2">
						<Button variant="outline" size="sm" onClick={recarregar} disabled={recarregando || !podeEditar}>
							<RefreshCw className={cn("mr-2 h-4 w-4", recarregando && "animate-spin")} /> Recarregar
						</Button>
						{podeEditar && (
							<EmojiUploadDialog onCreated={(e) => setDados((d) => (d ? { ...d, emojis: [...d.emojis.filter((x) => x.name !== e.name), e].sort((a, b) => a.name.localeCompare(b.name)) } : d))} />
						)}
					</div>
				}
			/>

			<div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
				<StatTile icon={Smile} label="Emojis enviados" value={dados?.emojis.length ?? "-"} />
				<StatTile icon={Sparkles} label="Nomes usados pelo bot" value={Object.keys(dados?.emojisPadrao ?? {}).length || "-"} tone="amber" />
				<StatTile icon={Check} label="Personalizados" value={padroes.filter((p) => p.personalizado).length} tone="muted" />
			</div>

			<div className="flex flex-wrap items-center gap-2">
				<div className="relative w-full sm:w-80">
					<Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
					<Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar pelo nome" className="pl-8" />
				</div>
				{podeEditar && !!dados?.emojis.length && (
					<Button variant="outline" size="sm" className="h-10" onClick={() => (setSelecionando(!selecionando), setMarcados([]))}>
						{selecionando ? <X className="mr-2 h-4 w-4" /> : <CheckSquare className="mr-2 h-4 w-4" />}
						{selecionando ? "Cancelar" : "Selecionar"}
					</Button>
				)}
				{selecionando && (
					<>
						<Button variant="outline" size="sm" className="h-10" onClick={() => setMarcados(marcados.length === emojis.length ? [] : emojis.map((e) => e.id))}>
							{marcados.length === emojis.length ? "Limpar seleção" : "Selecionar todos"}
						</Button>
						<Button variant="destructive" size="sm" className="h-10" disabled={!marcados.length || !!apagando} onClick={() => remover(dados?.emojis.filter((e) => marcados.includes(e.id)) || [])}>
							{apagando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
							{apagando ? `Faltam ${apagando}` : `Apagar ${marcados.length || ""}`}
						</Button>
					</>
				)}
			</div>

			{erro ? (
				<EmptyState icon={AlertTriangle} title="Não consegui carregar" description={erro} />
			) : !dados ? (
				<Carregando />
			) : (
				<>
					<Section label="Emojis da aplicação">
						{emojis.length === 0 ? (
							<GlassPanel>
								<EmptyState icon={Smile} title={q ? "Nenhum emoji encontrado" : "Nenhum emoji ainda"} description={q ? undefined : "Clique em Adicionar emojis e escolha quantas imagens quiser."} />
							</GlassPanel>
						) : (
							<div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6 2xl:grid-cols-8">
								{emojis.map((e) => (
									<div
										key={e.id}
										className={cn(
											"group relative flex flex-col items-center gap-2 border bg-card p-4 transition-colors hover:border-forte",
											marcados.includes(e.id) ? "border-primary bg-secondary" : "border-border"
										)}
									>
										{selecionando && (
											<button type="button" aria-pressed={marcados.includes(e.id)} aria-label={`Selecionar ${e.name}`} className="absolute inset-0 z-10" onClick={() => alternar(e.id)} />
										)}
										<img src={e.url} alt={e.name} loading="lazy" className="h-12 w-12 object-contain" />
										<p className="w-full truncate text-center font-mono text-xs" title={e.name}>
											{e.name}
										</p>
										<div className="flex gap-1 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
											<Button variant="ghost" size="icon" className="h-7 w-7" title="Copiar placeholder" onClick={() => copiar(`{emoji:${e.name}}`, `{emoji:${e.name}}`)}>
												<Copy className="h-3.5 w-3.5" />
											</Button>
											{podeEditar && (
												<Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" title="Remover" onClick={() => remover([e])}>
													<Trash2 className="h-3.5 w-3.5" />
												</Button>
											)}
										</div>
										{e.animated && (
											<Badge variant="secondary" className="absolute right-2 top-2 px-1.5">
												GIF
											</Badge>
										)}
									</div>
								))}
							</div>
						)}
					</Section>

					<Section label="Nomes usados pelo bot">
						<GlassPanel
							description="O bot usa estes nomes nas mensagens. Suba um emoji com o mesmo nome para trocar o emoji padrão pelo seu."
							bodyClassName="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5"
						>
							{padroes.map((p) => (
								<button
									key={p.nome}
									type="button"
									onClick={() => copiar(`{emoji:${p.nome}}`, `{emoji:${p.nome}}`)}
									className={cn(
										"flex items-center gap-2 border px-3 py-2 text-left text-sm transition-colors",
										p.personalizado ? "border-primary bg-secondary" : "border-border bg-background hover:border-forte"
									)}
								>
									<span className="text-lg leading-none">{p.unicode}</span>
									<span className="min-w-0 flex-1 truncate font-mono text-xs">{p.nome}</span>
									{p.personalizado && <Check className="h-3.5 w-3.5 shrink-0" />}
								</button>
							))}
						</GlassPanel>
					</Section>
				</>
			)}

		</div>
	);
}
