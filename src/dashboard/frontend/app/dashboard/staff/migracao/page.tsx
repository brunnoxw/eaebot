"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, ExternalLink, FolderPlus, LayoutList, Link2, Loader2, Lock, MessageSquareText, Plus, RotateCcw, Rows3, ScrollText, Settings2, ShieldCheck, Target, Trash2, Trophy, Truck, UserPlus, Users } from "lucide-react";
import { Abas, Campo, EmptyState, FotoUsuario, GlassPanel, Opcoes, Section, Segmentos, SettingRow, StatTile, StatusPill } from "@/components/dash-ui";
import { BotaoPublicar, CanalUnico, CargoUnico, ListaCargos, PaginaConfig } from "@/components/PaginaConfig";
import { CampoNumero } from "@/components/CampoNumero";
import { confirmar } from "@/components/Confirmar";
import type { CanalOpcao, CargoOpcao } from "@/components/seletores";
import type { UsuarioOpcao } from "@/components/UserPicker";
import { EditorMensagem } from "@/components/v2/EditorMensagem";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/hooks/use-auth";
import { useConfig } from "@/hooks/use-config";
import { api } from "@/lib/api";
import type { MensagemDef, V2 } from "@/lib/types-v2";
import { cn } from "@/lib/utils";

type ChavePainel = "junto" | "migracao" | "recrutamento";
type ChaveMsg = "aprovada" | "link" | "boas_migrado" | "boas_recrutado";
type Painel = { canal: string; mensagem: V2[] | null };
type Config = {
	canal_logs: string;
	migracao: { ativo: boolean; cargos: string[]; canal_convite: string; validade_horas: number; margem: number; canal_boas: string };
	recrutamento: {
		ativo: boolean;
		cargos_recrutadores: string[];
		cargos_recrutado: string[];
		canal_convite: string;
		metas: { quantidade: number; cargo: string }[];
		idade_minima_dias: number;
		descontar_saidas: boolean;
		canal_boas: string;
	};
	painel: { modo: "junto" | "separado" } & Record<ChavePainel, Painel>;
	mensagens: Record<ChaveMsg, V2[] | null>;
};
type Status = "pendente" | "aprovada" | "concluida" | "recusada";
type Migracao = { id: string; numero: number; status: Status; lider: UsuarioOpcao; origem: string; quantidade: number; motivo: string; entraram: number; convite: string; expira: string | null; criado: string; link: string };
type Resposta = {
	sucesso: boolean;
	erro?: string;
	config: Config;
	publicados: ChavePainel[];
	mensagens: Record<ChavePainel | ChaveMsg, MensagemDef>;
	previa: { cor: string; bot_nome: string; bot_avatar: string | null };
	tickets: { ativo: boolean; categorias_migracao: { id: string; nome: string }[] };
	estatisticas: { andamento: number; migracoes_mes: number; migrados: number; recrutados: number; recrutados_mes: number };
	migracoes: Migracao[];
	recrutadores: { usuario: UsuarioOpcao; total: number; no_servidor: number; mes: number; convite: string; meta_batida: boolean }[];
	cargos: CargoOpcao[];
	canais: CanalOpcao[];
};
type Aba = "migracoes" | "recrutadores" | "config" | "painel" | "mensagens";

const STATUS: Record<Status, { label: string; cls: string }> = {
	pendente: { label: "Aguardando", cls: "border-forte text-foreground" },
	aprovada: { label: "Convite ativo", cls: "border-primary bg-primary text-primary-foreground" },
	concluida: { label: "Concluída", cls: "border-border text-muted-foreground" },
	recusada: { label: "Recusada", cls: "border-dashed border-forte text-muted-foreground" },
};
const NOME_PAINEL: Record<ChavePainel, string> = { junto: "Painel único", migracao: "Migração", recrutamento: "Recrutamento" };

