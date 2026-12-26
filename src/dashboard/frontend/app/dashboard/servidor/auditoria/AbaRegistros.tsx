"use client";

import { AlertTriangle, BarChart3, RefreshCw, ScrollText, Search, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { ControlesPagina, type Paginacao } from "@/components/Paginacao";
import { SelectSimples } from "@/components/SelectSimples";
import { UserChip, UserPicker, type UsuarioOpcao } from "@/components/UserPicker";
import { Carregando, EmptyState, FotoUsuario, GlassPanel, Segmentos } from "@/components/dash-ui";
import { BarrasPorDia } from "@/components/graficos/BarrasPorDia";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { PreviewCtx } from "@/components/v2/discord-preview";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Linha } from "./Linha";
import type { Opcao, Pessoa, Referencias, Registro, Resumo } from "./tipos";

type Mostrar = "todos" | "fez" | "sofreu";
type Pagina = { refs?: Referencias; registros: Registro[]; paginacao: Paginacao; resumo: string | null };

const chaveDia = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

function nomeDia(data: string) {
	const d = new Date(data);
	const ontem = new Date();
	ontem.setDate(ontem.getDate() - 1);
	const extenso = d.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
	if (chaveDia(d) === chaveDia(new Date())) return `Hoje, ${extenso}`;
	if (chaveDia(d) === chaveDia(ontem)) return `Ontem, ${extenso}`;
	return extenso.charAt(0).toUpperCase() + extenso.slice(1);
}

function porDia(registros: Registro[]) {
	const dias: { chave: string; nome: string; itens: Registro[] }[] = [];
	for (const r of registros) {
		const chave = chaveDia(new Date(r.em));
		if (dias[dias.length - 1]?.chave !== chave) dias.push({ chave, nome: nomeDia(r.em), itens: [] });
		dias[dias.length - 1].itens.push(r);
	}
	return dias;
}

