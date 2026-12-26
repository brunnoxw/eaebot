"use client";

import { useEffect, useState } from "react";
import { AtSign, Ban, Check, ClipboardCheck, ExternalLink, Flag, Heart, Hourglass, Loader2, MessageCircle, MessageSquare, MessageSquareText, Palette, ScrollText, Settings2, Trash2, UserX, X } from "lucide-react";
import { Abas, Campo, EmptyState, FotoUsuario, GlassPanel, Segmentos, SettingRow, StatTile, StatusPill } from "@/components/dash-ui";
import { BotaoPublicar, CanalUnico, ListaCargos, PaginaConfig } from "@/components/PaginaConfig";
import { CampoNumero } from "@/components/CampoNumero";
import { confirmar } from "@/components/Confirmar";
import { Deslizante, EditorCard, Elemento, Escolha, usePreviaCard, type VisualComum } from "@/components/EditorCard";
import { SeletorCor } from "@/components/SeletorCor";
import { Rotulo } from "@/components/marca/Rotulo";
import type { CanalOpcao, CargoOpcao } from "@/components/seletores";
import { UserChip, UserPicker, type UsuarioOpcao } from "@/components/UserPicker";
import { EditorMensagem } from "@/components/v2/EditorMensagem";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/use-auth";
import { useConfig } from "@/hooks/use-config";
import { api } from "@/lib/api";
import type { MensagemDef, V2 } from "@/lib/types-v2";

const CORES = {
	escuro: { destaque: "#FFFFFF", cartao: "#0E0E0E" },
	claro: { destaque: "#0A0A0A", cartao: "#F2F2F2" },
};

type Visual = VisualComum & {
	formato: "auto" | "padrao" | "quadrado";
	rotulo: string;
	cor_cartao: string;
	cartao_opacidade: number;
	cartao_raio: number;
	texto_alinhamento: "esquerda" | "centro";
	texto_tamanho: number;
	aspas: boolean;
	mostrar_numero: boolean;
	mostrar_comentarios: boolean;
	mostrar_data: boolean;
};

type Config = {
	ativo: boolean;
	canal: string;
	canal_logs: string;
	permitir_anonimo: boolean;
	permitir_identificado: boolean;
	permitir_comentarios: boolean;
	comentarios_anonimos: boolean;
	permitir_curtidas: boolean;
	aprovacao: { ativo: boolean; canal: string; cargos: string[]; mostrar_autor: boolean; avisar_autor: boolean; mensagem: V2[] | null };
	logs: { ativo: boolean; mostrar_autor: boolean };
	mostrar_autor_dashboard: boolean;
	max_marcados: number;
	avisar_alvo_dm: boolean;
	avisar_autor_comentario: boolean;
	cooldown_seg: number;
	tamanho_max: number;
	visual: Visual;
	bloqueados: string[];
	palavras_bloqueadas: string[];
	painel: { canal: string; mensagem: V2[] | null };
	mensagem_tell: V2[] | null;
	mensagens: Record<ChaveExtra, V2[] | null>;
};
type Comentario = { id: string; usuario: UsuarioOpcao; texto: string; anonimo: boolean; em: string };
type Tell = {
	id: string;
	numero: number;
	autor: UsuarioOpcao;
	marcados: UsuarioOpcao[];
	anonimo: boolean;
	texto: string;
	curtidas: number;
	comentarios: Comentario[];
	denuncias: number;
	data: string;
	link: string | null;
};
type ChaveExtra = "aprovado" | "negado" | "dm_aprovado" | "dm_negado" | "dm_marcado" | "dm_comentario" | "comentarios";
type ChaveMsg = "tell" | "painel" | "aprovacao" | ChaveExtra;
const GRUPOS_MSG: { titulo: string; chaves: ChaveMsg[] }[] = [
	{ titulo: "Canal", chaves: ["tell", "comentarios", "painel"] },
	{ titulo: "Aprovação", chaves: ["aprovacao", "aprovado", "negado"] },
	{ titulo: "DM", chaves: ["dm_aprovado", "dm_negado", "dm_marcado", "dm_comentario"] },
];
type Resposta = {
	sucesso: boolean;
	erro?: string;
	config: Config;
	painel_publicado: boolean;
	estatisticas: { total: number; comentarios: number; curtidas: number; denunciados: number; pendentes: number };
	tells: Tell[];
	pendentes: Tell[];
	bloqueados: UsuarioOpcao[];
	mensagens: Record<ChaveMsg, MensagemDef>;
	cargos: CargoOpcao[];
	canais: CanalOpcao[];
	previa: { cor: string; bot_nome: string; bot_avatar: string | null };
};
type Aba = "tells" | "aprovacao" | "config" | "imagem" | "mensagens";

