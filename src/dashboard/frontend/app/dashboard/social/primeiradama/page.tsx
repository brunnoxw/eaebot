"use client";

import { useEffect, useState } from "react";
import { Ban, Crown, Heart, Loader2, Megaphone, MessageSquareText, Plus, Send, Settings2, ShieldCheck, Trash2, Users } from "lucide-react";
import { Abas, Campo, EmptyState, FotoUsuario, GlassPanel, Section, Segmentos, SettingRow, StatTile, StatusPill } from "@/components/dash-ui";
import { CanalUnico, CargoUnico, PaginaConfig } from "@/components/PaginaConfig";
import { CampoNumero } from "@/components/CampoNumero";
import { confirmar } from "@/components/Confirmar";
import { RoleChip, RolePicker, type CanalOpcao, type CargoOpcao } from "@/components/seletores";
import { UserChip, UserPicker, type UsuarioOpcao } from "@/components/UserPicker";
import { EditorMensagem } from "@/components/v2/EditorMensagem";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/hooks/use-auth";
import { useConfig } from "@/hooks/use-config";
import { api } from "@/lib/api";
import type { MensagemDef, V2 } from "@/lib/types-v2";

type Config = {
	ativo: boolean;
	cargo: string;
	permissoes: { roleID: string; max: number }[];
	canal_logs: string;
	bloqueados: string[];
	uma_por_pessoa: boolean;
	remover_ao_sair: boolean;
	remover_ao_perder_permissao: boolean;
	anuncio: { ativo: boolean; canal: string; mensagem: V2[] | null };
	mensagem_minhas: V2[] | null;
	mensagem_remover: V2[] | null;
	painel: { canal: string; mensagem: V2[] | null };
};
type Casal = { id: string; executor: UsuarioOpcao; membro: UsuarioOpcao; data: string };
type ChaveMsg = "painel" | "minhas" | "remover" | "anuncio";
type Resposta = {
	sucesso: boolean;
	erro?: string;
	config: Config;
	painel_publicado: boolean;
	casais: Casal[];
	bloqueados: UsuarioOpcao[];
	mensagens: Record<ChaveMsg, MensagemDef>;
	cargos: CargoOpcao[];
	canais: CanalOpcao[];
	previa: { cor: string; bot_nome: string; bot_avatar: string | null };
};
type Aba = "casais" | "config" | "mensagens";

const semDados = (id: string): UsuarioOpcao => ({ id, nome: id, avatar: null, bot: false, noServidor: false });

