"use client";

import { useEffect, useMemo, useState } from "react";
import {
	Blocks,
	ChevronDown,
	Eye,
	Hash,
	Loader2,
	MessageSquare,
	MousePointerClick,
	Plus,
	Send,
	Settings2,
	ShieldAlert,
	Trash2,
	Undo2,
} from "lucide-react";
import { SeletorCor } from "@/components/SeletorCor";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, GlassPanel, Section, SettingRow, Campo, Carregando } from "@/components/dash-ui";
import { ChannelPicker } from "@/components/seletores";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { EditorBotao } from "./EditorBotao";
import { Previa } from "./Previa";
import { EditorMensagem } from "@/components/v2/EditorMensagem";
import { novoBotao, novoPainel, type Botao, type Painel, type Resposta } from "./tipos";

function pendencia(p: Painel, cargosPermitidos: Set<string>) {
	if (!p.nome.trim()) return "Dê um nome ao painel.";
	if (!p.canalID) return "Escolha o canal.";
	if (!p.titulo.trim() && !p.texto.trim()) return "Escreva um título ou um texto.";
	if (!p.botoes.length) return "Adicione pelo menos um botão.";
	for (let i = 0; i < p.botoes.length; i++) {
		const b = p.botoes[i];
		if (!b.cargoID) return `Escolha o cargo do botão ${i + 1}.`;
		if (!cargosPermitidos.has(b.cargoID)) return `Troque o cargo do botão ${i + 1}.`;
		if (!b.rotulo.trim() && !b.emoji.nome) return `Coloque nome ou emoji no botão ${i + 1}.`;
	}
	return null;
}