export default function TellonymPage() {
	const { can } = useAuth();
	const podeEditar = can("tellonym");
	const estado = useConfig<Config, Resposta>("/api/tellonym/config", "O Tellonym já usa a nova configuração.");
	const { dados, config, original, set, alterado, acao, ocupado, recarregar } = estado;
	const [aba, setAba] = useState<Aba>("tells");
	const [conhecidos, setConhecidos] = useState<UsuarioOpcao[]>([]);
	const [msg, setMsg] = useState<ChaveMsg>("tell");
	const [palavra, setPalavra] = useState("");
	const [filtro, setFiltro] = useState<"todos" | "denunciados">("todos");
	const [aberto, setAberto] = useState<string | null>(null);
	const [negando, setNegando] = useState<Tell | null>(null);
	const [motivo, setMotivo] = useState("");
	const previa = usePreviaCard("/api/tellonym/card", aba !== "tells" && config?.visual.ativo ? { visual: config.visual } : null);
	useEffect(() => {
		if (dados) setConhecidos((a) => [...dados.bloqueados, ...a.filter((u) => !dados.bloqueados.some((b) => b.id === u.id))]);
	}, [dados]);

	const setVisual = (p: Partial<Visual>) => config && set({ visual: { ...config.visual, ...p } });
	const setAprov = (p: Partial<Config["aprovacao"]>) => config && set({ aprovacao: { ...config.aprovacao, ...p } });
	const apagar = async (url: string, chave: string, titulo: string) => {
		if (!(await confirmar({ titulo: titulo.replace("apagado", "será apagado") + ".", descricao: "Some do Discord e não dá para desfazer.", acao: "Apagar", perigo: true }))) return;
		if (await acao(chave, () => api.delete(url), titulo)) recarregar(true);
	};
	const avaliar = async (t: Tell, decisao: "aprovar" | "negar", razao = "") => {
		const ok = await acao(t.id, () => api.post(`/api/tellonym/tells/${t.id}/${decisao}`, { motivo: razao }), decisao === "aprovar" ? `Tell #${t.numero} publicado` : `Tell #${t.numero} negado`);
		if (ok) setNegando(null);
		recarregar(true);
	};
	const addPalavra = () => {
		const p = palavra.trim();
		if (config && p && !config.palavras_bloqueadas.includes(p)) set({ palavras_bloqueadas: [...config.palavras_bloqueadas, p] });
		setPalavra("");
	};
	const canais = dados?.canais.filter((c) => c.tipo !== 4) || [];
	const lista = (dados?.tells || []).filter((t) => filtro === "todos" || t.denuncias > 0);
	const interruptor = (campo: keyof Config, label: string, description?: string) => (
		<SettingRow label={label} description={description}>
			<Switch aria-label={label} disabled={!podeEditar} checked={!!config?.[campo]} onCheckedChange={(v) => set({ [campo]: v } as Partial<Config>)} />
		</SettingRow>
	);
	const mensagemAtual = config && { tell: config.mensagem_tell, painel: config.painel.mensagem, aprovacao: config.aprovacao.mensagem, ...config.mensagens }[msg];
	const mudarMensagem = (v: V2[] | null) => {
		if (!config) return;
		if (msg === "tell") set({ mensagem_tell: v });
		else if (msg === "painel") set({ painel: { ...config.painel, mensagem: v } });
		else if (msg === "aprovacao") setAprov({ mensagem: v });
		else set({ mensagens: { ...config.mensagens, [msg]: v } });
	};

	return (
		<PaginaConfig
			estado={estado}
			podeEditar={podeEditar}
			cabecalho={{
				eyebrow: "Comunidade",
				title: "Tellonym",
				description: "Mensagens anônimas que viram um card, com curtidas, comentários e aprovação.",
				icon: MessageSquare,
				actions: original ? <StatusPill active={original.ativo} activeLabel="Tellonym ativo" inactiveLabel="Tellonym desligado" /> : undefined,
			}}
		>
			{dados && config && original && (
				<>
					<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
						<StatTile icon={MessageSquare} label="Tells enviados" value={dados.estatisticas.total} />
						<StatTile icon={Heart} label="Curtidas" value={dados.estatisticas.curtidas} />
						<StatTile icon={MessageCircle} label="Comentários" value={dados.estatisticas.comentarios} tone="muted" />
						<StatTile icon={Flag} label="Com denúncia" value={dados.estatisticas.denunciados} tone={dados.estatisticas.denunciados ? "destructive" : "muted"} />
					</div>
					<Abas
						valor={aba}
						onChange={setAba}
						abas={[
							{ id: "tells", label: "Tells", icone: MessageSquare },
							{ id: "aprovacao", label: "Aprovação", icone: ClipboardCheck, ativo: config.aprovacao.ativo, total: dados.estatisticas.pendentes || undefined },
							{ id: "config", label: "Configuração", icone: Settings2, ativo: config.ativo },
							{ id: "imagem", label: "Imagem", icone: Palette },
							{ id: "mensagens", label: "Mensagens", icone: MessageSquareText },
						]}
					/>

					{aba === "tells" && (
						<GlassPanel
							title="Últimos 100"
							icon={MessageSquare}
							bodyClassName={lista.length ? "p-0" : undefined}
							action={
								<Segmentos
									valor={filtro}
									onChange={setFiltro}
									opcoes={[
										{ id: "todos", label: "Todos" },
										{ id: "denunciados", label: "Denunciados" },
									]}
								/>
							}
						>
							{lista.length === 0 ? (
								<EmptyState icon={MessageSquare} title={filtro === "denunciados" ? "Nenhuma denúncia" : "Nenhum tell ainda"} description={filtro === "todos" ? "Aparecem aqui quando alguém usar o painel ou o /tell." : undefined} />
							) : (
								<div className="divide-y divide-border">
							{lista.map((t) => (
								<div key={t.id} className="px-5 py-4">
									<div className="flex flex-wrap items-center gap-2 text-sm">
										<span className="font-mono text-xs text-muted-foreground">#{t.numero}</span>
										<FotoUsuario src={t.autor.avatar} className="h-6 w-6" />
										<span className="font-medium">{t.autor.nome}</span>
										{t.anonimo && (
											<Badge variant="outline" className="gap-1">
												<UserX className="h-3 w-3" /> anônimo
											</Badge>
										)}
										{t.marcados.map((m) => (
											<Badge key={m.id} variant="secondary" className="gap-1">
												<AtSign className="h-3 w-3" /> {m.nome}
											</Badge>
										))}
										{t.denuncias > 0 && (
											<Badge variant="destructive" className="gap-1">
												<Flag className="h-3 w-3" /> <span className="font-mono">{t.denuncias}</span>
											</Badge>
										)}
										<span className="ml-auto font-mono text-xs text-muted-foreground">{new Date(t.data).toLocaleString("pt-BR")}</span>
										{t.link && (
											<a href={t.link} target="_blank" rel="noreferrer" aria-label="Abrir no Discord" title="Abrir no Discord" className="p-1 text-muted-foreground hover:text-foreground">
												<ExternalLink className="h-4 w-4" />
											</a>
										)}
										{podeEditar && (
											<Button size="sm" variant="ghost" aria-label="Apagar tell" disabled={ocupado === t.id} onClick={() => apagar(`/api/tellonym/tells/${t.id}`, t.id, `Tell #${t.numero} apagado`)}>
												{ocupado === t.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
											</Button>
										)}
									</div>
									<p className="mt-1.5 text-sm text-muted-foreground">{t.texto}</p>
									<button
										type="button"
										onClick={() => setAberto(aberto === t.id ? null : t.id)}
										className="mt-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
									>
										<MessageCircle className="h-3.5 w-3.5" /> <span className="font-mono">{t.comentarios.length}</span> comentário(s) · <Heart className="h-3.5 w-3.5" /> <span className="font-mono">{t.curtidas}</span>
									</button>
									{aberto === t.id && t.comentarios.length > 0 && (
										<div className="mt-3 divide-y divide-border border border-border bg-background">
											{t.comentarios.map((c) => (
												<div key={c.id} className="flex items-start gap-3 p-3">
													<FotoUsuario src={c.usuario.avatar} className="h-5 w-5" />
													<div className="min-w-0 flex-1 text-sm">
														<span className="font-medium">{c.usuario.nome}</span>
														{c.anonimo && <span className="ml-1 text-[11px] text-muted-foreground">(anônimo)</span>}
														<span className="ml-2 font-mono text-[11px] text-muted-foreground">{new Date(c.em).toLocaleString("pt-BR")}</span>
														<p className="text-muted-foreground">{c.texto}</p>
													</div>
													{podeEditar && (
														<Button
															size="icon"
															variant="ghost"
															className="h-7 w-7"
															aria-label="Apagar comentário"
															disabled={ocupado === c.id}
															onClick={() => apagar(`/api/tellonym/tells/${t.id}/comentarios/${c.id}`, c.id, "Comentário apagado")}
														>
															{ocupado === c.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
														</Button>
													)}
												</div>
											))}
										</div>
									)}
								</div>
							))}
								</div>
							)}
						</GlassPanel>
					)}

					{aba === "aprovacao" && (
						<div className="grid items-start gap-6 lg:grid-cols-2">
							<GlassPanel title="Como funciona" icon={ClipboardCheck} bodyClassName="space-y-4">
								<SettingRow label="Aprovar antes de publicar" description="O tell só aparece depois que a equipe aceitar.">
									<Switch aria-label="Aprovar antes de publicar" disabled={!podeEditar} checked={config.aprovacao.ativo} onCheckedChange={(ativo) => setAprov({ ativo })} />
								</SettingRow>
								{config.aprovacao.ativo && (
									<>
										<Campo label="Canal de aprovação" ajuda="Use um canal que só a equipe vê.">
											<CanalUnico canais={canais} valor={config.aprovacao.canal} onChange={(canal) => setAprov({ canal })} disabled={!podeEditar} />
										</Campo>
										<Campo label="Quem aprova e nega">
											<ListaCargos cargos={dados.cargos} valor={config.aprovacao.cargos} onChange={(cargos) => setAprov({ cargos })} vazio="Só quem pode gerenciar o servidor." disabled={!podeEditar} />
										</Campo>
										<SettingRow label="Mostrar quem mandou" description="Desligado, a equipe avalia sem saber o autor.">
											<Switch aria-label="Mostrar quem mandou" disabled={!podeEditar} checked={config.aprovacao.mostrar_autor} onCheckedChange={(mostrar_autor) => setAprov({ mostrar_autor })} />
										</SettingRow>
										<SettingRow label="Avisar o autor na DM" description="Conta se foi aprovado ou negado, sem dizer por quem.">
											<Switch aria-label="Avisar o autor na DM" disabled={!podeEditar} checked={config.aprovacao.avisar_autor} onCheckedChange={(avisar_autor) => setAprov({ avisar_autor })} />
										</SettingRow>
										<Campo caixa label="Editar as mensagens da aprovação">
											<div className="flex flex-wrap gap-2">
												{(["aprovacao", "aprovado", "negado", "dm_aprovado", "dm_negado"] as const).map((id) => (
													<Button key={id} size="sm" variant="outline" onClick={() => (setMsg(id), setAba("mensagens"))}>
														{dados.mensagens[id].nome}
													</Button>
												))}
											</div>
										</Campo>
									</>
								)}
							</GlassPanel>
							<GlassPanel title="Esperando aprovação" icon={Hourglass} bodyClassName={dados.pendentes.length ? "p-0" : undefined}>
								{dados.pendentes.length === 0 ? (
									<EmptyState icon={Check} title="Nada para aprovar" />
								) : (
									<div className="divide-y divide-border">
										{dados.pendentes.map((t) => (
											<div key={t.id} className="space-y-3 px-5 py-4">
												<div className="flex flex-wrap items-center gap-2 text-sm">
													<span className="font-mono text-xs text-muted-foreground">#{t.numero}</span>
													{t.anonimo && !original.aprovacao.mostrar_autor ? <span className="text-muted-foreground">Autor oculto</span> : <span className="font-medium">{t.autor.nome}</span>}
													{t.marcados.map((m) => (
														<Badge key={m.id} variant="secondary" className="gap-1">
															<AtSign className="h-3 w-3" /> {m.nome}
														</Badge>
													))}
													<span className="ml-auto font-mono text-xs text-muted-foreground">{new Date(t.data).toLocaleString("pt-BR")}</span>
												</div>
												<p className="whitespace-pre-wrap break-words text-sm">{t.texto}</p>
												{podeEditar && (
													<div className="flex gap-2">
														<Button size="sm" disabled={ocupado === t.id} onClick={() => avaliar(t, "aprovar")}>
															{ocupado === t.id ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Check className="mr-1.5 h-4 w-4" />} Aprovar
														</Button>
														<Button size="sm" variant="outline" disabled={ocupado === t.id} onClick={() => (setMotivo(""), setNegando(t))}>
															<X className="mr-1.5 h-4 w-4" /> Negar
														</Button>
													</div>
												)}
											</div>
										))}
									</div>
								)}
							</GlassPanel>
						</div>
					)}

					{aba === "config" && (
						<div className="grid items-start gap-6 lg:grid-cols-2">
							<div className="space-y-6">
								<GlassPanel title="Envio" icon={Settings2} bodyClassName="space-y-3">
									{interruptor("ativo", "Ativar Tellonym", "Libera o /tell e o botão do painel.")}
									<Campo caixa label="Canal dos tells">
										<CanalUnico canais={canais} valor={config.canal} onChange={(canal) => set({ canal })} disabled={!podeEditar} />
									</Campo>
									{interruptor("permitir_anonimo", "Permitir anônimo")}
									{interruptor("permitir_identificado", "Permitir com nome", "Com os dois ligados, a pessoa escolhe ao enviar.")}
									<SettingRow label="Pessoas marcadas por tell" description="0 desliga a marcação.">
										<CampoNumero valor={config.max_marcados} min={0} max={3} disabled={!podeEditar} className="w-20" onChange={(max_marcados) => set({ max_marcados })} />
									</SettingRow>
									{config.max_marcados > 0 && interruptor("avisar_alvo_dm", "Avisar marcados na DM")}
									<SettingRow label="Espera entre tells">
										<CampoNumero valor={config.cooldown_seg} min={0} max={86400} sufixo="s" disabled={!podeEditar} className="w-28" onChange={(cooldown_seg) => set({ cooldown_seg })} />
									</SettingRow>
									<SettingRow label="Tamanho máximo do texto">
										<CampoNumero valor={config.tamanho_max} min={20} max={1000} disabled={!podeEditar} className="w-28" onChange={(tamanho_max) => set({ tamanho_max })} />
									</SettingRow>
								</GlassPanel>
							</div>
							<div className="space-y-6">
								<GlassPanel title="Interações" icon={Heart} bodyClassName="space-y-3">
									{interruptor("permitir_curtidas", "Curtidas", "Botão de curtir com contador.")}
									{interruptor("permitir_comentarios", "Comentários", "Todo mundo pode comentar no tell.")}
									{config.permitir_comentarios && interruptor("comentarios_anonimos", "Comentários anônimos", "Quem comenta escolhe se o nome aparece.")}
									{config.permitir_comentarios && interruptor("avisar_autor_comentario", "Avisar o autor de comentários", "Na DM, sem revelar quem ele é.")}
								</GlassPanel>
								<GlassPanel title="Logs e anonimato" icon={ScrollText} bodyClassName="space-y-3">
									<SettingRow label="Registrar no Discord" description="Envios, comentários, decisões e denúncias.">
										<Switch aria-label="Registrar no Discord" disabled={!podeEditar} checked={config.logs.ativo} onCheckedChange={(ativo) => set({ logs: { ...config.logs, ativo } })} />
									</SettingRow>
									{config.logs.ativo && (
										<>
											<Campo caixa label="Canal de logs">
												<CanalUnico canais={canais} valor={config.canal_logs} onChange={(canal_logs) => set({ canal_logs })} placeholder="Sem logs" disabled={!podeEditar} />
											</Campo>
											<SettingRow label="Mostrar o autor nas logs" description="Desligado, tells e comentários anônimos ficam sem nome.">
												<Switch aria-label="Mostrar o autor nas logs" disabled={!podeEditar} checked={config.logs.mostrar_autor} onCheckedChange={(mostrar_autor) => set({ logs: { ...config.logs, mostrar_autor } })} />
											</SettingRow>
										</>
									)}
									{interruptor("mostrar_autor_dashboard", "Mostrar o autor nesta página", "Desligado, os anônimos aparecem como Autor oculto.")}
								</GlassPanel>
							</div>
							<GlassPanel title="Bloqueios" icon={Ban} className="lg:col-span-2" bodyClassName="grid gap-6 lg:grid-cols-2">
					<Campo label="Pessoas bloqueadas" ajuda="Não enviam, não comentam e não podem ser marcadas.">
						{podeEditar && (
							<UserPicker
								buscarUrl="/api/tellonym/usuarios"
								selecionados={config.bloqueados}
								conhecidos={conhecidos}
								placeholder="Bloquear usuário"
								onChange={(ids, marcados) => {
									setConhecidos((a) => [...a.filter((u) => !ids.includes(u.id)), ...marcados]);
									set({ bloqueados: ids });
								}}
							/>
						)}
						<div className="flex flex-wrap gap-1.5">
							{config.bloqueados.length === 0 && <p className="text-sm text-muted-foreground">Ninguém.</p>}
							{config.bloqueados.map((id) => (
								<UserChip
									key={id}
									usuario={conhecidos.find((u) => u.id === id) || { id, nome: id, avatar: null, bot: false, noServidor: false }}
									onRemove={podeEditar ? () => set({ bloqueados: config.bloqueados.filter((x) => x !== id) }) : undefined}
								/>
							))}
						</div>
					</Campo>
					<Campo label="Palavras bloqueadas" ajuda="Vale para tells e comentários.">
						{podeEditar && (
							<div className="flex gap-2">
								<Input value={palavra} onChange={(e) => setPalavra(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addPalavra()} placeholder="Digite e Enter" />
								<Button variant="outline" onClick={addPalavra}>
									Adicionar
								</Button>
							</div>
						)}
						<div className="flex flex-wrap gap-1.5">
							{config.palavras_bloqueadas.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma.</p>}
							{config.palavras_bloqueadas.map((p) => (
								<Badge key={p} variant="secondary" className="gap-1 normal-case tracking-normal">
									{p}
									{podeEditar && (
										<button type="button" aria-label={`Remover ${p}`} className="p-0.5 hover:text-destructive" onClick={() => set({ palavras_bloqueadas: config.palavras_bloqueadas.filter((x) => x !== p) })}>
											<X className="h-3 w-3" />
										</button>
									)}
								</Badge>
							))}
						</div>
					</Campo>
							</GlassPanel>
						</div>
					)}

			{aba === "imagem" && (
				<GlassPanel title="Card do tell" description="Escolha se os tells vão com ou sem imagem e deixe a imagem do seu jeito." icon={Palette}>
					<EditorCard
						visual={config.visual}
						onChange={setVisual}
						previa={previa}
						disabled={!podeEditar}
						semImagem="O tell vai como texto, com os mesmos botões"
						avisoMensagem={config.mensagem_tell && !JSON.stringify(config.mensagem_tell).includes("{imagem}") ? "Sua mensagem não tem {imagem}, então o card não aparece. Adicione uma galeria com {imagem} na aba Mensagens." : null}
						layout={
							<>
								<Escolha label="Tamanho da imagem" valor={config.visual.formato} disabled={!podeEditar} onChange={(formato) => setVisual({ formato })} opcoes={[["auto", "Acompanha o texto"], ["padrao", "16:9"], ["quadrado", "Quadrado"]]} />
								<Escolha label="Alinhamento do texto" valor={config.visual.texto_alinhamento} disabled={!podeEditar} onChange={(texto_alinhamento) => setVisual({ texto_alinhamento })} opcoes={[["esquerda", "Esquerda"], ["centro", "Centro"]]} />
								<div className="grid gap-4 sm:grid-cols-2">
									<Deslizante label="Tamanho do texto" valor={config.visual.texto_tamanho} min={28} max={64} passo={2} disabled={!podeEditar} mostrar={(v) => `${v}px`} onChange={(texto_tamanho) => setVisual({ texto_tamanho })} />
									<Deslizante label="Cantos do cartão" valor={config.visual.cartao_raio} min={0} max={60} passo={2} disabled={!podeEditar} mostrar={(v) => `${v}px`} onChange={(cartao_raio) => setVisual({ cartao_raio })} />
									<Deslizante label="Opacidade do cartão" valor={config.visual.cartao_opacidade} min={0} max={1} passo={0.05} disabled={!podeEditar} onChange={(cartao_opacidade) => setVisual({ cartao_opacidade })} />
									<Campo label="Cor do cartão">
										<SeletorCor rotulo="Cor do cartão" value={config.visual.cor_cartao} padrao={CORES[config.visual.tema].cartao} disabled={!podeEditar} onChange={(cor_cartao) => setVisual({ cor_cartao })} />
									</Campo>
								</div>
							</>
						}
						textos={
							<Campo label="Etiqueta no topo">
								<Input disabled={!podeEditar} value={config.visual.rotulo} maxLength={24} placeholder="Vazio = não aparece" onChange={(e) => setVisual({ rotulo: e.target.value })} />
							</Campo>
						}
						elementos={
							<>
								<Elemento label="Número do tell" valor={config.visual.mostrar_numero} disabled={!podeEditar} onChange={(mostrar_numero) => setVisual({ mostrar_numero })} />
								<Elemento label="Aspas" valor={config.visual.aspas} disabled={!podeEditar} onChange={(aspas) => setVisual({ aspas })} />
								<Elemento label="Comentários" valor={config.visual.mostrar_comentarios} disabled={!podeEditar} onChange={(mostrar_comentarios) => setVisual({ mostrar_comentarios })} />
								<Elemento label="Data" valor={config.visual.mostrar_data} disabled={!podeEditar} onChange={(mostrar_data) => setVisual({ mostrar_data })} />
							</>
						}
					/>
				</GlassPanel>
			)}

					{aba === "mensagens" && (
						<GlassPanel bodyClassName="space-y-4 p-4">
							<div className="flex flex-wrap gap-x-5 gap-y-3">
								{GRUPOS_MSG.map((g) => (
									<div key={g.titulo} className="space-y-1.5">
										<Rotulo>{g.titulo}</Rotulo>
										<Segmentos valor={msg} onChange={setMsg} opcoes={g.chaves.map((id) => ({ id, label: dados.mensagens[id].nome.replace(/^DM: /, "") }))} />
									</div>
								))}
							</div>
							<p className="text-sm text-muted-foreground">{msg === "tell" ? (config.visual.ativo ? "Use {imagem} para o card. {curtidas} e {comentarios} funcionam no texto dos botões." : "Sem imagem, o texto do tell entra no lugar de {imagem}.") : dados.mensagens[msg].descricao}</p>
							{msg === "painel" && (
								<div className="flex flex-wrap items-center gap-3">
									<div className="min-w-[220px] flex-1">
										<CanalUnico canais={canais} valor={config.painel.canal} onChange={(canal) => set({ painel: { ...config.painel, canal } })} placeholder="Canal do painel" disabled={!podeEditar} />
									</div>
									<BotaoPublicar publicado={dados.painel_publicado} alterado={alterado} temCanal={!!original.painel.canal} ocupado={ocupado === "painel"} disabled={!podeEditar} onClick={() => acao("painel", () => api.post("/api/tellonym/painel", {}).then(() => recarregar(true)), "Painel no ar!")} />
								</div>
							)}
							<EditorMensagem
								key={msg}
								def={dados.mensagens[msg]}
								value={mensagemAtual ?? null}
								onChange={mudarMensagem}
								onRestaurar={() => mudarMensagem(null)}
								disabled={!podeEditar}
								cor={config.visual.cor || CORES[config.visual.tema].destaque}
								imagemUrl={msg === "tell" && config.visual.ativo ? previa.imagem : null}
								botName={dados.previa.bot_nome}
								botAvatar={dados.previa.bot_avatar}
							/>
						</GlassPanel>
					)}

					<Dialog open={!!negando} onOpenChange={(v) => !v && setNegando(null)}>
						<DialogContent className="sm:max-w-md">
							<DialogHeader>
								<DialogTitle>Negar tell #{negando?.numero}</DialogTitle>
								<DialogDescription>Ele não será publicado.{original.aprovacao.avisar_autor && " O autor recebe o motivo na DM."}</DialogDescription>
							</DialogHeader>
							<Campo label="Motivo (opcional)">
								<Textarea value={motivo} maxLength={300} rows={3} onChange={(e) => setMotivo(e.target.value)} />
							</Campo>
							<DialogFooter>
								<Button variant="outline" onClick={() => setNegando(null)}>
									Cancelar
								</Button>
								<Button variant="destructive" disabled={!!ocupado} onClick={() => negando && avaliar(negando, "negar", motivo.trim())}>
									Negar
								</Button>
							</DialogFooter>
						</DialogContent>
					</Dialog>
				</>
			)}
		</PaginaConfig>
	);
}
