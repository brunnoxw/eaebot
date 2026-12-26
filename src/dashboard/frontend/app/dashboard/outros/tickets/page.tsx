"use client";

import { useState } from "react";
import { AlertTriangle, BarChart3, Building2, Clock, Inbox, Layers, MessageSquareText, Plus, Settings2, ShieldCheck, Star, Ticket, Timer, Trash2, Trophy, Users } from "lucide-react";
import { Abas, Campo, EmptyState, GlassPanel, Opcoes, Section, Segmentos, SettingRow, StatTile, StatusPill } from "@/components/dash-ui";
import { BotaoPublicar, CanalUnico, ListaCargos, PaginaConfig } from "@/components/PaginaConfig";
import { CampoNumero } from "@/components/CampoNumero";
import { BarrasPorDia } from "@/components/graficos/BarrasPorDia";
import { Categorias } from "@/components/tickets/Categorias";
import { Equipe } from "@/components/tickets/Equipe";
import { ListaTickets } from "@/components/tickets/ListaTickets";
import { duracao, type ChaveMsg, type Config, type Departamento, type Resposta } from "@/components/tickets/tipos";
import { EditorMensagem } from "@/components/v2/EditorMensagem";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SeletorHora } from "@/components/SeletorHora";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/use-auth";
import { useConfig } from "@/hooks/use-config";
import { api } from "@/lib/api";
import type { V2 } from "@/lib/types-v2";
import { cn } from "@/lib/utils";

type Aba = "geral" | "tickets" | "equipe" | "atendimento" | "categorias" | "mensagens" | "config";
const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MENSAGENS: { id: ChaveMsg; label: string }[] = [
	{ id: "painel", label: "Painel" },
	{ id: "abertura", label: "Abertura" },
	{ id: "assumido", label: "Ticket assumido" },
	{ id: "fechado", label: "Ticket fechado" },
	{ id: "ranking", label: "Ranking da equipe" },
];