export default function CargosBotaoPage() {
	const { toast } = useToast();
	const [carregando, setCarregando] = useState(true);
	const [dados, setDados] = useState<Resposta | null>(null);
	const [atual, setAtual] = useState<Painel | null>(null);
	const [original, setOriginal] = useState<Painel | null>(null);
	const [publicando, setPublicando] = useState(false);
	const [excluindo, setExcluindo] = useState(false);
	const [confirmarExclusao, setConfirmarExclusao] = useState(false);

	const abrir = (painel: Painel | null) => {
		setAtual(painel);
		setOriginal(painel);
	};

	useEffect(() => {
		api
			.get("/api/cargos-botao")
			.then((res: Resposta) => {
				setDados(res);
				abrir(res.paineis[0] ?? null);
			})
			.catch((e: any) => toast({ title: "Erro ao carregar", description: e?.message, variant: "destructive" }))
			.finally(() => setCarregando(false));
	}, []);

	const permitidos = useMemo(
		() => new Set((dados?.cargos || []).filter((c) => !c.bloqueio).map((c) => c.id)),
		[dados]
	);
	const bloqueados = useMemo(() => (dados?.cargos || []).filter((c) => c.bloqueio), [dados]);

	const cabecalho = (acoes?: React.ReactNode) => (
		<PageHeader
			eyebrow="Membros"
			title="Cargos por Botão"
			description="Mande uma mensagem num canal com botões: quem clicar ganha o cargo."
			icon={MousePointerClick}
			actions={acoes}
		/>
	);

	if (!dados) {
		return (
			<div className="space-y-6 p-4 md:p-6">
				{cabecalho()}
				{carregando ? <Carregando /> : <EmptyState icon={ShieldAlert} title="Não consegui carregar" description="Recarregue a página para tentar de novo." />}
			</div>
		);
	}

	const alterado = !!atual && JSON.stringify(atual) !== JSON.stringify(original);
	const falta = atual ? pendencia(atual, permitidos) : null;

	const trocarPara = (painel: Painel) => {
		if (alterado) {
			toast({ title: "Publique ou descarte as alterações primeiro" });
			return;
		}
		abrir(painel);
	};
	const set = (parte: Partial<Painel>) => setAtual((p) => (p ? { ...p, ...parte } : p));
	const setBotoes = (fn: (botoes: Botao[]) => Botao[]) => setAtual((p) => (p ? { ...p, botoes: fn(p.botoes) } : p));
	const mover = (i: number, passo: -1 | 1) =>
		setBotoes((lista) => {
			const nova = [...lista];
			[nova[i], nova[i + passo]] = [nova[i + passo], nova[i]];
			return nova;
		});

	const publicar = async () => {
		if (!atual) return;
		try {
			setPublicando(true);
			const res = atual.id
				? await api.put(`/api/cargos-botao/${atual.id}`, atual)
				: await api.post("/api/cargos-botao", atual);
			const salvo: Painel = res.painel;
			setDados((d) =>
				d
					? {
							...d,
							paineis: atual.id ? d.paineis.map((p) => (p.id === salvo.id ? salvo : p)) : [...d.paineis, salvo],
						}
					: d
			);
			abrir(salvo);
			toast({ title: atual.id ? "Mensagem atualizada" : "Mensagem publicada", description: res.aviso || undefined });
		} catch (e: any) {
			toast({ title: "Não deu para publicar", description: e?.message, variant: "destructive" });
		} finally {
			setPublicando(false);
		}
	};

	const excluir = async () => {
		if (!atual?.id) return;
		try {
			setExcluindo(true);
			await api.delete(`/api/cargos-botao/${atual.id}`);
			const resto = dados.paineis.filter((p) => p.id !== atual.id);
			setDados({ ...dados, paineis: resto });
			abrir(resto[0] ?? null);
			toast({ title: "Painel e mensagem apagados" });
		} catch (e: any) {
			toast({ title: "Não deu para apagar", description: e?.message, variant: "destructive" });
		} finally {
			setExcluindo(false);
		}
	};

	return (
		<div className="space-y-6 p-4 md:p-6">
			{cabecalho(
				<Button variant="outline" onClick={() => trocarPara(novoPainel())}>
					<Plus className="mr-2 h-4 w-4" />
					Novo painel
				</Button>
			)}

			{dados.paineis.length > 0 && (
				<div role="group" aria-label="Painéis" className="flex flex-wrap gap-px">
					{dados.paineis.map((p) => (
						<button
							key={p.id}
							type="button"
							aria-pressed={atual?.id === p.id}
							onClick={() => atual?.id !== p.id && trocarPara(p)}
							className={cn(
								"min-w-0 max-w-full border px-4 py-2.5 text-left transition-colors",
								atual?.id === p.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-forte"
							)}
						>
							<span className="block truncate text-sm font-semibold">{p.nome}</span>
							<span className="mt-0.5 flex items-center gap-1 font-mono text-xs opacity-80">
								<Hash className="h-3 w-3 shrink-0" />
								<span className="truncate">{dados.canais.find((c) => c.id === p.canalID)?.nome ?? "canal apagado"}</span>
								<span className="shrink-0">· {p.botoes.length} {p.botoes.length === 1 ? "botão" : "botões"}</span>
							</span>
						</button>
					))}
				</div>
			)}

			{!atual ? (
				<EmptyState
					icon={MousePointerClick}
					title="Nenhum painel ainda"
					description="Clique em Novo painel para criar a primeira mensagem com botões de cargo."
				/>
			) : (
				<div className="grid gap-6 lg:grid-cols-2">
					<div className="min-w-0 space-y-6">
						<Section label="Mensagem">
							<GlassPanel title="Mensagem" description="O que aparece no canal." icon={MessageSquare} bodyClassName="space-y-4">
								<Campo label="Nome do painel (só aparece aqui)">
									<Input value={atual.nome} maxLength={60} placeholder="Ex.: Jogos" onChange={(e) => set({ nome: e.target.value })} />
								</Campo>
								<Campo label="Canal">
									<ChannelPicker
										canais={dados.canais}
										multiplo={false}
										selecionados={atual.canalID ? [atual.canalID] : []}
										onChange={([id]) => set({ canalID: id ?? "" })}
										placeholder="Escolher canal"
									/>
								</Campo>
								<Campo label="Título">
									<Input value={atual.titulo} maxLength={100} onChange={(e) => set({ titulo: e.target.value })} />
								</Campo>
								<Campo label="Texto">
									<Textarea value={atual.texto} maxLength={3500} rows={4} onChange={(e) => set({ texto: e.target.value })} />
								</Campo>
								<Campo label="Imagem (link https, opcional)">
									<Input value={atual.imagem} placeholder="https://..." onChange={(e) => set({ imagem: e.target.value.trim() })} />
								</Campo>
								<Campo label="Cor da barra lateral">
									<SeletorCor rotulo="Cor da barra lateral" value={atual.cor} onChange={(cor) => set({ cor })} />
								</Campo>
							</GlassPanel>
						</Section>

						<Section label="Comportamento">
							<GlassPanel title="Ao clicar" description="Como os cargos se comportam." icon={Settings2} bodyClassName="space-y-3">
								<SettingRow label="Só um cargo por vez" description="Escolher um tira os outros cargos deste painel.">
									<Switch checked={atual.modo === "um"} onCheckedChange={(v) => set({ modo: v ? "um" : "varios" })} />
								</SettingRow>
								<SettingRow label="Clicar de novo tira o cargo" description="Desligado, quem pegou não consegue tirar pelo botão.">
									<Switch checked={atual.pode_remover} onCheckedChange={(v) => set({ pode_remover: v })} />
								</SettingRow>
							</GlassPanel>
						</Section>

						<Section label="Botões">
							<GlassPanel
								title={`Botões (${atual.botoes.length}/${dados.maxBotoes})`}
								description="Cada botão dá um cargo."
								icon={MousePointerClick}
								bodyClassName="space-y-3"
							>
								{atual.botoes.map((botao, i) => (
									<EditorBotao
										key={botao.chave}
										botao={botao}
										indice={i}
										total={atual.botoes.length}
										cargos={dados.cargos}
										emojis={dados.emojis}
										usados={atual.botoes.filter((b) => b.chave !== botao.chave && b.cargoID).map((b) => b.cargoID)}
										onChange={(parte) =>
											setBotoes((lista) => lista.map((b) => (b.chave === botao.chave ? { ...b, ...parte } : b)))
										}
										onMover={(passo) => mover(i, passo)}
										onRemover={() => setBotoes((lista) => lista.filter((b) => b.chave !== botao.chave))}
									/>
								))}
								<Button
									variant="outline"
									className="w-full"
									disabled={atual.botoes.length >= dados.maxBotoes}
									onClick={() => setBotoes((lista) => [...lista, novoBotao()])}
								>
									<Plus className="mr-2 h-4 w-4" />
									Adicionar botão
								</Button>
								{bloqueados.length > 0 && (
									<details className="group border border-forte bg-background p-3 text-xs">
										<summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-semibold">
											{bloqueados.length === 1 ? "1 cargo não pode" : `${bloqueados.length} cargos não podem`} ir em botão (ver motivo)
										<ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" />
										</summary>
										<ul className="mt-3 max-h-56 divide-y divide-border overflow-y-auto border-t border-border">
											{bloqueados.map((c) => (
												<li key={c.id} className="flex justify-between gap-3 py-1.5">
													<span className="truncate">{c.nome}</span>
													<span className="text-right text-muted-foreground">{c.bloqueio}</span>
												</li>
											))}
										</ul>
									</details>
								)}
							</GlassPanel>
						</Section>

						<Section label="Layout da mensagem">
							<GlassPanel
								title="Editor de componentes"
								description="Monte a mensagem em blocos. O botão do sistema “Botões de cargo” vira todos os botões acima; {titulo}, {texto} e {imagem} vêm dos campos."
								icon={Blocks}
								bodyClassName="space-y-3 p-3 sm:p-4"
								action={
									<label className="flex items-center gap-2 text-sm">
										<Switch checked={atual.mensagemV2 !== null} onCheckedChange={(v) => set({ mensagemV2: v ? dados.def.padrao : null })} /> Usar
									</label>
								}
							>
								{atual.mensagemV2 !== null ? (
									<EditorMensagem
										key={atual.id || "novo"}
										def={dados.def}
										value={atual.mensagemV2}
										onChange={(v) => set({ mensagemV2: v })}
										onRestaurar={() => set({ mensagemV2: dados.def.padrao })}
										cor={atual.cor}
									/>
								) : (
									<p className="text-sm text-muted-foreground">Desligado: a mensagem usa o layout simples (título, texto, imagem e botões).</p>
								)}
							</GlassPanel>
						</Section>
					</div>

					<div className="min-w-0 lg:sticky lg:top-4 lg:self-start">
						<Section label="Prévia">
							<GlassPanel title="Como vai ficar" description="A mensagem no Discord." icon={Eye} bodyClassName="space-y-4">
								<Previa painel={atual} />
								{falta && <p className="border-l-2 border-forte pl-3 text-xs">{falta}</p>}
								<div className="flex flex-wrap gap-2">
									<Button onClick={publicar} disabled={!!falta || publicando || excluindo}>
										{publicando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
										{atual.id ? "Atualizar mensagem" : "Publicar no canal"}
									</Button>
									{(alterado || !atual.id) && (
										<Button
											variant="ghost"
											disabled={publicando}
											onClick={() => abrir(atual.id ? original : (dados.paineis[0] ?? null))}
										>
											<Undo2 className="mr-2 h-4 w-4" />
											Descartar
										</Button>
									)}
									{atual.id && (
										<Button
											variant="ghost"
											className="hover:text-destructive"
											disabled={publicando || excluindo}
											onClick={() => setConfirmarExclusao(true)}
										>
											<Trash2 className="mr-2 h-4 w-4" />
											Apagar
										</Button>
									)}
								</div>
								{atual.id && !alterado && (
									<p className="text-xs text-muted-foreground">
										Se apagarem a mensagem no Discord, clique em Atualizar mensagem que ela é enviada de novo.
									</p>
								)}
							</GlassPanel>
						</Section>
					</div>
				</div>
			)}

			<AlertDialog open={confirmarExclusao} onOpenChange={setConfirmarExclusao}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Apagar esse painel?</AlertDialogTitle>
						<AlertDialogDescription>
							A mensagem sai do canal e os botões param de funcionar. Quem já pegou os cargos continua com eles.
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>Cancelar</AlertDialogCancel>
						<AlertDialogAction onClick={excluir} className="border-destructive bg-destructive text-destructive-foreground hover:bg-destructive/90">
							Apagar
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}
