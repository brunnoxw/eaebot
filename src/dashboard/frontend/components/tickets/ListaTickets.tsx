"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronDown, ExternalLink, FileText, Inbox, Loader2, Lock, Star } from "lucide-react";
import { Campo, Carregando, EmptyState, FotoUsuario, GlassPanel, Segmentos } from "@/components/dash-ui";
import { confirmar } from "@/components/Confirmar";
import { ControlesPagina, type Paginacao } from "@/components/Paginacao";
import { SelectSimples } from "@/components/SelectSimples";
import { UserPicker } from "@/components/UserPicker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { PRIORIDADES, duracao, type Config, type TicketItem } from "./tipos";

type Status = "fila" | "aberto" | "fechado" | "todos";
const quando = (d: string | null) => (d ? new Date(d).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "-");

export function ListaTickets({ config, podeEditar, inicial = "aberto", aoMudar }: { config: Config; podeEditar: boolean; inicial?: Status; aoMudar: () => void }) {
	const { toast } = useToast();
	const [status, setStatus] = useState<Status>(inicial);
	const [filtros, setFiltros] = useState({ categoria: "", departamento: "", prioridade: "" });
	const [texto, setTexto] = useState("");
	const [busca, setBusca] = useState("");
	const [pagina, setPagina] = useState(1);
	const [tickets, setTickets] = useState<TicketItem[] | null>(null);
	const [paginacao, setPaginacao] = useState<Paginacao | null>(null);
	const [erro, setErro] = useState("");
	const [aberto, setAberto] = useState<string | null>(null);
	const [ocupado, setOcupado] = useState<string | null>(null);

	useEffect(() => {
		const t = setTimeout(() => {
			setBusca(texto.trim());
			setPagina(1);
		}, 350);
		return () => clearTimeout(t);
	}, [texto]);

	const carregar = useCallback(async () => {
		const q = new URLSearchParams({ pagina: String(pagina) });
		if (status === "fila") {
			q.set("status", "aberto");
			q.set("fila", "1");
		} else if (status !== "todos") q.set("status", status);
		for (const [k, v] of Object.entries(filtros)) if (v) q.set(k, v);
		if (busca) q.set("busca", busca);
		try {
			const r = await api.get(`/api/tickets/lista?${q}`);
			setTickets(r.tickets);
			setPaginacao(r.paginacao);
			setErro("");
		} catch (e: any) {
			setErro(e?.message || "Erro ao carregar");
			setTickets([]);
		}
	}, [status, filtros, busca, pagina]);
	useEffect(() => {
		carregar();
	}, [carregar]);

	const acao = async (id: string, fn: () => Promise<unknown>, ok: string) => {
		try {
			setOcupado(id);
			await fn();
			if (ok) toast({ title: ok });
			await carregar();
			aoMudar();
		} catch (e: any) {
			toast({ title: "Não deu certo", description: e?.message, variant: "destructive" });
		} finally {
			setOcupado(null);
		}
	};
	const mudar = (t: TicketItem, dados: object, ok: string) => acao(t.id, () => api.patch(`/api/tickets/${t.id}`, dados), ok);
	const fechar = async (t: TicketItem) => {
		if (!(await confirmar({ titulo: `Fechar o ticket #${t.numero}?`, descricao: `O atendimento de ${t.usuario.nome} termina e a conversa é ${config.apagar_ao_fechar ? "apagada" : "trancada"}.`, acao: "Fechar ticket", perigo: true }))) return;
		acao(t.id, () => api.post(`/api/tickets/${t.id}/fechar`, {}), `Ticket #${t.numero} fechado`);
	};
	const baixar = async (t: TicketItem) => {
		try {
			setOcupado(t.id);
			window.location.href = (await api.get(`/api/tickets/${t.id}/transcript`)).url;
		} catch (e: any) {
			toast({ title: "Não consegui abrir o transcript", description: e?.message, variant: "destructive" });
		} finally {
			setOcupado(null);
		}
	};
	const filtrar = (p: Partial<typeof filtros>) => {
		setFiltros((f) => ({ ...f, ...p }));
		setPagina(1);
	};
	const deptos = config.usar_departamentos ? config.departamentos.filter((d) => d.id) : [];
	const filtrando = !!busca || Object.values(filtros).some(Boolean);

	return (
		<GlassPanel bodyClassName="p-0">
			<div className="flex flex-wrap items-center gap-2 border-b border-border p-4">
				<Segmentos
					valor={status}
					onChange={(v) => {
						setStatus(v);
						setPagina(1);
					}}
					opcoes={[
						{ id: "fila", label: "Sem atendente" },
						{ id: "aberto", label: "Abertos" },
						{ id: "fechado", label: "Fechados" },
						{ id: "todos", label: "Todos" },
					]}
				/>
				<Input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Número, nome ou ID" aria-label="Buscar ticket" className="min-w-[160px] flex-1" />
				<SelectSimples rotulo="Categoria" className="w-full sm:w-44" valor={filtros.categoria} onChange={(categoria) => filtrar({ categoria })} opcoes={[{ valor: "", label: "Toda categoria" }, ...config.categorias.filter((c) => c.id).map((c) => ({ valor: c.id, label: c.nome }))]} />
				{deptos.length > 0 && (
					<SelectSimples rotulo="Departamento" className="w-full sm:w-48" valor={filtros.departamento} onChange={(departamento) => filtrar({ departamento })} opcoes={[{ valor: "", label: "Todo departamento" }, ...deptos.map((d) => ({ valor: d.id, label: d.nome }))]} />
				)}
				<SelectSimples rotulo="Prioridade" className="w-full sm:w-40" valor={filtros.prioridade} onChange={(prioridade) => filtrar({ prioridade })} opcoes={[{ valor: "", label: "Toda prioridade" }, ...PRIORIDADES.map((p) => ({ valor: p.id, label: p.label }))]} />
			</div>
			{!tickets ? (
				<Carregando className="min-h-[200px]" />
			) : tickets.length === 0 ? (
				<div className="p-5">
					<EmptyState icon={Inbox} title={erro ? "Não consegui carregar" : status === "fila" && !filtrando ? "Fila zerada" : "Nenhum ticket"} description={erro || (filtrando ? "Tente outros filtros." : status === "fila" ? "Todos os tickets abertos têm atendente." : undefined)} />
				</div>
			) : (
				<div className="divide-y divide-border">
					{tickets.map((t) => {
						const prio = PRIORIDADES.find((p) => p.id === t.prioridade);
						const depto = config.departamentos.find((d) => d.id === t.departamento);
						return (
							<div key={t.id} className="px-5 py-3">
								<div className="flex flex-wrap items-center gap-2 text-sm">
									<button type="button" aria-expanded={aberto === t.id} onClick={() => setAberto(aberto === t.id ? null : t.id)} className="flex min-w-0 flex-1 basis-64 flex-wrap items-center gap-2 text-left">
										<ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", aberto === t.id && "rotate-180")} />
										<span className="font-mono text-xs text-muted-foreground">#{t.numero}</span>
										<FotoUsuario src={t.usuario.avatar} className="h-6 w-6" />
										<span className="truncate font-medium">{t.usuario.nome}</span>
										<Badge variant="outline">{t.categoria}</Badge>
										{depto && (
											<Badge variant="secondary">{depto.nome}</Badge>
										)}
										{prio && t.prioridade !== "normal" && <span className={cn("rotulo border px-2 py-0.5", prio.cls)}>{prio.label}</span>}
										{t.nota && (
											<span className="inline-flex items-center gap-1 font-mono text-xs" aria-label={`Nota ${t.nota} de 5`}>
												<Star className="h-3 w-3 fill-current" /> {t.nota}/5
											</span>
										)}
									</button>
									<span className={cn("text-xs", t.status === "aberto" && !t.assumido ? "font-medium text-foreground" : "text-muted-foreground")}>
										{t.status === "fechado" ? <>Fechado <span className="font-mono">{quando(t.fechado_em)}</span></> : t.assumido ? `Com ${t.assumido.nome}` : "Sem atendente"}
									</span>
									<Button asChild size="icon" variant="ghost" className="h-8 w-8">
										<a href={t.link} target="_blank" rel="noreferrer" aria-label="Abrir no Discord" title="Abrir no Discord">
											<ExternalLink className="h-4 w-4" />
										</a>
									</Button>
									{t.tem_transcript && (
										<Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Baixar transcript" title="Baixar transcript" disabled={ocupado === t.id} onClick={() => baixar(t)}>
											<FileText className="h-4 w-4" />
										</Button>
									)}
									{podeEditar && t.status === "aberto" && (
										<Button size="sm" variant="ghost" disabled={ocupado === t.id} onClick={() => fechar(t)}>
											{ocupado === t.id ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Lock className="mr-1.5 h-4 w-4" />} Fechar
										</Button>
									)}
								</div>
								{aberto === t.id && (
									<div className="mt-3 space-y-4 border border-border bg-background p-4 text-sm">
										{podeEditar && t.status === "aberto" && (
											<div className="grid gap-3 sm:grid-cols-3">
												<Campo label="Atendente">
													<UserPicker buscarUrl="/api/tickets/usuarios" selecionados={[]} conhecidos={[]} placeholder={t.assumido?.nome || "Escolher atendente"} onChange={(ids) => ids[0] && mudar(t, { atendente: ids[0] }, "Atendente definido")} />
												</Campo>
												<Campo label="Prioridade">
													<SelectSimples rotulo="Prioridade do ticket" disabled={ocupado === t.id} valor={t.prioridade} onChange={(prioridade) => mudar(t, { prioridade }, "Prioridade alterada")} opcoes={PRIORIDADES.map((p) => ({ valor: p.id, label: p.label }))} />
												</Campo>
												{deptos.length > 0 && (
													<Campo label="Departamento">
														<SelectSimples rotulo="Departamento do ticket" disabled={ocupado === t.id} valor={t.departamento} onChange={(departamento) => departamento && mudar(t, { departamento }, "Ticket transferido")} opcoes={[...(t.departamento ? [] : [{ valor: "", label: "Nenhum" }]), ...deptos.map((d) => ({ valor: d.id, label: d.nome }))]} />
													</Campo>
												)}
											</div>
										)}
										<dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs sm:grid-cols-4">
											{[
												["Aberto em", quando(t.aberto_em), true],
												["Primeira resposta", duracao(t.resposta_ms), true],
												["Mensagens", t.mensagens, true],
												["Atendente", t.assumido?.nome || "Ninguém"],
												...(t.status === "fechado" ? [["Fechado por", t.fechado_por?.nome || "-"], ["Motivo", t.motivo || "-"]] : []),
											].map(([k, v, mono]) => (
												<div key={String(k)} className="min-w-0 space-y-0.5">
													<dt className="text-muted-foreground">{k}</dt>
													<dd className={cn("break-words font-medium", mono && "font-mono")}>{v}</dd>
												</div>
											))}
										</dl>
										{t.respostas.map((r) => (
											<div key={r.pergunta}>
												<p className="text-xs font-medium">{r.pergunta}</p>
												<p className="whitespace-pre-wrap break-words text-muted-foreground">{r.resposta || "-"}</p>
											</div>
										))}
									</div>
								)}
							</div>
						);
					})}
				</div>
			)}
			<ControlesPagina paginacao={paginacao} pagina={pagina} setPagina={setPagina} />
		</GlassPanel>
	);
}