export default function TicketsPage() {
	const { can } = useAuth();
	const podeEditar = can("tickets");
	const estado = useConfig<Config, Resposta>("/api/tickets/config", "Se mudou o painel ou as categorias, atualize o painel no Discord.");
	const { dados, config, original, set, alterado, acao, ocupado, recarregar } = estado;
	const [aba, setAba] = useState<Aba>("geral");
	const [msg, setMsg] = useState<string>("painel");
	const [verFila, setVerFila] = useState(false);

	const publicar = (tipo: "painel" | "ranking") => acao(tipo, () => api.post(`/api/tickets/${tipo}`, {}).then(() => recarregar(true)), "Publicado no Discord!");
	const interruptor = (campo: keyof Config, label: string, description?: string) => (
		<SettingRow label={label} description={description}>
			<Switch aria-label={label} disabled={!podeEditar} checked={!!config?.[campo]} onCheckedChange={(v) => set({ [campo]: v } as Partial<Config>)} />
		</SettingRow>
	);

	return (
		<PaginaConfig
			estado={estado}
			podeEditar={podeEditar}
			cabecalho={{
				eyebrow: "Equipe",
				title: "Tickets",
				description: "Atendimento em conversas privadas, com fila, equipe e avaliação.",
				icon: Ticket,
				actions: original ? <StatusPill active={original.ativo} activeLabel="Tickets ativos" inactiveLabel="Tickets desligados" /> : undefined,
			}}
		>
			{dados && config && original && (
				<>
					<Abas
						valor={aba}
						onChange={(a) => (setVerFila(false), setAba(a))}
						abas={[
							{ id: "geral", label: "Visão geral", icone: BarChart3 },
							{ id: "tickets", label: "Tickets", icone: Inbox, total: dados.estatisticas.abertos },
							{ id: "equipe", label: "Ranking", icone: Trophy },
							{ id: "atendimento", label: "Equipe", icone: Users },
							{ id: "categorias", label: "Categorias", icone: Layers },
							{ id: "mensagens", label: "Mensagens", icone: MessageSquareText },
							{ id: "config", label: "Configuração", icone: Settings2, ativo: config.ativo },
						]}
					/>
					{aba === "geral" && (
						<VisaoGeral
							dados={dados}
							abrirFila={() => (setVerFila(true), setAba("tickets"))}
							configurar={(a) => setAba(a)}
						/>
					)}
					{aba === "tickets" && <ListaTickets config={original} podeEditar={podeEditar} inicial={verFila ? "fila" : "aberto"} aoMudar={() => recarregar(true)} />}

					{aba === "equipe" && (
						<>
							<Equipe config={original} />
							<GlassPanel title="Ranking no Discord" description="Uma mensagem fixa que se atualiza sozinha com quem mais atende." icon={Trophy} bodyClassName="space-y-4">
								<div className="grid gap-4 sm:grid-cols-2">
									<Campo label="Canal">
										<CanalUnico canais={dados.canais} valor={config.ranking.canal} onChange={(canal) => set({ ranking: { ...config.ranking, canal } })} placeholder="Não publicar" disabled={!podeEditar} />
									</Campo>
									<Campo label="Período">
										<Segmentos
											disabled={!podeEditar}
											valor={config.ranking.periodo}
											onChange={(periodo) => set({ ranking: { ...config.ranking, periodo } })}
											opcoes={[
												{ id: "semana", label: "Semana" },
												{ id: "mes", label: "Mês" },
												{ id: "total", label: "Sempre" },
											]}
										/>
									</Campo>
								</div>
								<BotaoPublicar nome="ranking" publicado={dados.ranking_publicado} alterado={alterado} temCanal={!!original.ranking.canal} ocupado={ocupado === "ranking"} disabled={!podeEditar} onClick={() => publicar("ranking")} />
							</GlassPanel>
						</>
					)}

					{aba === "atendimento" && (
						<div className="space-y-6">
							<Section label="Quem atende">
								<Opcoes
									disabled={!podeEditar}
									valor={config.usar_departamentos ? "deptos" : "unica"}
									onChange={(v) => set({ usar_departamentos: v === "deptos" })}
									opcoes={[
										{ id: "unica", titulo: "Equipe única", descricao: "Todo mundo da equipe vê e atende qualquer ticket.", icone: Users },
										{ id: "deptos", titulo: "Departamentos", descricao: "Cada ticket vai só para a equipe responsável, e dá para transferir.", icone: Building2 },
									]}
								/>
							</Section>
							<GlassPanel title="Equipe geral" description={config.usar_departamentos ? "Vê todos os departamentos. Bom para a gerência." : "Atende todos os tickets."} icon={ShieldCheck}>
								<ListaCargos cargos={dados.cargos} valor={config.cargos_suporte} onChange={(cargos_suporte) => set({ cargos_suporte })} vazio={config.usar_departamentos ? "Ninguém além dos departamentos." : "Sem cargo, só administradores atendem."} disabled={!podeEditar} />
							</GlassPanel>
							{config.usar_departamentos && <Departamentos config={config} set={set} cargos={dados.cargos} podeEditar={podeEditar} />}
							<Section label="Atendimento">
								<div className="grid gap-3 lg:grid-cols-2">
									{interruptor("mencionar_suporte", "Chamar a equipe ao abrir", "Menciona quem atende quando chega um ticket.")}
									{interruptor("assumir_ao_responder", "Assumir ao responder", "Quem da equipe responder primeiro vira o atendente.")}
								</div>
							</Section>
						</div>
					)}

					{aba === "categorias" && (
						<Categorias
							config={config}
							set={set}
							cargos={dados.cargos}
							podeEditar={podeEditar}
							editarMensagem={(i) => {
								setMsg(`cat:${i}`);
								setAba("mensagens");
							}}
						/>
					)}
					{aba === "mensagens" && <Mensagens dados={dados} config={config} set={set} msg={msg} setMsg={setMsg} podeEditar={podeEditar} />}

					{aba === "config" && (
						<div className="grid items-start gap-6 lg:grid-cols-2">
							<div className="space-y-6">
								<GlassPanel title="Sistema" icon={Settings2} bodyClassName="space-y-4">
									{interruptor("ativo", "Ativar tickets", "Libera o painel e o /ticket.")}
									<div className="grid gap-4 sm:grid-cols-2">
										<Campo label="Canal do painel">
											<CanalUnico canais={dados.canais} valor={config.painel.canal} onChange={(canal) => set({ painel: { ...config.painel, canal } })} disabled={!podeEditar} />
										</Campo>
										<Campo label="Canal dos tickets">
											<CanalUnico canais={dados.canais} valor={config.canal_threads} onChange={(canal_threads) => set({ canal_threads })} placeholder="O mesmo do painel" disabled={!podeEditar} />
										</Campo>
										<Campo label="Logs">
											<CanalUnico canais={dados.canais} valor={config.canal_logs} onChange={(canal_logs) => set({ canal_logs })} placeholder="Sem logs" disabled={!podeEditar} />
										</Campo>
										<Campo label="Transcripts">
											<CanalUnico canais={dados.canais} valor={config.canal_transcripts} onChange={(canal_transcripts) => set({ canal_transcripts })} placeholder="Não guardar" disabled={!podeEditar} />
										</Campo>
									</div>
									<Campo label="Como escolher a categoria">
										<Segmentos
											disabled={!podeEditar}
											valor={config.painel.estilo}
											onChange={(estilo) => set({ painel: { ...config.painel, estilo } })}
											opcoes={[
												{ id: "menu", label: "Menu" },
												{ id: "botoes", label: "Um botão por categoria" },
											]}
										/>
									</Campo>
									<Campo label="Nome do ticket" ajuda="Aceita {numero}, {usuario_tag}, {usuario_nome} e {categoria}.">
										<Input disabled={!podeEditar} value={config.nome_thread} maxLength={80} onChange={(e) => set({ nome_thread: e.target.value })} />
									</Campo>
									<BotaoPublicar publicado={dados.painel_publicado} alterado={alterado} temCanal={!!original.painel.canal} ocupado={ocupado === "painel"} disabled={!podeEditar} onClick={() => publicar("painel")} />
								</GlassPanel>
								<GlassPanel title="Quem pode abrir" icon={ShieldCheck} bodyClassName="space-y-4">
									<Campo label="Só estes cargos">
										<ListaCargos cargos={dados.cargos} valor={config.cargos_permitidos} onChange={(cargos_permitidos) => set({ cargos_permitidos })} vazio="Qualquer pessoa pode abrir." disabled={!podeEditar} />
									</Campo>
									<Campo label="Menos estes cargos">
										<ListaCargos cargos={dados.cargos} valor={config.cargos_bloqueados} onChange={(cargos_bloqueados) => set({ cargos_bloqueados })} vazio="Ninguém bloqueado." disabled={!podeEditar} />
									</Campo>
									<SettingRow label="Tickets abertos por pessoa">
										<CampoNumero valor={config.limite_por_usuario} min={1} max={10} disabled={!podeEditar} className="w-20" onChange={(limite_por_usuario) => set({ limite_por_usuario })} />
									</SettingRow>
								</GlassPanel>
							</div>
							<div className="space-y-6">
								<Horario config={config} set={set} podeEditar={podeEditar} />
								<GlassPanel title="Fechamento" icon={Timer} bodyClassName="space-y-3">
									<SettingRow label="Avisar ticket parado" description="0 não avisa.">
										<CampoNumero valor={config.inatividade_aviso_horas} min={0} max={720} sufixo="h" disabled={!podeEditar} className="w-24" onChange={(inatividade_aviso_horas) => set({ inatividade_aviso_horas })} />
									</SettingRow>
									<SettingRow label="Fechar ticket parado" description="0 nunca fecha sozinho.">
										<CampoNumero valor={config.inatividade_horas} min={0} max={720} sufixo="h" disabled={!podeEditar} className="w-24" onChange={(inatividade_horas) => set({ inatividade_horas })} />
									</SettingRow>
									{config.inatividade_horas > 0 && config.inatividade_aviso_horas >= config.inatividade_horas && (
										<p className="flex items-start gap-2 border border-forte p-3 text-xs">
											<AlertTriangle className="h-4 w-4 shrink-0" /> O aviso precisa vir antes do fechamento.
										</p>
									)}
									{interruptor("dono_pode_fechar", "Quem abriu pode fechar")}
									{interruptor("dono_pode_adicionar", "Quem abriu pode chamar pessoas")}
									{interruptor("pedir_motivo", "Pedir motivo ao fechar")}
									{interruptor("avaliacao", "Pedir avaliação", "De 1 a 5 estrelas, na DM. Entra no ranking.")}
									{interruptor("transcript_dm", "Mandar o transcript na DM")}
									{interruptor("apagar_ao_fechar", "Apagar a conversa ao fechar", "Desligado, ela fica trancada e arquivada.")}
								</GlassPanel>
							</div>
						</div>
					)}
				</>
			)}
		</PaginaConfig>
	);
}

