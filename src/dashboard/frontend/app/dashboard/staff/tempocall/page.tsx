"use client";

import { useCallback, useEffect, useState } from "react";
import {
	BarChart3,
	Clock,
	Download,
	Headphones,
	Layers,
	Loader2,
	MessageSquareText,
	MoreHorizontal,
	Palette,
	Plus,
	RotateCcw,
	Search,
	Send,
	Settings2,
	SlidersHorizontal,
	Target,
	TimerReset,
	Trash2,
	TrendingUp,
	Trophy,
	Users,
} from "lucide-react";
import { Abas, Campo, Carregando, EmptyState, FotoUsuario, GlassPanel, Opcoes, Section, Segmentos, SettingRow, StatTile, StatusPill } from "@/components/dash-ui";
import { CanalUnico, CargoUnico, ListaCargos, PaginaConfig } from "@/components/PaginaConfig";
import { CampoNumero } from "@/components/CampoNumero";
import { ChannelChip, ChannelPicker, RoleChip, type CanalOpcao, type CargoOpcao } from "@/components/seletores";
import { confirmar } from "@/components/Confirmar";
import { Deslizante, EditorCard, Elemento, Escolha, usePreviaCard, type VisualComum } from "@/components/EditorCard";
import { SeletorCor } from "@/components/SeletorCor";
import { ControlesPagina, type Paginacao } from "@/components/Paginacao";
import { BarrasPorDia } from "@/components/graficos/BarrasPorDia";
import { SelectSimples } from "@/components/SelectSimples";
import type { UsuarioOpcao } from "@/components/UserPicker";
import { EditorMensagem } from "@/components/v2/EditorMensagem";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/hooks/use-auth";
import { useConfig } from "@/hooks/use-config";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import type { MensagemDef, V2 } from "@/lib/types-v2";
import { cn } from "@/lib/utils";

type Meta = { nome: string; horas: number; cargo: string };
type Metas = {
	ativo: boolean;
	periodo: "semanal" | "mensal" | "total";
	inicio_semana: number;
	modo: "horas" | "degraus";
	ao_virar: "manter" | "rebaixar" | "zerar";
	acumular: boolean;
	canal: string;
	avisar_dm: boolean;
	lista: Meta[];
};
type Visual = VisualComum & {
	formato: "completo" | "compacto" | "comparativo";
	comparar: "semana" | "dia" | "mes";
	cor_borda: string;
	cor_icone: string;
	borda_espessura: number;
	borda_brilho: number;
	texto_brilho: number;
	avatar_tamanho: number;
	mostrar_segundos: boolean;
	assinatura: string;
	assinatura_fonte: "serifada" | "manuscrita" | "card";
	assinatura_lado: "direita" | "esquerda";
	assinatura_tamanho: number;
	cor_assinatura: string;
	textos: Record<string, string>;
	mostrar_usuario: boolean;
	mostrar_icones: boolean;
	mostrar_linha_tempo: boolean;
	mostrar_linha_mutado: boolean;
	mostrar_linha_surdo: boolean;
	mostrar_datas: boolean;
	mostrar_barras: boolean;
	mostrar_variacao: boolean;
	fundo_tipo: "cor" | "imagem" | "avatar";
	moldura: "linha" | "neon" | "nenhuma";
	rotulo: string;
	cor_cartao: string;
	cartao_opacidade: number;
	cartao_raio: number;
	dias_grafico: 7 | 14 | 30;
	mostrar_posicao: boolean;
	mostrar_vizinho: boolean;
	mostrar_call: boolean;
	mostrar_periodos: boolean;
	mostrar_grafico: boolean;
	mostrar_detalhes: boolean;
	mostrar_metas: boolean;
};
type ChaveMsg = "ranking" | "perfil" | "meta";
type Config = {
	ativo: boolean;
	cargos: string[];
	categorias: string[];
	canais_ignorados: string[];
	ignorar_afk: boolean;
	contar_mutado: boolean;
	contar_ensurdecido: boolean;
	minimo_pessoas: number;
	reset: { tipo: "" | "semanal" | "intervalo"; dia_semana: number; intervalo_dias: number };
	metas: Metas;
	ranking: { canal: string; intervalo: number };
	mensagens: Record<ChaveMsg, V2[] | null>;
	visual: Visual;
};
type Resposta = {
	sucesso: boolean;
	erro?: string;
	config: Config;
	ranking_publicado: boolean;
	estatisticas: { pessoas: number; em_call: number; total: number; mutado: number };
	por_dia: { dia: string; horas: number; pessoas: number }[];
	mensagens: Record<ChaveMsg, MensagemDef>;
	cargos: CargoOpcao[];
	canais: CanalOpcao[];
	previa: { cor: string; bot_nome: string; bot_avatar: string | null };
};
type Linha = {
	usuario: UsuarioOpcao;
	posicao: number;
	tempo: number;
	total: number;
	periodo: number;
	mutado: number;
	surdo: number;
	em_call: { canal: string; desde: number } | null;
	ultima: { canal: string; saiu: string; tempo: number } | null;
	cargo_meta: string | null;
	proxima: { nome: string; cargo: string; pct: number; falta: number } | null;
};
type Aba = "ranking" | "geral" | "metas" | "card" | "mensagens";