export default function MigRecPage() {
	const { can } = useAuth();
	const podeEditar = can("migracao");
	const estado = useConfig<Config, Resposta>("/api/migrec/config", "Se mudou o painel, atualize ele no Discord.");
	const { dados, config, original, set, alterado, acao, ocupado, recarregar } = estado;
	const [aba, setAba] = useState<Aba>("migracoes");
	const [filtro, setFiltro] = useState<"abertas" | "todas">("abertas");
	const [painel, setPainel] = useState<"migracao" | "recrutamento">("migracao");
	const [msg, setMsg] = useState<ChaveMsg>("aprovada");

	const setMig = (p: Partial<Config["migracao"]>) => config && set({ migracao: { ...config.migracao, ...p } });
	const setRec = (p: Partial<Config["recrutamento"]>) => config && set({ recrutamento: { ...config.recrutamento, ...p } });
	const fazer = async (chave: string, fn: () => Promise<unknown>, ok: string) => {
		await acao(chave, fn, ok);
		recarregar(true);
	};
	const encerrar = async (m: Migracao) => {
		const recusar = m.status === "pendente";
		if (!(await confirmar({ titulo: `${recusar ? "Recusar" : "Encerrar"} a migração #${m.numero}?`, descricao: recusar ? `O pedido de ${m.lider.nome} é recusado.` : "O convite para de funcionar. Quem já entrou continua com os cargos.", acao: recusar ? "Recusar" : "Encerrar", perigo: true }))) return;
		fazer(m.id, () => api.post(`/api/migrec/migracoes/${m.id}/encerrar`, {}), recusar ? "Migração recusada" : "Migração encerrada");
	};
	const migs = (dados?.migracoes || []).filter((m) => filtro === "todas" || m.status === "pendente" || m.status === "aprovada");
	const canais = dados?.canais.filter((c) => c.tipo !== 4) || [];
	const editor = (def: MensagemDef, valor: V2[] | null, mudar: (v: V2[] | null) => void) =>
		dados && <EditorMensagem key={def.chave} def={def} value={valor} onChange={mudar} onRestaurar={() => mudar(null)} disabled={!podeEditar} cor={dados.previa.cor} botName={dados.previa.bot_nome} botAvatar={dados.previa.bot_avatar} />;

	return (
		<PaginaConfig
			estado={estado}
			podeEditar={podeEditar}
			cabecalho={{
				eyebrow: "Equipe",
				title: "Mig & Rec",
				description: "Traga grupos de outros servidores e recompense quem recruta.",
				icon: Truck,
				actions: original ? (
					<>
						<StatusPill active={original.migracao.ativo} activeLabel="Migração ativa" inactiveLabel="Migração desligada" />
						<StatusPill active={original.recrutamento.ativo} activeLabel="Recrutamento ativo" inactiveLabel="Recrutamento desligado" />
					</>
				) : undefined,
			}}
		>
			{dados && config && original && (
				<>
					<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
						<StatTile icon={Truck} label="Migrações em andamento" value={dados.estatisticas.andamento} tone={dados.estatisticas.andamento ? "primary" : "muted"} />
						<StatTile icon={Users} label="Membros migrados" value={dados.estatisticas.migrados} />
						<StatTile icon={UserPlus} label="Recrutados" value={dados.estatisticas.recrutados} />
						<StatTile icon={Target} label="Recrutados no mês" value={dados.estatisticas.recrutados_mes} tone="muted" />
					</div>
					{config.migracao.ativo && !dados.tickets.categorias_migracao.length && (
						<GlassPanel className="border-forte" bodyClassName="flex flex-wrap items-center justify-between gap-3">
							<div className="flex min-w-0 flex-1 basis-72 items-start gap-3">
								<AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-foreground" />
								<div>
									<p className="font-medium">Falta a categoria de migração nos tickets</p>
									<p className="text-sm text-muted-foreground">É por ela que o líder faz o pedido e a equipe aprova.</p>
								</div>
							</div>
							<Button disabled={!podeEditar || ocupado === "categoria"} onClick={() => fazer("categoria", () => api.post("/api/migrec/categoria", {}), "Categoria criada nos tickets")}>
								{ocupado === "categoria" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FolderPlus className="mr-2 h-4 w-4" />} Criar categoria
							</Button>
						</GlassPanel>
					)}
					<Abas
						valor={aba}
						onChange={setAba}
						abas={[
							{ id: "migracoes", label: "Migrações", icone: Truck, total: dados.estatisticas.andamento || undefined },
							{ id: "recrutadores", label: "Recrutadores", icone: Trophy },
							{ id: "config", label: "Configuração", icone: Settings2 },
							{ id: "painel", label: "Painel no Discord", icone: LayoutList },
							{ id: "mensagens", label: "Outras mensagens", icone: MessageSquareText },
						]}
					/>

					{aba === "migracoes" && (
						<GlassPanel
							title="Migrações"
							icon={Truck}
							bodyClassName={migs.length ? "p-0" : undefined}
							action={
								<Segmentos
									valor={filtro}
									onChange={setFiltro}
									opcoes={[
										{ id: "abertas", label: "Em andamento" },
										{ id: "todas", label: "Todas" },
									]}
								/>
							}
						>
							{migs.length === 0 ? (
								<EmptyState icon={Truck} title={filtro === "abertas" ? "Nenhuma migração em andamento" : "Nenhuma migração ainda"} description="O líder pede pelo painel, a equipe aprova no ticket e o bot cria um convite só para o grupo." />
							) : (
								<div className="divide-y divide-border">
									{migs.map((m) => (
										<div key={m.id} className="space-y-2 px-5 py-4">
											<div className="flex flex-wrap items-center gap-2">
												<span className="font-mono text-xs text-muted-foreground">#{m.numero}</span>
												<FotoUsuario src={m.lider?.avatar} className="h-7 w-7" />
												<span className="font-medium">{m.lider.nome}</span>
												<span className="text-sm text-muted-foreground">de {m.origem || "?"}</span>
												<span className={cn("rotulo border px-2 py-0.5", STATUS[m.status].cls)}>{STATUS[m.status].label}</span>
												<span className="ml-auto font-mono text-xs text-muted-foreground">{new Date(m.criado).toLocaleDateString("pt-BR")}</span>
												<Button asChild size="icon" variant="ghost" className="h-8 w-8">
													<a href={m.link} target="_blank" rel="noreferrer" aria-label="Abrir o ticket" title="Abrir o ticket">
														<ExternalLink className="h-4 w-4" />
													</a>
												</Button>
												{podeEditar && (m.status === "pendente" || m.status === "aprovada") && (
													<Button size="sm" variant="ghost" disabled={ocupado === m.id} onClick={() => encerrar(m)}>
														{ocupado === m.id ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Lock className="mr-1.5 h-4 w-4" />}
														{m.status === "pendente" ? "Recusar" : "Encerrar"}
													</Button>
												)}
											</div>
											{m.motivo && <p className="text-sm text-muted-foreground">{m.motivo}</p>}
											<div className="flex items-center gap-3">
												<div className="h-1.5 flex-1 overflow-hidden bg-muted">
													<div className="h-full bg-primary" style={{ width: `${m.quantidade ? Math.min(100, (m.entraram / m.quantidade) * 100) : 0}%` }} />
												</div>
												<span className="text-right font-mono text-xs tabular-nums text-muted-foreground">
													{m.entraram} de {m.quantidade || "?"} entraram
												</span>
											</div>
											{m.convite && (
												<p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
													<Link2 className="h-3.5 w-3.5" /> <span className="break-all font-mono">discord.gg/{m.convite}</span>
													{m.expira && <span>expira <span className="font-mono">{new Date(m.expira).toLocaleString("pt-BR")}</span></span>}
												</p>
											)}
										</div>
									))}
								</div>
							)}
						</GlassPanel>
					)}

					{aba === "recrutadores" && (
						<GlassPanel title="Quem mais recruta" icon={Trophy} bodyClassName={dados.recrutadores.length ? "p-0" : undefined}>
							{dados.recrutadores.length === 0 ? (
								<EmptyState icon={UserPlus} title="Ninguém recrutou ainda" description="Cada recrutador pega o próprio link no painel ou com /recrutamento link." />
							) : (
								<div className="divide-y divide-border">
									{dados.recrutadores.map((r, i) => (
										<div key={r.usuario?.id || i} className="flex items-center gap-3 px-5 py-3">
											<span className={cn("w-6 text-center font-mono text-xs", i < 3 ? "font-bold text-foreground" : "text-muted-foreground")}>{i + 1}</span>
											<FotoUsuario src={r.usuario?.avatar} />
											<div className="min-w-0 flex-1">
												<p className="flex items-center gap-1.5 text-sm font-medium">
													<span className="truncate">{r.usuario?.nome}</span>
													{r.meta_batida && <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-label="Bateu uma meta" />}
												</p>
												<p className="text-xs text-muted-foreground">
													<span className="font-mono">{r.no_servidor}</span> ainda no servidor · <span className="font-mono">{r.mes}</span> este mês
												</p>
											</div>
											<span className="numero">{r.total}</span>
											{podeEditar && r.convite && (
												<Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Trocar o link" title="Trocar o link" disabled={ocupado === r.usuario?.id} onClick={() => fazer(r.usuario.id, () => api.delete(`/api/migrec/recrutadores/${r.usuario.id}/link`), "Link antigo apagado")}>
													<RotateCcw className="h-4 w-4" />
												</Button>
											)}
										</div>
									))}
								</div>
							)}
						</GlassPanel>
					)}

					{aba === "config" && (
						<div className="grid items-start gap-6 lg:grid-cols-2">
							<GlassPanel title="Migração" icon={Truck} bodyClassName="space-y-4">
								<SettingRow label="Ativar migração">
									<Switch aria-label="Ativar migração" disabled={!podeEditar} checked={config.migracao.ativo} onCheckedChange={(ativo) => setMig({ ativo })} />
								</SettingRow>
								<Campo label="Cargos de quem chega">
									<ListaCargos paraDar cargos={dados.cargos} valor={config.migracao.cargos} onChange={(cargos) => setMig({ cargos })} vazio="Nenhum cargo é dado." disabled={!podeEditar} />
								</Campo>
								<div className="grid gap-4 sm:grid-cols-2">
									<Campo label="Canal do convite">
										<CanalUnico canais={canais} valor={config.migracao.canal_convite} onChange={(canal_convite) => setMig({ canal_convite })} placeholder="Canal do sistema" disabled={!podeEditar} />
									</Campo>
									<Campo label="Anunciar quem chega">
										<CanalUnico canais={canais} valor={config.migracao.canal_boas} onChange={(canal_boas) => setMig({ canal_boas })} placeholder="Não anunciar" disabled={!podeEditar} />
									</Campo>
								</div>
								<SettingRow label="Convite vale por">
									<CampoNumero valor={config.migracao.validade_horas} min={1} max={168} sufixo="h" disabled={!podeEditar} className="w-24" onChange={(validade_horas) => setMig({ validade_horas })} />
								</SettingRow>
								<SettingRow label="Vagas extras no convite" description="Além da quantidade pedida.">
									<CampoNumero valor={config.migracao.margem} min={0} max={50} disabled={!podeEditar} className="w-24" onChange={(margem) => setMig({ margem })} />
								</SettingRow>
								<p className="text-sm text-muted-foreground">
									Quem aprova é a equipe do ticket.{" "}
									<Link href="/dashboard/outros/tickets" className="font-semibold text-foreground underline underline-offset-4 hover:text-muted-foreground">
										Abrir Tickets
									</Link>
								</p>
							</GlassPanel>
							<div className="space-y-6">
								<GlassPanel title="Recrutamento" icon={UserPlus} bodyClassName="space-y-4">
									<SettingRow label="Ativar recrutamento">
										<Switch aria-label="Ativar recrutamento" disabled={!podeEditar} checked={config.recrutamento.ativo} onCheckedChange={(ativo) => setRec({ ativo })} />
									</SettingRow>
									<Campo label="Quem pode recrutar">
										<ListaCargos cargos={dados.cargos} valor={config.recrutamento.cargos_recrutadores} onChange={(cargos_recrutadores) => setRec({ cargos_recrutadores })} vazio="Escolha pelo menos um cargo." disabled={!podeEditar} />
									</Campo>
									<Campo label="Cargos de quem é recrutado">
										<ListaCargos paraDar cargos={dados.cargos} valor={config.recrutamento.cargos_recrutado} onChange={(cargos_recrutado) => setRec({ cargos_recrutado })} vazio="Nenhum cargo é dado." disabled={!podeEditar} />
									</Campo>
									<div className="grid gap-4 sm:grid-cols-2">
										<Campo label="Canal dos links">
											<CanalUnico canais={canais} valor={config.recrutamento.canal_convite} onChange={(canal_convite) => setRec({ canal_convite })} placeholder="Canal do sistema" disabled={!podeEditar} />
										</Campo>
										<Campo label="Anunciar quem chega">
											<CanalUnico canais={canais} valor={config.recrutamento.canal_boas} onChange={(canal_boas) => setRec({ canal_boas })} placeholder="Não anunciar" disabled={!podeEditar} />
										</Campo>
									</div>
									<SettingRow label="Idade mínima da conta" description="Contas mais novas entram, mas não contam.">
										<CampoNumero valor={config.recrutamento.idade_minima_dias} min={0} max={365} sufixo="dias" disabled={!podeEditar} className="w-28" onChange={(idade_minima_dias) => setRec({ idade_minima_dias })} />
									</SettingRow>
									<SettingRow label="Descontar quem sai" description="Quem deixa o servidor sai da conta do recrutador.">
										<Switch aria-label="Descontar quem sai" disabled={!podeEditar} checked={config.recrutamento.descontar_saidas} onCheckedChange={(descontar_saidas) => setRec({ descontar_saidas })} />
									</SettingRow>
								</GlassPanel>
								<GlassPanel title="Metas de recrutamento" description="Ao chegar no número, a pessoa ganha o cargo." icon={Target} bodyClassName="space-y-3">
									{config.recrutamento.metas.length === 0 && <EmptyState icon={Target} title="Sem metas" className="p-6" />}
									{config.recrutamento.metas.length > 0 && (
										<div className="divide-y divide-border border border-border bg-background">
											{config.recrutamento.metas.map((m, i) => {
												const mudar = (p: Partial<typeof m>) => setRec({ metas: config.recrutamento.metas.map((x, j) => (j === i ? { ...x, ...p } : x)) });
												return (
													<div key={i} className="flex flex-wrap items-center gap-3 p-3">
														<CampoNumero valor={m.quantidade} min={1} max={10000} disabled={!podeEditar} className="w-24" onChange={(quantidade) => mudar({ quantidade })} />
														<span className="text-sm text-muted-foreground">recrutados ganha</span>
														<div className="min-w-[160px] flex-1">
															<CargoUnico cargos={dados.cargos} valor={m.cargo} onChange={(cargo) => mudar({ cargo })} disabled={!podeEditar} />
														</div>
														{podeEditar && (
															<Button size="icon" variant="ghost" aria-label="Excluir meta" onClick={() => setRec({ metas: config.recrutamento.metas.filter((_, j) => j !== i) })}>
																<Trash2 className="h-4 w-4" />
															</Button>
														)}
													</div>
												);
											})}
										</div>
									)}
									{podeEditar && config.recrutamento.metas.length < 20 && (
										<Button variant="outline" onClick={() => setRec({ metas: [...config.recrutamento.metas, { quantidade: (config.recrutamento.metas.at(-1)?.quantidade || 0) + 10, cargo: "" }] })}>
											<Plus className="mr-2 h-4 w-4" /> Adicionar meta
										</Button>
									)}
								</GlassPanel>
								<GlassPanel title="Logs" icon={ScrollText}>
									<CanalUnico canais={canais} valor={config.canal_logs} onChange={(canal_logs) => set({ canal_logs })} placeholder="Sem logs" disabled={!podeEditar} />
								</GlassPanel>
							</div>
						</div>
					)}

					{aba === "painel" && (
						<Section>
							<Opcoes
								disabled={!podeEditar}
								valor={config.painel.modo}
								onChange={(modo) => set({ painel: { ...config.painel, modo } })}
								opcoes={[
									{ id: "junto", titulo: "Tudo numa mensagem", descricao: "Migração e recrutamento juntos, com um menu de opções.", icone: Rows3 },
									{ id: "separado", titulo: "Mensagens separadas", descricao: "Cada um no seu canal, com botões e texto próprios.", icone: LayoutList },
								]}
							/>
							{(() => {
								const chave: ChavePainel = config.painel.modo === "junto" ? "junto" : painel;
								const mudar = (p: Partial<Painel>) => set({ painel: { ...config.painel, [chave]: { ...config.painel[chave], ...p } } });
								const valendo: ChavePainel[] = original.painel.modo === "junto" ? ["junto"] : ["migracao", "recrutamento"];
								const desligado = chave === "junto" ? !config.migracao.ativo && !config.recrutamento.ativo : !config[chave].ativo;
								return (
									<GlassPanel bodyClassName="space-y-4 p-4">
										{config.painel.modo === "separado" && (
											<Segmentos
												valor={painel}
												onChange={setPainel}
												opcoes={[
													{ id: "migracao", label: NOME_PAINEL.migracao },
													{ id: "recrutamento", label: NOME_PAINEL.recrutamento },
												]}
											/>
										)}
										<div className="flex flex-wrap items-center gap-3">
											<div className="min-w-[220px] flex-1">
												<CanalUnico canais={canais} valor={config.painel[chave].canal} onChange={(canal) => mudar({ canal })} placeholder={`Canal: ${NOME_PAINEL[chave]}`} disabled={!podeEditar} />
											</div>
											<BotaoPublicar
												nome={config.painel.modo === "junto" ? "painel" : "painéis"}
												publicado={dados.publicados.length > 0}
												alterado={alterado}
												temCanal={valendo.some((k) => original.painel[k].canal)}
												ocupado={ocupado === "painel"}
												disabled={!podeEditar}
												onClick={() => fazer("painel", () => api.post("/api/migrec/painel", {}), "Painel no ar!")}
											/>
										</div>
										<p className={cn("text-sm", desligado ? "flex items-start gap-2 border border-forte p-3" : "text-muted-foreground")}>
											{desligado && <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />}
											{desligado ? "Este sistema está desligado. Ative na aba Configuração para publicar." : config.painel.modo === "junto" ? "O menu mostra só as opções dos sistemas ligados." : dados.mensagens[chave].descricao}
										</p>
										{editor(dados.mensagens[chave], config.painel[chave].mensagem, (mensagem) => mudar({ mensagem }))}
									</GlassPanel>
								);
							})()}
						</Section>
					)}

					{aba === "mensagens" && (
						<GlassPanel bodyClassName="space-y-4 p-4">
							<Segmentos
								valor={msg}
								onChange={setMsg}
								opcoes={[
									{ id: "aprovada", label: "Migração aprovada" },
									{ id: "boas_migrado", label: "Chegada de migrado" },
									{ id: "link", label: "Link do recrutador" },
									{ id: "boas_recrutado", label: "Chegada de recrutado" },
								]}
							/>
							<p className="text-sm text-muted-foreground">{dados.mensagens[msg].descricao}</p>
							{editor(dados.mensagens[msg], config.mensagens[msg], (v) => set({ mensagens: { ...config.mensagens, [msg]: v } }))}
						</GlassPanel>
					)}
				</>
			)}
		</PaginaConfig>
	);
}