type Props = { config: Config; set: (p: Partial<Config>) => void; podeEditar: boolean };

function VisaoGeral({ dados, abrirFila, configurar }: { dados: Resposta; abrirFila: () => void; configurar: (a: Aba) => void }) {
	const est = dados.estatisticas;
	const c = dados.config;
	const falta = [
		!c.categorias.length && { texto: "Crie as categorias que aparecem no painel", aba: "categorias" as Aba },
		!c.cargos_suporte.length && !c.usar_departamentos && { texto: "Escolha quem atende", aba: "atendimento" as Aba },
		!c.painel.canal && { texto: "Escolha o canal do painel", aba: "config" as Aba },
		!c.ativo && { texto: "Ative os tickets", aba: "config" as Aba },
		!dados.painel_publicado && { texto: "Publique o painel no Discord", aba: "config" as Aba },
	].filter(Boolean) as { texto: string; aba: Aba }[];
	const maior = Math.max(1, ...dados.por_categoria.map((x) => x.total));
	return (
		<>
			{falta.length > 0 && (
				<GlassPanel title="Falta para funcionar" icon={AlertTriangle} className="border-forte" bodyClassName="divide-y divide-border p-0">
					{falta.map((f) => (
						<div key={f.texto} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
							{f.texto}
							<Button size="sm" variant="outline" onClick={() => configurar(f.aba)}>
								Abrir
							</Button>
						</div>
					))}
				</GlassPanel>
			)}
			<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
				<StatTile icon={Inbox} label="Abertos agora" value={est.abertos} />
				<button type="button" onClick={abrirFila} aria-label="Ver tickets sem atendente" className="text-left [&>div]:h-full [&>div]:transition-colors hover:[&>div]:border-forte">
					<StatTile icon={AlertTriangle} label="Sem atendente" value={est.sem_atendente} tone={est.sem_atendente ? "amber" : "muted"} />
				</button>
				<StatTile icon={Clock} label="Primeira resposta" value={duracao(est.primeira_resposta_ms)} />
				<StatTile icon={Star} label={est.avaliacoes ? `Avaliação (${est.avaliacoes})` : "Avaliação"} value={est.media_avaliacao ? `${est.media_avaliacao}/5` : "-"} />
			</div>
			<div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
				<GlassPanel title="Tickets abertos por dia" description="Últimos 14 dias" icon={BarChart3}>
					<BarrasPorDia dados={dados.por_dia} campo="tickets" rotulo="Tickets" />
				</GlassPanel>
				<GlassPanel title="Por categoria" description={`${est.total} no total`} icon={Layers} bodyClassName="space-y-3">
					{dados.por_categoria.length === 0 && <EmptyState icon={Layers} title="Nenhum ticket ainda" />}
					{dados.por_categoria.map((x) => (
						<div key={x.nome} className="space-y-1">
							<div className="flex justify-between gap-3 text-sm">
								<span className="truncate">{x.nome}</span>
								<span className="font-mono tabular-nums text-muted-foreground">{x.total}</span>
							</div>
							<div className="h-1.5 overflow-hidden bg-muted">
								<div className="h-full bg-primary" style={{ width: `${(x.total / maior) * 100}%` }} />
							</div>
						</div>
					))}
				</GlassPanel>
			</div>
		</>
	);
}