type Formato = Visual["formato"];
const FORMATOS: [Formato, string, string][] = [
	["completo", "Completa", "Tudo: períodos, gráfico, detalhes e meta"],
	["compacto", "Compacta", "Só total, períodos e meta"],
	["comparativo", "Comparativa", "Período atual ao lado do anterior"],
];
const CORES = {
	escuro: { destaque: "#FFFFFF", quadro: "#0E0E0E" },
	claro: { destaque: "#0A0A0A", quadro: "#F2F2F2" },
};
const NORMAIS: Formato[] = ["completo", "compacto"];
const ELEMENTOS: [keyof Visual, string, Formato[]?][] = [
	["mostrar_icones", "Ícones"],
	["mostrar_posicao", "Posição no ranking"],
	["mostrar_usuario", "@ da pessoa"],
	["mostrar_segundos", "Segundos nos tempos"],
	["mostrar_metas", "Próxima meta"],
	["mostrar_call", "Call atual ou última"],
	["mostrar_vizinho", "Quanto falta para subir", NORMAIS],
	["mostrar_periodos", "Hoje, semana e mês", NORMAIS],
	["mostrar_grafico", "Gráfico por dia", ["completo"]],
	["mostrar_detalhes", "Detalhes", ["completo"]],
	["mostrar_linha_tempo", "Tempo em call", ["comparativo"]],
	["mostrar_linha_mutado", "Tempo mutado", ["comparativo"]],
	["mostrar_linha_surdo", "Tempo de fone desligado", ["comparativo"]],
	["mostrar_datas", "Datas do período", ["comparativo"]],
	["mostrar_barras", "Barras", ["comparativo"]],
	["mostrar_variacao", "Variação em %", ["comparativo"]],
];
const TEXTOS: [string, string, string, Formato[]?][] = [
	["total", "Tempo total", "Tempo total"],
	["hoje", "Quadro de hoje", "Hoje", NORMAIS],
	["semana", "Quadro da semana", "Esta semana", NORMAIS],
	["mes", "Quadro do mês", "Este mês", NORMAIS],
	["grafico", "Título do gráfico", "Últimos 14 dias", ["completo"]],
	["detalhes", "Título dos detalhes", "Detalhes", ["completo"]],
	["coluna_atual", "Período atual", "Esta semana", ["comparativo"]],
	["coluna_anterior", "Período anterior", "Semana passada", ["comparativo"]],
	["linha_tempo", "Faixa do tempo", "Tempo em call", ["comparativo"]],
	["linha_mutado", "Faixa do mutado", "Tempo mutado", ["comparativo"]],
	["linha_surdo", "Faixa do fone", "Fone desligado", ["comparativo"]],
	["meta", "Próxima meta", "Próxima meta"],
];
const QUADROS: { nome: string; visual: Partial<Visual> }[] = [
	{ nome: "Sólido", visual: { cartao_opacidade: 0.85, borda_espessura: 1.5, borda_brilho: 0, texto_brilho: 0 } },
	{ nome: "Com brilho", visual: { cartao_opacidade: 0.25, borda_espessura: 2, borda_brilho: 0.5, texto_brilho: 0.4 } },
	{ nome: "Contorno", visual: { cartao_opacidade: 0, borda_espessura: 2, borda_brilho: 0, texto_brilho: 0 } },
	{ nome: "Sem borda", visual: { cartao_opacidade: 0.6, borda_espessura: 0, borda_brilho: 0, texto_brilho: 0 } },
];
const porcento = (v: number) => `${Math.round(v * 100)}%`;

const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"].map((label, i) => ({ valor: String(i), label }));
const NOME_PERIODO = { semanal: "na semana", mensal: "no mês", total: "no total" } as const;

const tempo = (ms: number) => {
	const min = Math.floor((ms || 0) / 60_000);
	const h = Math.floor(min / 60);
	return h ? `${h.toLocaleString("pt-BR")}h ${min % 60}m` : `${min}m`;
};