function PainelResumo({ resumo, categorias, tipo, onTipo, onVer }: { resumo: Resumo; categorias: Opcao[]; tipo: string; onTipo: (v: string) => void; onVer: (p: Pessoa) => void }) {
	const lista = categorias.filter((c) => resumo.categorias[c.valor]).sort((a, b) => resumo.categorias[b.valor] - resumo.categorias[a.valor]);
	const maior = Math.max(1, ...resumo.autores.map((a) => a.total));
	return (
		<div className="grid items-stretch gap-6 lg:grid-cols-2">
			<GlassPanel title="Movimento por dia" description={`Últimos ${resumo.dias.length} dias`} icon={BarChart3} bodyClassName="space-y-4">
				<BarrasPorDia dados={resumo.dias} campo="acoes" rotulo="Ações" className="h-[150px]" />
				<div className="flex flex-wrap gap-1.5">
					{lista.map((c) => (
						<button
							key={c.valor}
							type="button"
							aria-pressed={tipo === c.valor}
							onClick={() => onTipo(tipo === c.valor ? "todas" : c.valor)}
							className={cn("inline-flex items-center gap-2 border px-2.5 py-1.5 text-xs transition-colors", tipo === c.valor ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary")}
						>
							{c.label}
							<span className="numero font-semibold">{resumo.categorias[c.valor].toLocaleString("pt-BR")}</span>
						</button>
					))}
				</div>
			</GlassPanel>
			<GlassPanel title="Quem mais agiu" description="Clique para ver só os registros da pessoa." icon={Users} bodyClassName="space-y-1 p-3">
				{resumo.autores.map((a) => (
					<button key={a.id} type="button" onClick={() => onVer(a)} className="flex w-full items-center gap-3 px-2 py-2 text-left transition-colors hover:bg-accent">
						<FotoUsuario src={a.avatar} className="h-8 w-8" />
						<span className="min-w-0 flex-1 space-y-1.5">
							<span className="flex items-baseline justify-between gap-3 text-sm">
								<span className="truncate font-medium">{a.nome}</span>
								<span className="numero shrink-0 text-xs">{a.total.toLocaleString("pt-BR")}</span>
							</span>
							<span className="block h-1 bg-muted">
								<span className="block h-full bg-primary" style={{ width: `${(a.total / maior) * 100}%` }} />
							</span>
						</span>
					</button>
				))}
			</GlassPanel>
		</div>
	);
}

export function AbaRegistros({ categorias, periodos, ctx }: { categorias: Opcao[]; periodos: Opcao[]; ctx: PreviewCtx }) {
	const [usuario, setUsuario] = useState<UsuarioOpcao | null>(null);
	const [mostrar, setMostrar] = useState<Mostrar>("todos");
	const [tipo, setTipo] = useState("todas");
	const [periodo, setPeriodo] = useState("90");
	const [digitado, setDigitado] = useState("");
	const [busca, setBusca] = useState("");
	const [pagina, setPagina] = useState(1);
	const [vez, setVez] = useState(0);
	const [dados, setDados] = useState<Pagina | null>(null);
	const [resumo, setResumo] = useState<Resumo | null>(null);
	const [carregando, setCarregando] = useState(true);
	const [erro, setErro] = useState<string | null>(null);

	useEffect(() => {
		const timer = setTimeout(() => {
			if (digitado.trim() === busca) return;
			setBusca(digitado.trim());
			setPagina(1);
		}, 400);
		return () => clearTimeout(timer);
	}, [digitado, busca]);

	useEffect(() => {
		let cancelado = false;
		setCarregando(true);
		const q = new URLSearchParams({ page: String(pagina), tipo, periodo });
		if (usuario) {
			q.set("usuario", usuario.id);
			q.set("mostrar", mostrar);
		}
		if (busca) q.set("busca", busca);
		api
			.get(`/api/auditoria/registros?${q}`)
			.then((r: Pagina & { sucesso?: boolean; erro?: string }) => {
				if (cancelado) return;
				if (!r?.sucesso) throw new Error(r?.erro || "Resposta inválida do servidor.");
				setDados(r);
				setErro(null);
			})
			.catch((e: Error) => !cancelado && setErro(e?.message || "Tente de novo em alguns instantes."))
			.finally(() => !cancelado && setCarregando(false));
		return () => {
			cancelado = true;
		};
	}, [usuario, mostrar, tipo, periodo, busca, pagina, vez]);

	useEffect(() => {
		let cancelado = false;
		const q = new URLSearchParams({ periodo });
		if (usuario) {
			q.set("usuario", usuario.id);
			q.set("mostrar", mostrar);
		}
		if (busca) q.set("busca", busca);
		api
			.get(`/api/auditoria/resumo?${q}`)
			.then((r: Resumo & { sucesso?: boolean }) => !cancelado && setResumo(r?.sucesso ? r : null))
			.catch(() => !cancelado && setResumo(null));
		return () => {
			cancelado = true;
		};
	}, [usuario, mostrar, periodo, busca, vez]);

	const ver = (p: Pessoa) =>
		filtrar(() => {
			setUsuario({ id: p.id, nome: p.nome, avatar: p.avatar, bot: false, noServidor: true });
			setMostrar("todos");
		});
	const filtrar = (fn: () => void) => {
		fn();
		setPagina(1);
	};
	const filtrado = !!usuario || !!busca || tipo !== "todas" || periodo !== "90";
	const limpar = () =>
		filtrar(() => {
			setUsuario(null);
			setMostrar("todos");
			setTipo("todas");
			setPeriodo("90");
			setDigitado("");
			setBusca("");
		});

	return (
		<div className="space-y-6">
		{resumo && resumo.autores.length > 0 && <PainelResumo resumo={resumo} categorias={categorias} tipo={tipo} onTipo={(v) => filtrar(() => setTipo(v))} onVer={ver} />}
		<GlassPanel
			title="O que aconteceu no servidor"
			description="Do mais novo para o mais antigo. Guarda os últimos 90 dias."
			icon={ScrollText}
			bodyClassName="p-0"
			action={
				<Button size="sm" variant="outline" onClick={() => setVez((v) => v + 1)} disabled={carregando}>
					<RefreshCw className={cn("mr-2 h-4 w-4", carregando && "animate-spin")} /> Atualizar
				</Button>
			}
		>
			<div className="space-y-3 border-b border-border p-5">
				<div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
					<UserPicker
						buscarUrl="/api/auditoria/usuarios"
						selecionados={usuario ? [usuario.id] : []}
						conhecidos={usuario ? [usuario] : []}
						placeholder="Filtrar por pessoa"
						onChange={(_, marcados) =>
							filtrar(() => {
								const novo = marcados[marcados.length - 1] ?? null;
								setUsuario(novo);
								if (!novo) setMostrar("todos");
							})
						}
					/>
					<div className="relative">
						<Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
						<Input value={digitado} maxLength={80} onChange={(e) => setDigitado(e.target.value)} placeholder="Canal, cargo, mensagem, motivo ou ID" aria-label="Buscar nos registros" className="h-11 pl-9" />
					</div>
					<SelectSimples className="h-11" rotulo="Tipo de ação" valor={tipo} opcoes={categorias} onChange={(v) => filtrar(() => setTipo(v))} />
					<SelectSimples className="h-11" rotulo="Período" valor={periodo} opcoes={periodos} onChange={(v) => filtrar(() => setPeriodo(v))} />
				</div>
				{filtrado && (
					<div className="flex flex-wrap items-center gap-3">
						{usuario && (
							<>
								<UserChip usuario={usuario} onRemove={() => filtrar(() => (setUsuario(null), setMostrar("todos")))} />
								<Segmentos<Mostrar>
									valor={mostrar}
									onChange={(v) => filtrar(() => setMostrar(v))}
									opcoes={[
										{ id: "todos", label: "Tudo" },
										{ id: "fez", label: "O que fez" },
										{ id: "sofreu", label: "O que fizeram com a pessoa" },
									]}
								/>
								{dados?.resumo && <span className="text-xs text-muted-foreground">Punições recebidas: {dados.resumo}</span>}
							</>
						)}
						<Button size="sm" variant="ghost" onClick={limpar}>
							Limpar filtros
						</Button>
					</div>
				)}
			</div>
			{erro ? (
				<div className="p-5">
					<EmptyState icon={AlertTriangle} title="Não consegui carregar os registros" description={erro} />
				</div>
			) : !dados ? (
				<Carregando className="min-h-0 py-12" />
			) : !dados.registros.length ? (
				<div className="p-5">
					<EmptyState icon={ScrollText} title="Nada por aqui" description={filtrado ? "Nenhum registro combina com esses filtros." : "As ações aparecem aqui assim que acontecerem."} />
				</div>
			) : (
				<>
					<div className={cn("transition-opacity", carregando && "opacity-60")}>
						{porDia(dados.registros).map((dia) => (
							<section key={dia.chave}>
								<h4 className="border-b border-border bg-secondary px-5 py-2 text-xs font-semibold text-muted-foreground">{dia.nome}</h4>
								<ul className="divide-y divide-border border-b border-border last:border-b-0">
									{dia.itens.map((r) => (
										<Linha key={r.id} r={r} refs={dados.refs || {}} ctx={ctx} onVer={ver} />
									))}
								</ul>
							</section>
						))}
					</div>
					<ControlesPagina paginacao={dados.paginacao} pagina={pagina} setPagina={setPagina} />
				</>
			)}
		</GlassPanel>
		</div>
	);
}