export default function PrimeiraDamaPage() {
	const { can } = useAuth();
	const podeEditar = can("primeiradama");
	const estado = useConfig<Config, Resposta>("/api/primeiradama/config", "A Primeira Dama já usa a nova configuração.");
	const { dados, config, original, set, alterado, acao, ocupado, recarregar } = estado;
	const [aba, setAba] = useState<Aba>("casais");
	const [msg, setMsg] = useState<ChaveMsg>("minhas");
	const [conhecidos, setConhecidos] = useState<UsuarioOpcao[]>([]);
	const [adicionando, setAdicionando] = useState(false);
	const [busca, setBusca] = useState("");
	useEffect(() => {
		if (dados) setConhecidos((a) => [...dados.bloqueados, ...a.filter((u) => !dados.bloqueados.some((b) => b.id === u.id))]);
	}, [dados]);

	const remover = async (c: Casal) => {
		if (!(await confirmar({ titulo: `Remover ${c.membro.nome}?`, descricao: `${c.membro.nome} deixa de ser primeira dama de ${c.executor.nome} e perde o cargo.`, acao: "Remover", perigo: true }))) return;
		await acao(c.id, () => api.delete(`/api/primeiradama/casais/${c.id}`), "Primeira dama removida");
		recarregar(true);
	};

	const mensagemAtual = config && { painel: config.painel.mensagem, minhas: config.mensagem_minhas, remover: config.mensagem_remover, anuncio: config.anuncio.mensagem }[msg];
	const mudarMensagem = (v: V2[] | null) => {
		if (!config) return;
		if (msg === "painel") set({ painel: { ...config.painel, mensagem: v } });
		else if (msg === "minhas") set({ mensagem_minhas: v });
		else if (msg === "remover") set({ mensagem_remover: v });
		else set({ anuncio: { ...config.anuncio, mensagem: v } });
	};
	const q = busca.trim().toLowerCase();
	const casais = (dados?.casais || []).filter((c) => !q || [c.executor.nome, c.membro.nome, c.executor.id, c.membro.id].some((t) => t.toLowerCase().includes(q)));
	const textos = dados?.canais.filter((c) => c.tipo !== 4) || [];

	return (
		<PaginaConfig
			estado={estado}
			podeEditar={podeEditar}
			cabecalho={{
				eyebrow: "Comunidade",
				title: "Primeira Dama",
				description: "Quem tem um cargo de permissão escolhe suas primeiras damas, dentro do limite do cargo.",
				icon: Crown,
				actions: original ? <StatusPill active={original.ativo} activeLabel="Sistema ativo" inactiveLabel="Sistema desligado" /> : undefined,
			}}
		>
			{dados && config && original && (
				<>
					<div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
						<StatTile icon={Heart} label="Primeiras damas" value={dados.casais.length} />
						<StatTile icon={Users} label="Pessoas com dama" value={new Set(dados.casais.map((c) => c.executor.id)).size} />
						<StatTile icon={ShieldCheck} label="Cargos com permissão" value={original.permissoes.length} tone="muted" />
					</div>
					<Abas
						valor={aba}
						onChange={setAba}
						abas={[
							{ id: "casais", label: "Casais", icone: Heart, total: dados.casais.length },
							{ id: "config", label: "Configuração", icone: Settings2, ativo: config.ativo },
							{ id: "mensagens", label: "Painel e mensagens", icone: MessageSquareText },
						]}
					/>

					{aba === "casais" && (
						<GlassPanel bodyClassName="p-0">
							<div className="flex flex-wrap items-center gap-2 border-b border-border p-4">
								<Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome ou ID" className="min-w-[180px] flex-1" />
								{podeEditar && (
									<Button disabled={!original.ativo} title={original.ativo ? undefined : "Ative o sistema primeiro"} onClick={() => setAdicionando(true)}>
										<Plus className="mr-2 h-4 w-4" /> Adicionar casal
									</Button>
								)}
							</div>
							{casais.length === 0 ? (
								<div className="p-5">
									<EmptyState
										icon={Heart}
										title={q ? "Nenhum casal encontrado" : "Nenhuma primeira dama ainda"}
										description={q ? undefined : original.ativo ? "Quando alguém escolher uma primeira dama, o casal aparece aqui." : "Escolha o cargo e quem pode usar na aba Configuração, depois ative."}
									/>
								</div>
							) : (
								<div className="divide-y divide-border">
									{casais.map((c) => (
										<div key={c.id} className="flex flex-wrap items-center gap-3 px-5 py-3 transition-colors hover:bg-accent">
											<div className="flex min-w-0 flex-1 basis-60 items-center gap-2">
												<FotoUsuario src={c.executor.avatar} />
												<span className="truncate text-sm font-medium">{c.executor.nome}</span>
												<Heart className="h-4 w-4 shrink-0 text-muted-foreground" />
												<FotoUsuario src={c.membro.avatar} />
												<span className="truncate text-sm font-medium">{c.membro.nome}</span>
											</div>
											<span className="text-xs text-muted-foreground">
												desde <span className="font-mono">{new Date(c.data).toLocaleDateString("pt-BR")}</span>
											</span>
											{podeEditar && (
												<Button size="sm" variant="ghost" disabled={ocupado === c.id} onClick={() => remover(c)}>
													{ocupado === c.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
													Remover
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
							<Section label="Sistema">
								<GlassPanel title="Funcionamento" icon={Settings2} bodyClassName="space-y-3">
									<SettingRow label="Ativar sistema" description="Libera o /primeiradama e o painel.">
										<Switch disabled={!podeEditar} checked={config.ativo} onCheckedChange={(v) => set({ ativo: v })} />
									</SettingRow>
									<Campo caixa label="Cargo de Primeira Dama">
										<CargoUnico cargos={dados.cargos} valor={config.cargo} onChange={(cargo) => set({ cargo })} disabled={!podeEditar} />
									</Campo>
									<SettingRow label="Uma pessoa só" description="A mesma dama não pode ser de duas pessoas.">
										<Switch disabled={!podeEditar} checked={config.uma_por_pessoa} onCheckedChange={(v) => set({ uma_por_pessoa: v })} />
									</SettingRow>
									<SettingRow label="Remover quando quem deu sair" description="As damas perdem o cargo se quem deu sair do servidor.">
										<Switch disabled={!podeEditar} checked={config.remover_ao_sair} onCheckedChange={(v) => set({ remover_ao_sair: v })} />
									</SettingRow>
									<SettingRow label="Remover quando perder a permissão" description="Quem perde o cargo de permissão perde também as damas.">
										<Switch disabled={!podeEditar} checked={config.remover_ao_perder_permissao} onCheckedChange={(v) => set({ remover_ao_perder_permissao: v })} />
									</SettingRow>
									<Campo caixa label="Canal de logs">
										<CanalUnico canais={textos} valor={config.canal_logs} onChange={(canal_logs) => set({ canal_logs })} placeholder="Sem logs" disabled={!podeEditar} />
									</Campo>
								</GlassPanel>
							</Section>

							<Section label="Limites">
								<GlassPanel title="Quem pode ter e quantas" description="Vale o maior limite entre os cargos que a pessoa tem." icon={Crown} bodyClassName="space-y-3">
									{podeEditar && (
										<RolePicker
											cargos={dados.cargos}
											paraDar={false}
											selecionados={config.permissoes.map((p) => p.roleID)}
											excluir={config.cargo ? [config.cargo] : []}
											onChange={(ids) => set({ permissoes: ids.map((id) => config.permissoes.find((p) => p.roleID === id) || { roleID: id, max: 1 }) })}
											placeholder="Adicionar cargo com permissão"
										/>
									)}
									{config.permissoes.length === 0 ? (
										<EmptyState icon={ShieldCheck} title="Nenhum cargo" description="Adicione os cargos que podem ter primeira dama." />
									) : (
										<div className="divide-y divide-border border border-border bg-background">
											{config.permissoes.map((p) => (
												<div key={p.roleID} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2">
													<RoleChip cargo={dados.cargos.find((c) => c.id === p.roleID) || { id: p.roleID, nome: "Cargo apagado", cor: "#000000" }} />
													<div className="flex items-center gap-2">
														<span className="text-xs text-muted-foreground">limite</span>
														<CampoNumero
															valor={p.max}
															min={0}
															max={50}
															disabled={!podeEditar}
															className="w-28"
															onChange={(v) => set({ permissoes: config.permissoes.map((x) => (x.roleID === p.roleID ? { ...x, max: v } : x)) })}
														/>
														{podeEditar && (
															<Button size="icon" variant="ghost" aria-label="Remover cargo" onClick={() => set({ permissoes: config.permissoes.filter((x) => x.roleID !== p.roleID) })}>
																<Trash2 className="h-4 w-4" />
															</Button>
														)}
													</div>
												</div>
											))}
										</div>
									)}
								</GlassPanel>
								<GlassPanel title="Bloqueados" description="Não podem ser escolhidos como primeira dama." icon={Ban} bodyClassName="space-y-3" className="mt-6">
									{podeEditar && (
										<UserPicker
											buscarUrl="/api/primeiradama/usuarios"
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
										{config.bloqueados.length === 0 && <p className="text-sm text-muted-foreground">Ninguém bloqueado.</p>}
										{config.bloqueados.map((id) => (
											<UserChip
												key={id}
												usuario={conhecidos.find((u) => u.id === id) || semDados(id)}
												onRemove={podeEditar ? () => set({ bloqueados: config.bloqueados.filter((x) => x !== id) }) : undefined}
											/>
										))}
									</div>
								</GlassPanel>
							</Section>
						</div>
					)}

					{aba === "mensagens" && (
						<GlassPanel bodyClassName="space-y-4 p-4">
							<Segmentos
								valor={msg}
								onChange={setMsg}
								opcoes={[
									{ id: "minhas", label: "Lista (comando)" },
									{ id: "remover", label: "Remover" },
									{ id: "painel", label: "Painel no canal" },
									{ id: "anuncio", label: "Anúncio" },
								]}
							/>
							<p className="text-sm text-muted-foreground">{dados.mensagens[msg].descricao}</p>
							{msg === "painel" && (
								<div className="flex flex-wrap items-center gap-3">
									<div className="min-w-[220px] flex-1">
										<CanalUnico canais={textos} valor={config.painel.canal} onChange={(canal) => set({ painel: { ...config.painel, canal } })} placeholder="Canal do painel" disabled={!podeEditar} />
									</div>
									<Button
										disabled={!podeEditar || alterado || !original.painel.canal || ocupado === "painel"}
										onClick={() => acao("painel", () => api.post("/api/primeiradama/painel", {}).then(() => recarregar(true)), dados.painel_publicado ? "Painel atualizado!" : "Painel publicado!")}
									>
										{ocupado === "painel" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
										{dados.painel_publicado ? "Atualizar painel" : "Publicar painel"}
									</Button>
									{alterado && <span className="text-xs text-muted-foreground">Salve antes de publicar.</span>}
								</div>
							)}
							{msg === "anuncio" && (
								<div className="grid gap-3 sm:grid-cols-2">
									<SettingRow label="Anunciar novas damas">
										<Switch disabled={!podeEditar} checked={config.anuncio.ativo} onCheckedChange={(v) => set({ anuncio: { ...config.anuncio, ativo: v } })} />
									</SettingRow>
									<div className="flex items-center gap-2">
										<Megaphone className="h-4 w-4 shrink-0 text-muted-foreground" />
										<CanalUnico canais={textos} valor={config.anuncio.canal} onChange={(canal) => set({ anuncio: { ...config.anuncio, canal } })} placeholder="Canal do anúncio" disabled={!podeEditar} />
									</div>
								</div>
							)}
							<EditorMensagem
								key={msg}
								efemera={msg === "minhas" || msg === "remover"}
								def={dados.mensagens[msg]}
								value={mensagemAtual ?? null}
								onChange={mudarMensagem}
								onRestaurar={() => mudarMensagem(null)}
								disabled={!podeEditar}
								cor={dados.previa.cor}
								botName={dados.previa.bot_nome}
								botAvatar={dados.previa.bot_avatar}
							/>
						</GlassPanel>
					)}
					{adicionando && (
						<NovoCasal
							fechar={() => setAdicionando(false)}
							salvar={async (executor, membro) => {
								if (!(await acao("novo", () => api.post("/api/primeiradama/casais", { executor, membro }), "Casal adicionado"))) return;
								setAdicionando(false);
								recarregar(true);
							}}
							ocupado={ocupado === "novo"}
						/>
					)}
				</>
			)}
		</PaginaConfig>
	);
}

function NovoCasal({ fechar, salvar, ocupado }: { fechar: () => void; salvar: (executor: string, membro: string) => void; ocupado: boolean }) {
	const [executor, setExecutor] = useState<UsuarioOpcao | null>(null);
	const [membro, setMembro] = useState<UsuarioOpcao | null>(null);
	const campo = (rotulo: string, valor: UsuarioOpcao | null, mudar: (u: UsuarioOpcao | null) => void) => (
		<Campo label={rotulo}>
			{valor ? (
				<div>
					<UserChip usuario={valor} onRemove={() => mudar(null)} />
				</div>
			) : (
				<UserPicker buscarUrl="/api/primeiradama/usuarios" selecionados={[]} conhecidos={[]} placeholder="Escolher pessoa" onChange={(_, u) => mudar(u[0] || null)} />
			)}
		</Campo>
	);
	return (
		<Dialog open onOpenChange={(v) => !v && fechar()}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>Adicionar casal</DialogTitle>
					<DialogDescription>O cargo é dado na hora, sem contar o limite.</DialogDescription>
				</DialogHeader>
				<div className="space-y-4">
					{campo("Quem dá", executor, setExecutor)}
					{campo("Primeira dama", membro, setMembro)}
				</div>
				<DialogFooter>
					<Button variant="outline" onClick={fechar}>
						Cancelar
					</Button>
					<Button disabled={!executor || !membro || ocupado} onClick={() => executor && membro && salvar(executor.id, membro.id)}>
						{ocupado && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Adicionar
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
