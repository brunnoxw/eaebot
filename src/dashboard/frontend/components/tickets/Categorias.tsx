"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, FolderPlus, Layers, MessageSquareText, Plus, Ticket, Trash2 } from "lucide-react";
import { Campo, EmptyState, GlassPanel } from "@/components/dash-ui";
import { CampoNumero } from "@/components/CampoNumero";
import { ListaCargos } from "@/components/PaginaConfig";
import { SelectSimples } from "@/components/SelectSimples";
import type { CargoOpcao } from "@/components/seletores";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import type { Categoria, Config, Pergunta } from "./tipos";

export function Categorias({ config, set, cargos, podeEditar, editarMensagem }: { config: Config; set: (p: Partial<Config>) => void; cargos: CargoOpcao[]; podeEditar: boolean; editarMensagem: (i: number) => void }) {
	const [aberta, setAberta] = useState<number | null>(config.categorias.length === 1 ? 0 : null);
	const lista = config.categorias;
	const setCat = (i: number, p: Partial<Categoria>) => set({ categorias: lista.map((c, j) => (j === i ? { ...c, ...p } : c)) });
	const setPerg = (i: number, k: number, p: Partial<Pergunta>) => setCat(i, { perguntas: lista[i].perguntas.map((q, j) => (j === k ? { ...q, ...p } : q)) });
	const mover = (i: number, d: number) => {
		const nova = [...lista];
		[nova[i], nova[i + d]] = [nova[i + d], nova[i]];
		set({ categorias: nova });
		setAberta(null);
	};

	return (
		<div className="space-y-3">
			{lista.length === 0 && <EmptyState icon={Layers} title="Nenhuma categoria" description="São as opções que a pessoa vê ao abrir um ticket. Crie ao menos uma." />}
			{lista.map((c, i) => {
				const depto = config.departamentos.find((d) => d.id && d.id === c.departamento);
				return (
					<GlassPanel key={`${c.id}-${i}`} bodyClassName="p-0">
						<div className="flex items-center gap-1 pr-3">
							<button type="button" aria-expanded={aberta === i} onClick={() => setAberta(aberta === i ? null : i)} className="flex min-w-0 flex-1 items-center gap-3 px-5 py-4 text-left transition-colors hover:bg-accent">
								<span className="flex h-9 w-9 shrink-0 items-center justify-center border border-border text-lg">{c.emoji && !c.emoji.startsWith("<") ? c.emoji : <Ticket className="h-4 w-4" />}</span>
								<div className="min-w-0 flex-1">
									<p className="truncate font-medium">{c.nome}</p>
									<p className="truncate text-xs text-muted-foreground">
										{[c.tipo === "migracao" && "Migração", config.usar_departamentos && (depto?.nome || "Sem departamento"), c.perguntas.length ? `${c.perguntas.length} pergunta(s)` : "Abre direto", c.mensagem_abertura && "Mensagem própria"].filter(Boolean).join(" · ")}
									</p>
								</div>
								<ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform", aberta === i && "rotate-180")} />
							</button>
							{podeEditar && lista.length > 1 && (
								<>
									<Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Subir categoria" disabled={i === 0} onClick={() => mover(i, -1)}>
										<ArrowUp className="h-4 w-4" />
									</Button>
									<Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Descer categoria" disabled={i === lista.length - 1} onClick={() => mover(i, 1)}>
										<ArrowDown className="h-4 w-4" />
									</Button>
								</>
							)}
						</div>
						{aberta === i && (
							<div className="space-y-5 border-t border-border px-5 py-4">
								<div className="grid gap-4 sm:grid-cols-2">
									<Campo label="Nome">
										<Input disabled={!podeEditar} value={c.nome} maxLength={80} onChange={(e) => setCat(i, { nome: e.target.value })} />
									</Campo>
									<Campo label="Descrição no menu">
										<Input disabled={!podeEditar} value={c.descricao} maxLength={100} onChange={(e) => setCat(i, { descricao: e.target.value })} />
									</Campo>
									<Campo label="Emoji" ajuda="Um emoji comum ou <:nome:id>.">
										<Input disabled={!podeEditar} value={c.emoji} maxLength={80} onChange={(e) => setCat(i, { emoji: e.target.value })} />
									</Campo>
									<Campo label="Tipo" ajuda={c.tipo === "migracao" ? "Cria um pedido no Mig & Rec, com aprovação e convite." : "Atendimento normal."}>
										<SelectSimples
											disabled={!podeEditar}
											valor={c.tipo}
											onChange={(v) => setCat(i, { tipo: v as Categoria["tipo"] })}
											opcoes={[
												{ valor: "suporte", label: "Suporte" },
												{ valor: "migracao", label: "Migração (Mig & Rec)" },
											]}
										/>
									</Campo>
								</div>
								{config.usar_departamentos ? (
									<Campo label="Departamento que atende" ajuda="Só a equipe dele é chamada.">
										<SelectSimples
											disabled={!podeEditar}
											valor={c.departamento}
											onChange={(departamento) => setCat(i, { departamento })}
											opcoes={[{ valor: "", label: "Nenhum (equipe geral)" }, ...config.departamentos.filter((d) => d.id).map((d) => ({ valor: d.id, label: d.nome }))]}
										/>
										{config.departamentos.some((d) => !d.id) && <p className="text-xs text-muted-foreground">Salve para usar os departamentos novos aqui.</p>}
									</Campo>
								) : (
									<Campo label="Equipe extra só desta categoria">
										<ListaCargos cargos={cargos} valor={c.cargos_suporte} onChange={(cargos_suporte) => setCat(i, { cargos_suporte })} vazio="Atende a equipe geral." disabled={!podeEditar} />
									</Campo>
								)}
								<div className="space-y-2">
									<div className="flex items-center justify-between gap-3">
										<span className="text-sm font-medium">Perguntas ao abrir (até 5)</span>
										{podeEditar && c.perguntas.length < 5 && (
											<Button size="sm" variant="outline" onClick={() => setCat(i, { perguntas: [...c.perguntas, { id: "", label: "", placeholder: "", paragrafo: false, obrigatorio: true, max: 300 }] })}>
												<Plus className="mr-1.5 h-3.5 w-3.5" /> Pergunta
											</Button>
										)}
									</div>
									{c.perguntas.length === 0 && <p className="text-xs text-muted-foreground">{c.tipo === "migracao" ? "Ao salvar, entra o formulário padrão: origem, quantidade e motivo." : "Sem perguntas, o ticket abre direto."}</p>}
									{c.perguntas.length > 0 && (
										<div className="divide-y divide-border border border-border bg-background">
											{c.perguntas.map((p, k) => (
												<div key={k} className="flex flex-wrap items-center gap-3 p-3">
													<Input className="min-w-[180px] flex-1" disabled={!podeEditar} value={p.label} maxLength={45} placeholder="Pergunta" aria-label="Pergunta" onChange={(e) => setPerg(i, k, { label: e.target.value })} />
													<Input className="min-w-[180px] flex-1" disabled={!podeEditar} value={p.placeholder} maxLength={100} placeholder="Exemplo de resposta" aria-label="Exemplo de resposta" onChange={(e) => setPerg(i, k, { placeholder: e.target.value })} />
													<label className="flex items-center gap-1.5 text-xs text-muted-foreground">
														<Switch disabled={!podeEditar} checked={p.paragrafo} onCheckedChange={(v) => setPerg(i, k, { paragrafo: v, max: v ? p.max : Math.min(p.max, 300) })} /> Resposta longa
													</label>
													<label className="flex items-center gap-1.5 text-xs text-muted-foreground">
														<Switch disabled={!podeEditar} checked={p.obrigatorio} onCheckedChange={(v) => setPerg(i, k, { obrigatorio: v })} /> Obrigatória
													</label>
													<div className="flex items-center gap-1.5 text-xs text-muted-foreground">
														Até <CampoNumero valor={p.max} min={10} max={p.paragrafo ? 2000 : 300} disabled={!podeEditar} className="w-24" onChange={(max) => setPerg(i, k, { max })} /> letras
													</div>
													{podeEditar && (
														<Button size="icon" variant="ghost" aria-label="Excluir pergunta" onClick={() => setCat(i, { perguntas: c.perguntas.filter((_, j) => j !== k) })}>
															<Trash2 className="h-4 w-4" />
														</Button>
													)}
												</div>
											))}
										</div>
									)}
								</div>
								<div className="flex flex-wrap justify-between gap-2 border-t border-border pt-4">
									<Button size="sm" variant="outline" onClick={() => editarMensagem(i)}>
										<MessageSquareText className="mr-1.5 h-3.5 w-3.5" /> {c.mensagem_abertura ? "Editar mensagem própria" : "Criar mensagem própria"}
									</Button>
									{podeEditar && (
										<Button size="sm" variant="ghost" className="text-destructive" onClick={() => (set({ categorias: lista.filter((_, j) => j !== i) }), setAberta(null))}>
											<Trash2 className="mr-1.5 h-3.5 w-3.5" /> Excluir categoria
										</Button>
									)}
								</div>
							</div>
						)}
					</GlassPanel>
				);
			})}
			{podeEditar && lista.length < 25 && (
				<Button
					variant="outline"
					onClick={() => {
						set({ categorias: [...lista, { id: "", nome: lista.length ? `Categoria ${lista.length + 1}` : "Suporte", descricao: "", emoji: "", tipo: "suporte", departamento: "", cargos_suporte: [], perguntas: [], mensagem_abertura: null }] });
						setAberta(lista.length);
					}}
				>
					<FolderPlus className="mr-2 h-4 w-4" /> Nova categoria
				</Button>
			)}
		</div>
	);
}