export default function TempoCallPage() {
	const { can } = useAuth();
	const podeEditar = can("tempocall");
	const estado = useConfig<Config, Resposta>("/api/tempocall/config", "O tempo em call já usa a nova configuração.");
	const { dados, config, original, set, alterado, acao, ocupado, recarregar } = estado;
	const [aba, setAba] = useState<Aba>("ranking");
	const [msg, setMsg] = useState<ChaveMsg>("ranking");
	const previa = usePreviaCard("/api/tempocall/card", (aba === "card" || (aba === "mensagens" && msg === "perfil")) && config?.visual.ativo ? { visual: config.visual } : null);
	const setVisual = (p: Partial<Visual>) => config && set({ visual: { ...config.visual, ...p } });

	return (
		<PaginaConfig
			estado={estado}
			podeEditar={podeEditar}
			cabecalho={{
				eyebrow: "Equipe",
				title: "Tempo em Call",
				description: "Conta o tempo de cada pessoa nas calls, mostra o ranking e dá cargos para quem bate as metas.",
				icon: Headphones,
				actions: original ? <StatusPill active={original.ativo} activeLabel="Contando" inactiveLabel="Desligado" /> : undefined,
			}}
		>
			{dados && config && original && (
				<>
					<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
						<StatTile icon={Headphones} label="Em call agora" value={dados.estatisticas.em_call} />
						<StatTile icon={Clock} label="Tempo total" value={tempo(dados.estatisticas.total)} />
						<StatTile icon={Users} label="Pessoas com tempo" value={dados.estatisticas.pessoas} tone="muted" />
						<StatTile icon={Target} label="Metas ativas" value={original.metas.ativo ? original.metas.lista.length : "-"} />
					</div>

					<Abas
						valor={aba}
						onChange={setAba}
						abas={[
							{ id: "ranking", label: "Ranking", icone: Trophy },
							{ id: "metas", label: "Metas e cargos", icone: Target, ativo: config.metas.ativo },
							{ id: "geral", label: "Configuração", icone: Settings2, ativo: config.ativo },
							{ id: "card", label: "Card", icone: Palette, ativo: config.visual.ativo },
							{ id: "mensagens", label: "Mensagens", icone: MessageSquareText },
						]}
					/>

					{aba === "ranking" && <Ranking dados={dados} metas={original.metas} podeEditar={podeEditar} aoMudar={() => recarregar(true)} />}

					{aba === "metas" && <AbaMetas metas={config.metas} dados={dados} disabled={!podeEditar} onChange={(m) => set({ metas: { ...config.metas, ...m } })} irParaMensagem={() => (setMsg("meta"), setAba("mensagens"))} />}

					{aba === "geral" && (
						<div className="grid items-start gap-6 lg:grid-cols-2">
							<Section label="O que conta">
								<GlassPanel icon={SlidersHorizontal} title="Contagem" bodyClassName="space-y-3">
									<SettingRow label="Contar tempo em call" description="Liga o sistema inteiro.">
										<Switch disabled={!podeEditar} checked={config.ativo} onCheckedChange={(v) => set({ ativo: v })} />
									</SettingRow>
									<Campo caixa label="Quem conta">
										<ListaCargos cargos={dados.cargos} valor={config.cargos} onChange={(cargos) => set({ cargos })} vazio="Nenhum cargo escolhido: todo mundo conta." disabled={!podeEditar} />
									</Campo>
									<Campo caixa label="Categorias que contam">
										<ListaCanais canais={dados.canais.filter((c) => c.tipo === 4)} valor={config.categorias} onChange={(categorias) => set({ categorias })} placeholder="Adicionar categoria" vazio="Nenhuma categoria escolhida: todas as calls contam." disabled={!podeEditar} />
									</Campo>
									<Campo caixa label="Calls ignoradas">
										<ListaCanais canais={dados.canais.filter((c) => c.tipo === 2 || c.tipo === 13)} valor={config.canais_ignorados} onChange={(canais_ignorados) => set({ canais_ignorados })} placeholder="Ignorar uma call" vazio="Nenhuma call ignorada." disabled={!podeEditar} />
									</Campo>
								</GlassPanel>
							</Section>
							<Section label="Regras">
								<GlassPanel icon={Layers} title="Regras contra tempo parado" bodyClassName="space-y-3">
									<SettingRow label="Contar quem está mutado">
										<Switch disabled={!podeEditar} checked={config.contar_mutado} onCheckedChange={(v) => set({ contar_mutado: v })} />
									</SettingRow>
									<SettingRow label="Contar quem está com o fone desligado">
										<Switch disabled={!podeEditar} checked={config.contar_ensurdecido} onCheckedChange={(v) => set({ contar_ensurdecido: v })} />
									</SettingRow>
									<SettingRow label="Ignorar o canal AFK do servidor">
										<Switch disabled={!podeEditar} checked={config.ignorar_afk} onCheckedChange={(v) => set({ ignorar_afk: v })} />
									</SettingRow>
									<SettingRow label="Mínimo de pessoas na call" description="Com 2, quem fica sozinho não ganha tempo.">
										<CampoNumero valor={config.minimo_pessoas} min={1} max={25} disabled={!podeEditar} className="w-20" onChange={(v) => set({ minimo_pessoas: v })} />
									</SettingRow>
								</GlassPanel>
								<GlassPanel icon={TimerReset} title="Reset do ranking" description="Zera o tempo total sozinho. As metas da semana ou do mês não dependem disto." bodyClassName="space-y-3" className="mt-6">
									<Segmentos
										disabled={!podeEditar}
										valor={config.reset.tipo || "nunca"}
										onChange={(v) => set({ reset: { ...config.reset, tipo: v === "nunca" ? "" : (v as "semanal" | "intervalo") } })}
										opcoes={[
											{ id: "nunca", label: "Nunca" },
											{ id: "semanal", label: "Toda semana" },
											{ id: "intervalo", label: "A cada X dias" },
										]}
									/>
									{config.reset.tipo === "semanal" && (
										<SettingRow label="Dia da semana" description="O ranking zera quando esse dia começa.">
											<SelectSimples className="w-36" disabled={!podeEditar} valor={String(config.reset.dia_semana)} opcoes={DIAS} rotulo="Dia do reset" onChange={(v) => set({ reset: { ...config.reset, dia_semana: Number(v) } })} />
										</SettingRow>
									)}
									{config.reset.tipo === "intervalo" && (
										<SettingRow label="Intervalo">
											<CampoNumero valor={config.reset.intervalo_dias} min={1} max={365} sufixo="dias" disabled={!podeEditar} className="w-28" onChange={(v) => set({ reset: { ...config.reset, intervalo_dias: v } })} />
										</SettingRow>
									)}
								</GlassPanel>
								<GlassPanel icon={Trophy} title="Painel de ranking no Discord" description="Uma mensagem fixa que o bot mantém atualizada." bodyClassName="space-y-3" className="mt-6">
									<Campo label="Canal">
										<CanalUnico canais={dados.canais.filter((c) => c.tipo === 0 || c.tipo === 5)} valor={config.ranking.canal} onChange={(canal) => set({ ranking: { ...config.ranking, canal } })} placeholder="Sem painel" disabled={!podeEditar} />
									</Campo>
									<SettingRow label="Atualizar a cada">
										<CampoNumero valor={config.ranking.intervalo} min={1} max={1440} sufixo="min" disabled={!podeEditar} className="w-28" onChange={(v) => set({ ranking: { ...config.ranking, intervalo: v } })} />
									</SettingRow>
									<div className="flex flex-wrap items-center gap-3">
										<Button
											disabled={!podeEditar || alterado || !original.ranking.canal || ocupado === "painel"}
											onClick={() => acao("painel", () => api.post("/api/tempocall/painel", {}).then(() => recarregar(true)), dados.ranking_publicado ? "Painel atualizado!" : "Painel publicado!")}
										>
											{ocupado === "painel" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
											{dados.ranking_publicado ? "Atualizar agora" : "Publicar painel"}
										</Button>
										{(alterado || !original.ranking.canal) && <span className="text-xs text-muted-foreground">{alterado ? "Salve antes de publicar." : "Escolha o canal e salve."}</span>}
									</div>
								</GlassPanel>
							</Section>
						</div>
					)}

					{aba === "card" && (
						<GlassPanel title="Card do /tempocall" description="A imagem que a pessoa recebe ao consultar o próprio tempo. A prévia usa dados de exemplo." icon={Palette}>
							{config.visual.ativo && (
								<div role="radiogroup" aria-label="Variante do card" className="mb-5 grid gap-2 sm:grid-cols-3">
									{FORMATOS.map(([id, nome, desc]) => {
										const ativo = config.visual.formato === id;
										return (
											<button key={id} type="button" role="radio" aria-checked={ativo} disabled={!podeEditar} onClick={() => setVisual({ formato: id })} className={cn("flex items-center gap-3 border p-3 text-left transition-colors disabled:opacity-50", ativo ? "border-primary bg-secondary" : "border-border bg-background hover:border-forte")}>
												<MiniCard formato={id} ativo={ativo} />
												<span>
													<span className="block text-sm font-semibold">{nome}</span>
													<span className="block text-xs text-muted-foreground">{desc}</span>
												</span>
											</button>
										);
									})}
								</div>
							)}
							<EditorCard
								visual={config.visual}
								onChange={setVisual}
								previa={previa}
								disabled={!podeEditar}
								comFotoDoMembro
								semImagem="A resposta vai em texto, com os mesmos dados"
								avisoMensagem={config.mensagens.perfil && !JSON.stringify(config.mensagens.perfil).includes("{imagem}") ? "Sua resposta do /tempocall não tem {imagem}, então o card não aparece. Adicione uma galeria com {imagem} na aba Mensagens." : null}
								layout={
									<>
										{config.visual.formato === "comparativo" && (
											<Escolha label="Comparar" valor={config.visual.comparar} disabled={!podeEditar} onChange={(comparar) => setVisual({ comparar })} opcoes={[["semana", "Semana e semana passada"], ["dia", "Hoje e ontem"], ["mes", "Mês e mês passado"]]} />
										)}
										{config.visual.formato === "completo" && config.visual.mostrar_grafico && (
											<Escolha label="Dias no gráfico" valor={String(config.visual.dias_grafico)} disabled={!podeEditar} onChange={(d) => setVisual({ dias_grafico: Number(d) as Visual["dias_grafico"] })} opcoes={[["7", "7 dias"], ["14", "14 dias"], ["30", "30 dias"]]} />
										)}
										<Escolha label="Moldura" valor={config.visual.moldura} disabled={!podeEditar} onChange={(moldura) => setVisual({ moldura })} opcoes={[["nenhuma", "Nenhuma"], ["linha", "Linha"], ["neon", "Neon"]]} />
										<Campo label="Estilo dos quadros">
											<div className="flex flex-wrap gap-1.5">
												{QUADROS.map((q) => {
													const ativo = Object.entries(q.visual).every(([k, x]) => config.visual[k as keyof Visual] === x);
													return (
														<button key={q.nome} type="button" disabled={!podeEditar} aria-pressed={ativo} onClick={() => setVisual(q.visual)} className={cn("border px-3 py-2 text-sm font-medium transition-colors disabled:opacity-50", ativo ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-muted-foreground hover:border-forte hover:text-foreground")}>
															{q.nome}
														</button>
													);
												})}
											</div>
										</Campo>
										<div className="grid gap-4 sm:grid-cols-2">
											{(
												[
													["Cor dos quadros", "cor_cartao", CORES[config.visual.tema].quadro],
													["Cor da borda", "cor_borda", config.visual.cor || CORES[config.visual.tema].destaque],
													["Cor dos ícones", "cor_icone", config.visual.cor || CORES[config.visual.tema].destaque],
												] as const
											).map(([nome, campo, padrao]) => (
												<Campo key={campo} label={nome}>
													<SeletorCor rotulo={nome} value={config.visual[campo]} padrao={padrao} disabled={!podeEditar} onChange={(v) => setVisual({ [campo]: v })} />
												</Campo>
											))}
											<Deslizante label="Opacidade dos quadros" valor={config.visual.cartao_opacidade} min={0} max={1} passo={0.05} disabled={!podeEditar} onChange={(cartao_opacidade) => setVisual({ cartao_opacidade })} />
											<Deslizante label="Cantos dos quadros" valor={config.visual.cartao_raio} min={0} max={40} passo={2} disabled={!podeEditar} mostrar={(v) => `${v}px`} onChange={(cartao_raio) => setVisual({ cartao_raio })} />
											<Deslizante label="Espessura da borda" valor={config.visual.borda_espessura} min={0} max={6} passo={0.5} disabled={!podeEditar} mostrar={(v) => `${v}px`} onChange={(borda_espessura) => setVisual({ borda_espessura })} />
											<Deslizante label="Brilho da borda" valor={config.visual.borda_brilho} min={0} max={1} passo={0.05} disabled={!podeEditar} mostrar={porcento} onChange={(borda_brilho) => setVisual({ borda_brilho })} />
											<Deslizante label="Brilho dos textos" valor={config.visual.texto_brilho} min={0} max={1} passo={0.05} disabled={!podeEditar} mostrar={porcento} onChange={(texto_brilho) => setVisual({ texto_brilho })} />
											<Deslizante label="Tamanho do avatar" valor={config.visual.avatar_tamanho} min={0.7} max={1.25} passo={0.05} disabled={!podeEditar} mostrar={porcento} onChange={(avatar_tamanho) => setVisual({ avatar_tamanho })} />
										</div>
									</>
								}
								textos={
									<>
										<div className="grid gap-4 sm:grid-cols-2">
											<Campo label="Título no topo">
												<Input value={config.visual.rotulo} maxLength={30} disabled={!podeEditar} placeholder="Sem título" onChange={(e) => setVisual({ rotulo: e.target.value })} />
											</Campo>
											{TEXTOS.filter(([, , , em]) => !em || em.includes(config.visual.formato)).map(([chave, nome, padrao]) => (
												<Campo key={chave} label={nome}>
													<Input value={config.visual.textos[chave] ?? ""} maxLength={48} disabled={!podeEditar} placeholder={padrao} onChange={(e) => setVisual({ textos: { ...config.visual.textos, [chave]: e.target.value } })} />
												</Campo>
											))}
										</div>
										<div className="space-y-4 border border-border bg-background p-4">
											<Campo label="Assinatura" ajuda="Um texto em destaque no rodapé. Use {servidor} para o nome do servidor. Vazio = não aparece.">
												<Input value={config.visual.assinatura} maxLength={24} disabled={!podeEditar} placeholder="{servidor}" onChange={(e) => setVisual({ assinatura: e.target.value })} />
											</Campo>
											{config.visual.assinatura.trim() && (
												<>
													<Escolha label="Letra da assinatura" valor={config.visual.assinatura_fonte} disabled={!podeEditar} onChange={(assinatura_fonte) => setVisual({ assinatura_fonte })} opcoes={[["serifada", "Itálica"], ["manuscrita", "Manuscrita"], ["card", "Igual ao card"]]} />
													<Escolha label="Lado" valor={config.visual.assinatura_lado} disabled={!podeEditar} onChange={(assinatura_lado) => setVisual({ assinatura_lado })} opcoes={[["esquerda", "Esquerda"], ["direita", "Direita"]]} />
													<div className="grid gap-4 sm:grid-cols-2">
														<Campo label="Cor da assinatura">
															<SeletorCor rotulo="Cor da assinatura" value={config.visual.cor_assinatura} padrao={config.visual.cor || CORES[config.visual.tema].destaque} disabled={!podeEditar} onChange={(cor_assinatura) => setVisual({ cor_assinatura })} />
														</Campo>
														<Deslizante label="Tamanho" valor={config.visual.assinatura_tamanho} min={28} max={110} passo={2} disabled={!podeEditar} mostrar={(v) => `${v}px`} onChange={(assinatura_tamanho) => setVisual({ assinatura_tamanho })} />
													</div>
												</>
											)}
										</div>
									</>
								}
								elementos={ELEMENTOS.filter(([, , em]) => !em || em.includes(config.visual.formato)).map(([campo, nome]) => (
									<Elemento key={campo} label={nome} valor={config.visual[campo] as boolean} disabled={!podeEditar} onChange={(v) => setVisual({ [campo]: v })} />
								))}
							/>
						</GlassPanel>
					)}

					{aba === "mensagens" && (
						<GlassPanel bodyClassName="space-y-4 p-4">
							<Segmentos
								valor={msg}
								onChange={setMsg}
								opcoes={[
									{ id: "ranking", label: "Painel de ranking" },
									{ id: "perfil", label: "Resposta do /tempocall" },
									{ id: "meta", label: "Meta batida" },
								]}
							/>
							<p className="text-sm text-muted-foreground">{dados.mensagens[msg].descricao}</p>
							<EditorMensagem
								key={msg}
								def={dados.mensagens[msg]}
								value={config.mensagens[msg]}
								onChange={(v) => set({ mensagens: { ...config.mensagens, [msg]: v } })}
								onRestaurar={() => set({ mensagens: { ...config.mensagens, [msg]: null } })}
								disabled={!podeEditar}
								cor={dados.previa.cor}
								imagemUrl={msg === "perfil" && config.visual.ativo ? previa.imagem : null}
								botName={dados.previa.bot_nome}
								botAvatar={dados.previa.bot_avatar}
							/>
						</GlassPanel>
					)}
				</>
			)}
		</PaginaConfig>
	);
}

function MiniCard({ formato, ativo }: { formato: Formato; ativo: boolean }) {
	const bloco = ativo ? "bg-muted-foreground" : "bg-forte";
	const linhas = { completo: ["grid-cols-3", "grid-cols-2", "grid-cols-1"], compacto: ["grid-cols-3", "grid-cols-1"], comparativo: ["grid-cols-2", "grid-cols-2", "grid-cols-2"] }[formato];
	return (
		<span aria-hidden className="flex h-12 w-16 shrink-0 flex-col justify-center gap-1 border border-border bg-background p-1.5">
			<span className={cn("h-1.5 w-1.5", ativo ? "bg-primary" : "bg-muted-foreground")} />
			{linhas.map((c, i) => (
				<span key={i} className={cn("grid h-1.5 gap-0.5", c)}>
					{Array.from({ length: Number(c.at(-1)) }, (_, n) => (
						<span key={n} className={bloco} />
					))}
				</span>
			))}
		</span>
	);
}

function ListaCanais({ canais, valor, onChange, placeholder, vazio, disabled }: { canais: CanalOpcao[]; valor: string[]; onChange: (ids: string[]) => void; placeholder: string; vazio: string; disabled?: boolean }) {
	return (
		<div className="space-y-2">
			<ChannelPicker canais={canais} selecionados={valor} onChange={onChange} placeholder={placeholder} disabled={disabled} />
			{valor.length ? (
				<div className="flex flex-wrap gap-1.5">
					{valor.map((id) => (
						<ChannelChip key={id} canal={canais.find((c) => c.id === id) || { id, nome: "Canal apagado" }} onRemove={disabled ? undefined : () => onChange(valor.filter((x) => x !== id))} />
					))}
				</div>
			) : (
				<p className="text-xs text-muted-foreground">{vazio}</p>
			)}
		</div>
	);
}

function AbaMetas({ metas, dados, disabled, onChange, irParaMensagem }: { metas: Metas; dados: Resposta; disabled: boolean; onChange: (m: Partial<Metas>) => void; irParaMensagem: () => void }) {
	const setMeta = (i: number, p: Partial<Meta>) => onChange({ lista: metas.lista.map((m, j) => (j === i ? { ...m, ...p } : m)) });
	const ordenadas = [...metas.lista].filter((m) => m.cargo).sort((a, b) => a.horas - b.horas);
	const nomeCargo = (id: string) => dados.cargos.find((c) => c.id === id)?.nome || "cargo";
	const onde = NOME_PERIODO[metas.periodo];
	return (
		<div className="grid items-start gap-6 lg:grid-cols-2">
			<Section label="Metas">
				<GlassPanel icon={Target} title="Cargos por tempo em call" action={<Switch aria-label="Ativar metas" disabled={disabled} checked={metas.ativo} onCheckedChange={(v) => onChange({ ativo: v })} />} bodyClassName="space-y-3">
					{metas.lista.length === 0 && (
						<EmptyState
							icon={Target}
							title="Nenhuma meta ainda"
							description="Exemplo: 30 horas na semana ganha o cargo “Viciado em call”."
						/>
					)}
					{metas.lista.length > 0 && (
						<div className="divide-y divide-border border border-border bg-background">
							{metas.lista.map((m, i) => (
								<div key={i} className="space-y-3 p-4">
									<div className="flex items-end gap-2">
										<Campo label="Horas" className="w-28 shrink-0">
											<CampoNumero valor={m.horas} min={1} max={100000} sufixo="h" disabled={disabled} onChange={(v) => setMeta(i, { horas: v })} />
										</Campo>
										<Campo label="Nome (opcional)" className="min-w-0 flex-1">
											<Input value={m.nome} maxLength={60} disabled={disabled} placeholder={`${m.horas} horas`} onChange={(e) => setMeta(i, { nome: e.target.value })} />
										</Campo>
										{!disabled && (
											<Button size="icon" variant="ghost" aria-label="Remover meta" onClick={() => onChange({ lista: metas.lista.filter((_, j) => j !== i) })}>
												<Trash2 className="h-4 w-4" />
											</Button>
										)}
									</div>
									<CargoUnico cargos={dados.cargos} valor={m.cargo} onChange={(cargo) => setMeta(i, { cargo })} placeholder="Cargo que a pessoa ganha" disabled={disabled} />
								</div>
							))}
						</div>
					)}
					{!disabled && metas.lista.length < 25 && (
						<Button variant="outline" className="w-full" onClick={() => onChange({ lista: [...metas.lista, { nome: "", horas: (Math.max(0, ...metas.lista.map((m) => m.horas)) || 0) + 10, cargo: "" }] })}>
							<Plus className="mr-2 h-4 w-4" /> Adicionar meta
						</Button>
					)}
				</GlassPanel>

				{ordenadas.length > 0 && (
					<GlassPanel icon={TrendingUp} title="Como vai funcionar" className="mt-6" bodyClassName="space-y-3 text-sm text-muted-foreground">
						<ol className="space-y-2">
							{ordenadas.map((m, i) => (
								<li key={m.cargo} className="flex items-center gap-3">
									<span className="flex h-6 w-6 shrink-0 items-center justify-center border border-forte font-mono text-xs font-semibold text-foreground">{i + 1}</span>
									<span>
										<b className="font-mono text-foreground">{m.horas}h</b> {onde}
										{metas.modo === "degraus" && i > 0 ? `, já tendo ${nomeCargo(ordenadas[i - 1].cargo)},` : ""} ganha <b className="text-foreground">{nomeCargo(m.cargo)}</b>
									</span>
								</li>
							))}
						</ol>
						<p>
							{metas.acumular ? "Ao subir, a pessoa mantém os cargos anteriores." : "Ao subir, o cargo novo substitui o anterior."}{" "}
							{metas.periodo !== "total" &&
								(metas.ao_virar === "manter"
									? "Quando o período acaba, ninguém perde o cargo."
									: metas.ao_virar === "zerar"
										? "Quando o período acaba, todos perdem os cargos de meta e recomeçam."
										: metas.modo === "degraus"
											? "Quem não bater a meta do próprio cargo no período desce um cargo."
											: "Quando o período acaba, cada um fica com o cargo do tempo que fez nele.")}
						</p>
					</GlassPanel>
				)}
			</Section>

			<Section label="Regras das metas">
				<GlassPanel icon={Clock} title="Período" description="De quanto em quanto tempo a contagem das metas recomeça." bodyClassName="space-y-3">
					<Segmentos
						disabled={disabled}
						valor={metas.periodo}
						onChange={(periodo) => onChange({ periodo })}
						opcoes={[
							{ id: "semanal", label: "Por semana" },
							{ id: "mensal", label: "Por mês" },
							{ id: "total", label: "Tempo total" },
						]}
					/>
					{metas.periodo === "semanal" && (
						<SettingRow label="A semana começa">
							<SelectSimples className="w-36" disabled={disabled} valor={String(metas.inicio_semana)} opcoes={DIAS} rotulo="Início da semana" onChange={(v) => onChange({ inicio_semana: Number(v) })} />
						</SettingRow>
					)}
				</GlassPanel>
				<GlassPanel icon={TrendingUp} title="Como subir de cargo" className="mt-6" bodyClassName="space-y-3">
					<Opcoes
						disabled={disabled}
						valor={metas.modo}
						onChange={(modo) => onChange({ modo })}
						opcoes={[
							{ id: "horas", titulo: "Direto pelas horas", descricao: "Fez 30h, ganha o cargo de 30h, mesmo sem ter os anteriores." },
							{ id: "degraus", titulo: "Um cargo por vez", descricao: "Sobe no máximo um cargo por período, na ordem das metas." },
						]}
					/>
					{metas.periodo !== "total" && (
						<Campo label="Quando o período acaba">
							<Opcoes
								disabled={disabled}
								className="sm:grid-cols-3"
								valor={metas.ao_virar}
								onChange={(ao_virar) => onChange({ ao_virar })}
								opcoes={[
									{ id: "manter", titulo: "Manter", descricao: "O cargo é da pessoa." },
									{ id: "rebaixar", titulo: "Rebaixar", descricao: "Quem não bateu a meta desce." },
									{ id: "zerar", titulo: "Recomeçar", descricao: "Todos perdem os cargos." },
								]}
							/>
						</Campo>
					)}
					<SettingRow label="Manter os cargos anteriores" description="Desligado, o cargo novo substitui o antigo.">
						<Switch disabled={disabled} checked={metas.acumular} onCheckedChange={(v) => onChange({ acumular: v })} />
					</SettingRow>
				</GlassPanel>
				<GlassPanel icon={Send} title="Aviso de meta batida" className="mt-6" bodyClassName="space-y-3">
					<Campo label="Canal do anúncio">
						<CanalUnico canais={dados.canais.filter((c) => c.tipo === 0 || c.tipo === 5)} valor={metas.canal} onChange={(canal) => onChange({ canal })} placeholder="Não anunciar" disabled={disabled} />
					</Campo>
					<SettingRow label="Avisar também na DM">
						<Switch disabled={disabled} checked={metas.avisar_dm} onCheckedChange={(v) => onChange({ avisar_dm: v })} />
					</SettingRow>
					<Button variant="outline" size="sm" onClick={irParaMensagem}>
						<MessageSquareText className="mr-2 h-4 w-4" /> Editar a mensagem
					</Button>
				</GlassPanel>
			</Section>
		</div>
	);
}

function Ranking({ dados, metas, podeEditar, aoMudar }: { dados: Resposta; metas: Metas; podeEditar: boolean; aoMudar: () => void }) {
	const [tipo, setTipo] = useState<"total" | "periodo">("total");
	const [busca, setBusca] = useState("");
	const [cargo, setCargo] = useState("");
	const [pagina, setPagina] = useState(1);
	const [linhas, setLinhas] = useState<Linha[] | null>(null);
	const [paginacao, setPaginacao] = useState<Paginacao | null>(null);
	const [erro, setErro] = useState("");
	const [versao, setVersao] = useState(0);
	const [ajustar, setAjustar] = useState<Linha | null>(null);
	const { toast } = useToast();
	const rodar = async (fn: () => Promise<unknown>, ok: string) => {
		try {
			await fn();
			toast({ title: ok });
		} catch (e: any) {
			toast({ title: "Não deu certo", description: e?.message, variant: "destructive" });
		}
	};

	const filtros = `tipo=${tipo}&cargo=${cargo}&busca=${encodeURIComponent(busca.trim())}`;
	const carregar = useCallback(async () => {
		const r = await api.get(`/api/tempocall/ranking?${filtros}&pagina=${pagina}`);
		return r as { usuarios: Linha[]; paginacao: Paginacao };
	}, [filtros, pagina]);
	useEffect(() => {
		let vale = true;
		const t = setTimeout(
			() =>
				carregar()
					.then((r) => {
						if (!vale) return;
						setLinhas(r.usuarios);
						setPaginacao(r.paginacao);
						setErro("");
					})
					.catch((e) => vale && setErro(e?.message || "Erro ao carregar")),
			busca ? 300 : 0
		);
		return () => {
			vale = false;
			clearTimeout(t);
		};
	}, [carregar, versao]);

	const depois = () => {
		setVersao((v) => v + 1);
		aoMudar();
	};
	const zerar = async (l?: Linha) => {
		const ok = await confirmar({
			titulo: l ? `Zerar o tempo de ${l.usuario.nome}?` : "Zerar o ranking inteiro?",
			descricao: l ? `As ${tempo(l.total)} registradas e o progresso nas metas deste período voltam a zero.` : `O tempo total de ${dados.estatisticas.pessoas} pessoas volta a zero. Não dá para desfazer.\nO progresso das metas da semana ou do mês continua.`,
			acao: "Zerar",
			perigo: true,
		});
		if (!ok) return;
		await rodar(() => api.delete(l ? `/api/tempocall/user/${l.usuario.id}` : "/api/tempocall/ranking"), l ? "Tempo zerado" : "Ranking zerado");
		depois();
	};
	const exportar = () =>
		rodar(async () => {
			const url = URL.createObjectURL(await api.getBlob(`/api/tempocall/export?${filtros}`));
			const a = document.createElement("a");
			a.href = url;
			a.download = "tempo-em-call.csv";
			a.click();
			URL.revokeObjectURL(url);
		}, "Planilha baixada");

	const horas14 = dados.por_dia.reduce((s, d) => s + d.horas, 0);
	return (
		<>
			<GlassPanel icon={BarChart3} title="Horas em call por dia" description={`${horas14.toLocaleString("pt-BR", { maximumFractionDigits: 0 })} horas somadas nos últimos 14 dias`}>
				{horas14 > 0 ? <BarrasPorDia dados={dados.por_dia} campo="horas" rotulo="Horas" unidade="h" /> : <EmptyState icon={BarChart3} title="Coletando dados" description="O gráfico aparece assim que alguém passar tempo em call." />}
			</GlassPanel>
			<GlassPanel bodyClassName="p-0">
				<div className="flex flex-wrap items-center gap-2 border-b border-border p-4">
					<div className="relative min-w-[180px] flex-1">
						<Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
						<Input value={busca} placeholder="Buscar por nome ou ID" className="pl-8" onChange={(e) => (setBusca(e.target.value), setPagina(1))} />
					</div>
					<SelectSimples className="w-44" valor={cargo} rotulo="Filtrar por cargo" opcoes={[{ valor: "", label: "Todos os cargos" }, ...dados.cargos.map((c) => ({ valor: c.id, label: c.nome }))]} onChange={(v) => (setCargo(v), setPagina(1))} />
					{metas.periodo !== "total" && (
						<Segmentos
							valor={tipo}
							onChange={(v) => (setTipo(v), setPagina(1))}
							opcoes={[
								{ id: "total", label: "Total" },
								{ id: "periodo", label: metas.periodo === "mensal" ? "Este mês" : "Esta semana" },
							]}
						/>
					)}
					<Button variant="outline" size="sm" onClick={exportar}>
						<Download className="mr-2 h-4 w-4" /> Exportar
					</Button>
					{podeEditar && (
						<Button variant="outline" size="sm" className="text-destructive" onClick={() => zerar()}>
							<RotateCcw className="mr-2 h-4 w-4" /> Zerar tudo
						</Button>
					)}
				</div>
				{erro ? (
					<div className="p-5">
						<EmptyState icon={Trophy} title="Não consegui carregar o ranking" description={erro} />
					</div>
				) : !linhas ? (
					<Carregando className="min-h-[200px]" />
				) : !linhas.length ? (
					<div className="p-5">
						<EmptyState icon={Trophy} title={busca || cargo ? "Ninguém encontrado" : "Ninguém marcou tempo ainda"} description={busca || cargo ? undefined : "O ranking começa quando alguém entrar em uma call que conta."} />
					</div>
				) : (
					<div className="divide-y divide-border">
						{linhas.map((l) => (
							<div key={l.usuario.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5">
								<span className={cn("w-8 text-center font-mono text-xs", l.posicao <= 3 ? "font-bold text-foreground" : "text-muted-foreground")}>#{l.posicao}</span>
								<FotoUsuario src={l.usuario.avatar} />
								<div className="min-w-0 flex-1 basis-40">
									<p className="flex items-center gap-2 truncate text-sm font-medium">
										<span className="truncate">{l.usuario.nome}</span>
										{l.cargo_meta && <RoleChip cargo={dados.cargos.find((c) => c.id === l.cargo_meta)} />}
									</p>
									<p className="truncate text-xs text-muted-foreground">
										{l.em_call ? (
											<span className="text-foreground">
												<span aria-hidden className="mr-1.5 inline-block h-1.5 w-1.5 bg-primary align-middle" />
												Em call · {l.em_call.canal} · <span className="font-mono">{tempo(Date.now() - l.em_call.desde)}</span>
											</span>
										) : l.ultima ? (
											`Última call: ${new Date(l.ultima.saiu).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} · ${tempo(l.ultima.tempo)}`
										) : (
											`Mutado por ${tempo(l.mutado)}`
										)}
									</p>
								</div>
								{l.proxima && (
									<div className="w-full sm:w-48" title={`Faltam ${tempo(l.proxima.falta)}`}>
										<div className="mb-1 flex justify-between gap-2 text-[11px] text-muted-foreground">
											<span className="truncate">Próxima: {l.proxima.nome}</span>
											<span className="font-mono tabular-nums">{l.proxima.pct}%</span>
										</div>
										<div className="h-1.5 overflow-hidden bg-muted">
											<div className="h-full bg-primary" style={{ width: `${l.proxima.pct}%` }} />
										</div>
									</div>
								)}
								<span className="numero w-24 text-right text-sm">{tempo(l.tempo)}</span>
								{podeEditar && (
									<DropdownMenu>
										<DropdownMenuTrigger asChild>
											<Button size="icon" variant="ghost" className="h-8 w-8" aria-label={`Ações de ${l.usuario.nome}`}>
												<MoreHorizontal className="h-4 w-4" />
											</Button>
										</DropdownMenuTrigger>
										<DropdownMenuContent align="end">
											<DropdownMenuItem onClick={() => setAjustar(l)}>
												<SlidersHorizontal className="mr-2 h-4 w-4" /> Ajustar tempo
											</DropdownMenuItem>
											<DropdownMenuItem className="text-destructive" onClick={() => zerar(l)}>
												<RotateCcw className="mr-2 h-4 w-4" /> Zerar tempo
											</DropdownMenuItem>
										</DropdownMenuContent>
									</DropdownMenu>
								)}
							</div>
						))}
					</div>
				)}
				<ControlesPagina paginacao={paginacao} pagina={pagina} setPagina={setPagina} />
			</GlassPanel>
			{ajustar && <DialogoAjuste linha={ajustar} fechar={() => setAjustar(null)} aplicar={(min) => rodar(() => api.post(`/api/tempocall/user/${ajustar.usuario.id}/ajustar`, { minutos: min }), "Tempo ajustado").then(depois)} />}
		</>
	);
}

function DialogoAjuste({ linha, fechar, aplicar }: { linha: Linha; fechar: () => void; aplicar: (minutos: number) => Promise<unknown> }) {
	const [sinal, setSinal] = useState<"mais" | "menos">("mais");
	const [horas, setHoras] = useState(1);
	const [minutos, setMinutos] = useState(0);
	const total = (horas * 60 + minutos) * (sinal === "mais" ? 1 : -1);
	return (
		<Dialog open onOpenChange={(v) => !v && fechar()}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>Ajustar tempo de {linha.usuario.nome}</DialogTitle>
					<DialogDescription>Hoje são <span className="font-mono text-foreground">{tempo(linha.total)}</span>. O ajuste também vale para as metas do período.</DialogDescription>
				</DialogHeader>
				<div className="flex flex-wrap items-center gap-3">
					<Segmentos valor={sinal} onChange={setSinal} opcoes={[{ id: "mais", label: "Adicionar" }, { id: "menos", label: "Remover" }]} />
					<CampoNumero valor={horas} min={0} max={1000} sufixo="h" className="w-24" onChange={setHoras} />
					<CampoNumero valor={minutos} min={0} max={59} sufixo="min" className="w-24" onChange={setMinutos} />
				</div>
				<DialogFooter>
					<Button variant="outline" onClick={fechar}>
						Cancelar
					</Button>
					<Button disabled={!total} onClick={() => aplicar(total).then(fechar)}>
						Aplicar
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