function Departamentos({ config, set, podeEditar, cargos }: Props & { cargos: Resposta["cargos"] }) {
	const lista = config.departamentos;
	const mudar = (i: number, p: Partial<Departamento>) => set({ departamentos: lista.map((d, j) => (j === i ? { ...d, ...p } : d)) });
	return (
		<Section label="Departamentos">
			{lista.length === 0 && <EmptyState icon={Building2} title="Nenhum departamento" description="Exemplo: Financeiro, Denúncias, Parcerias. Depois ligue cada categoria ao seu departamento." />}
			<div className="grid items-start gap-4 lg:grid-cols-2">
				{lista.map((d, i) => {
					const categorias = config.categorias.filter((c) => d.id && c.departamento === d.id).map((c) => c.nome);
					return (
						<GlassPanel key={i} bodyClassName="space-y-4">
							<div className="flex gap-2">
								<Input className="w-20 shrink-0 text-center" disabled={!podeEditar} value={d.emoji} maxLength={80} placeholder="Emoji" aria-label="Emoji" onChange={(e) => mudar(i, { emoji: e.target.value })} />
								<Input className="min-w-0 flex-1" disabled={!podeEditar} value={d.nome} maxLength={60} placeholder="Nome do departamento" aria-label="Nome do departamento" onChange={(e) => mudar(i, { nome: e.target.value })} />
								{podeEditar && (
									<Button
										size="icon"
										variant="ghost"
										aria-label="Excluir departamento"
										onClick={() => set({ departamentos: lista.filter((_, j) => j !== i), categorias: config.categorias.map((c) => (d.id && c.departamento === d.id ? { ...c, departamento: "" } : c)) })}
									>
										<Trash2 className="h-4 w-4" />
									</Button>
								)}
							</div>
							<Input disabled={!podeEditar} value={d.descricao} maxLength={100} placeholder="O que ele resolve (opcional)" aria-label="Descrição" onChange={(e) => mudar(i, { descricao: e.target.value })} />
							<Campo label="Quem atende">
								<ListaCargos cargos={cargos} valor={d.cargos} onChange={(ids) => mudar(i, { cargos: ids })} vazio="Escolha pelo menos um cargo." disabled={!podeEditar} />
							</Campo>
							<p className="text-xs text-muted-foreground">{categorias.length ? `Recebe: ${categorias.join(", ")}` : "Nenhuma categoria ligada ainda."}</p>
						</GlassPanel>
					);
				})}
			</div>
			{podeEditar && lista.length < 25 && (
				<Button variant="outline" onClick={() => set({ departamentos: [...lista, { id: "", nome: "", emoji: "", descricao: "", cargos: [] }] })}>
					<Plus className="mr-2 h-4 w-4" /> Novo departamento
				</Button>
			)}
		</Section>
	);
}

function Horario({ config, set, podeEditar }: Props) {
	const h = config.horario;
	const mudar = (p: Partial<Config["horario"]>) => set({ horario: { ...h, ...p } });
	return (
		<GlassPanel title="Horário de atendimento" icon={Clock} bodyClassName="space-y-4">
			<SettingRow label="Ter horário" description="Desligado, atende a qualquer hora.">
				<Switch aria-label="Ter horário" disabled={!podeEditar} checked={h.ativo} onCheckedChange={(ativo) => mudar({ ativo })} />
			</SettingRow>
			{h.ativo && (
				<>
					<div role="group" aria-label="Dias de atendimento" className="flex flex-wrap gap-1.5">
						{DIAS.map((nome, d) => {
							const ligado = h.dias.includes(d);
							return (
								<button
									key={nome}
									type="button"
									aria-pressed={ligado}
									disabled={!podeEditar}
									onClick={() => mudar({ dias: ligado ? h.dias.filter((x) => x !== d) : [...h.dias, d].sort() })}
									className={cn("border px-3 py-2 font-mono text-xs font-medium transition-colors disabled:opacity-50", ligado ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:border-forte hover:text-foreground")}
								>
									{nome}
								</button>
							);
						})}
					</div>
					<div className="grid grid-cols-2 gap-4">
						<Campo label="Das">
							<SeletorHora rotulo="Início" disabled={!podeEditar} valor={h.inicio} onChange={(inicio) => mudar({ inicio })} />
						</Campo>
						<Campo label="Até">
							<SeletorHora rotulo="Fim" disabled={!podeEditar} valor={h.fim} onChange={(fim) => mudar({ fim })} />
						</Campo>
					</div>
					<Campo label="Fora do horário">
						<Segmentos
							disabled={!podeEditar}
							valor={h.fora}
							onChange={(fora) => mudar({ fora })}
							opcoes={[
								{ id: "avisar", label: "Abre com aviso" },
								{ id: "bloquear", label: "Não abre" },
							]}
						/>
					</Campo>
					<Campo label="Aviso" ajuda="Vazio usa o texto padrão, com os dias e horários.">
						<Textarea disabled={!podeEditar} value={h.aviso} maxLength={500} rows={2} onChange={(e) => mudar({ aviso: e.target.value })} />
					</Campo>
				</>
			)}
		</GlassPanel>
	);
}

function Mensagens({ dados, config, set, msg, setMsg, podeEditar }: Props & { dados: Resposta; msg: string; setMsg: (m: string) => void }) {
	const i = msg.startsWith("cat:") ? Number(msg.slice(4)) : -1;
	const cat = config.categorias[i];
	const chave: ChaveMsg = cat ? "abertura" : MENSAGENS.some((m) => m.id === msg) ? (msg as ChaveMsg) : "painel";
	const valor = cat
		? (cat.mensagem_abertura ?? config.mensagem_abertura)
		: { painel: config.painel.mensagem, ranking: config.ranking.mensagem, abertura: config.mensagem_abertura, assumido: config.mensagem_assumido, fechado: config.mensagem_fechado }[chave];
	const mudar = (v: V2[] | null) => {
		if (cat) set({ categorias: config.categorias.map((c, j) => (j === i ? { ...c, mensagem_abertura: v } : c)) });
		else if (chave === "painel") set({ painel: { ...config.painel, mensagem: v } });
		else if (chave === "ranking") set({ ranking: { ...config.ranking, mensagem: v } });
		else set({ [`mensagem_${chave}`]: v } as Partial<Config>);
	};
	return (
		<GlassPanel bodyClassName="space-y-4 p-4">
			<Segmentos valor={cat ? msg : chave} onChange={setMsg} opcoes={[...MENSAGENS, ...config.categorias.map((c, j) => ({ id: `cat:${j}`, label: `Abertura: ${c.nome}` }))]} />
			<p className="text-sm text-muted-foreground">{cat ? (cat.mensagem_abertura ? `Usada só em ${cat.nome}.` : `${cat.nome} usa a abertura comum. Ao editar, ela ganha uma mensagem própria.`) : dados.mensagens[chave].descricao}</p>
			<EditorMensagem key={cat ? msg : chave} def={{ ...dados.mensagens[chave], chave: cat ? msg : chave }} value={valor} onChange={mudar} onRestaurar={() => mudar(null)} disabled={!podeEditar} cor={dados.previa.cor} botName={dados.previa.bot_nome} botAvatar={dados.previa.bot_avatar} />
		</GlassPanel>
	);
}
