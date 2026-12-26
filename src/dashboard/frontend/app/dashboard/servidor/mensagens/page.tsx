"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, CalendarClock, Loader2, MessageSquareText, Plus, Repeat, Send, Settings2, Trash2, X } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Campo, EmptyState, GlassPanel, Section, Segmentos, SettingRow, StatTile, StatusPill, Carregando } from "@/components/dash-ui";
import { ChannelPicker, type CanalOpcao, type CargoOpcao } from "@/components/seletores";
import { UnsavedChangesAlert } from "@/components/UnsavedChangesAlert";
import { CampoNumero } from "@/components/CampoNumero";
import { EditorMensagem } from "@/components/v2/EditorMensagem";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SeletorHora } from "@/components/SeletorHora";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import type { MensagemDef, V2 } from "@/lib/types-v2";
import { cn } from "@/lib/utils";
import { SelectSimples } from "@/components/SelectSimples";

type Item = {
	id: string;
	nome: string;
	ativo: boolean;
	canal: string;
	mensagem: V2[] | null;
	modo: "intervalo" | "horario";
	intervalo_min: number;
	horarios: string[];
	dias: number[];
	apagar_anterior: boolean;
	so_com_atividade: boolean;
	mencao: string;
};
type Config = { ativo: boolean; mensagens: Item[] };
type Resposta = {
	sucesso: boolean;
	erro?: string;
	config: Config;
	status: Record<string, { ultimo_envio: string | null; envios: number }>;
	def: MensagemDef;
	canais: CanalOpcao[];
	cargos: CargoOpcao[];
	previa: { cor: string; bot_nome: string; bot_avatar: string | null };
};

const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const nova = (n: number): Item => ({
	id: "",
	nome: `Mensagem ${n + 1}`,
	ativo: true,
	canal: "",
	mensagem: null,
	modo: "intervalo",
	intervalo_min: 60,
	horarios: ["12:00"],
	dias: [0, 1, 2, 3, 4, 5, 6],
	apagar_anterior: true,
	so_com_atividade: false,
	mencao: "",
});

function resumo(m: Item) {
	if (m.modo === "intervalo") {
		const h = Math.floor(m.intervalo_min / 60);
		const min = m.intervalo_min % 60;
		return `A cada ${h ? `${h}h` : ""}${min ? `${min}min` : ""}`;
	}
	return `${m.horarios.join(", ")} · ${m.dias.length === 7 ? "todo dia" : m.dias.map((d) => DIAS[d]).join(", ")}`;
}

export default function MensagensAutomaticasPage() {
	const { toast } = useToast();
	const { can } = useAuth();
	const podeEditar = can("mensagens");
	const [dados, setDados] = useState<Resposta | null>(null);
	const [config, setConfig] = useState<Config | null>(null);
	const [original, setOriginal] = useState<Config | null>(null);
	const [carregando, setCarregando] = useState(true);
	const [salvando, setSalvando] = useState(false);
	const [enviando, setEnviando] = useState<string | null>(null);
	const [sel, setSel] = useState(0);
	const [novoHorario, setNovoHorario] = useState("18:00");

	const aplicar = (r: Resposta) => {
		setDados(r);
		setConfig(r.config);
		setOriginal(r.config);
	};
	useEffect(() => {
		api
			.get("/api/mensagens-automaticas/config")
			.then((r: Resposta) => {
				if (!r?.sucesso) throw new Error(r?.erro);
				aplicar(r);
			})
			.catch((e: any) => toast({ title: "Erro ao carregar", description: e?.message, variant: "destructive" }))
			.finally(() => setCarregando(false));
	}, []);

	const cabecalho = (ativo?: boolean) => (
		<PageHeader
			eyebrow="Canais e calls"
			title="Mensagens automáticas"
			description="Avisos e lembretes enviados sozinhos, por intervalo ou em horários fixos (horário de Brasília), montados no editor de mensagens."
			icon={CalendarClock}
			actions={ativo === undefined ? undefined : <StatusPill active={ativo} activeLabel="Envio ativo" inactiveLabel="Pausado" />}
		/>
	);
	if (carregando || !dados || !config || !original) {
		return (
			<div className="space-y-6 p-4 md:p-6">
				{cabecalho()}
				{carregando ? <Carregando /> : <EmptyState icon={AlertTriangle} title="Não consegui carregar" />}
			</div>
		);
	}

	const alterado = JSON.stringify(config) !== JSON.stringify(original);
	const set = (p: Partial<Config>) => setConfig((c) => (c ? { ...c, ...p } : c));
	const atual = config.mensagens[Math.min(sel, config.mensagens.length - 1)];
	const idx = config.mensagens.indexOf(atual);
	const setM = (p: Partial<Item>) => set({ mensagens: config.mensagens.map((m, j) => (j === idx ? { ...m, ...p } : m)) });
	const totalEnvios = Object.values(dados.status).reduce((s, x) => s + (x.envios || 0), 0);

	const salvar = async () => {
		try {
			setSalvando(true);
			const r = await api.put("/api/mensagens-automaticas/config", config);
			if (!r?.sucesso) throw new Error(r?.erro);
			aplicar(r);
			toast({ title: "Salvo!", description: "O agendamento já está valendo." });
		} catch (e: any) {
			toast({ title: "Erro ao salvar", description: e?.message, variant: "destructive" });
		} finally {
			setSalvando(false);
		}
	};
	const enviarAgora = async (m: Item) => {
		if (alterado) return toast({ title: "Salve antes de enviar" });
		try {
			setEnviando(m.id);
			await api.post(`/api/mensagens-automaticas/${m.id}/enviar`, {});
			toast({ title: "Enviada!" });
		} catch (e: any) {
			toast({ title: "Erro ao enviar", description: e?.message, variant: "destructive" });
		} finally {
			setEnviando(null);
		}
	};

	return (
		<div className={cn("space-y-6 p-4 md:p-6", alterado && "pb-24")}>
			{cabecalho(original.ativo)}
			{podeEditar && <UnsavedChangesAlert show={alterado} onSave={salvar} onDiscard={() => setConfig(original)} loading={salvando} />}

			<div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
				<StatTile icon={MessageSquareText} label="Mensagens" value={config.mensagens.length} />
				<StatTile icon={Repeat} label="Ativas" value={config.mensagens.filter((m) => m.ativo).length} />
				<StatTile icon={Send} label="Envios no total" value={totalEnvios} tone="muted" />
			</div>

			<div className="grid gap-6 xl:grid-cols-[300px_minmax(0,1fr)]">
				<div className="min-w-0 space-y-3">
					<SettingRow className="bg-card" label="Ativar envios" description="Pausa tudo de uma vez.">
						<Switch disabled={!podeEditar} checked={config.ativo} onCheckedChange={(v) => set({ ativo: v })} />
					</SettingRow>
					<GlassPanel bodyClassName="divide-y divide-border p-0">
						{config.mensagens.length === 0 && <p className="px-3 py-6 text-center text-sm text-muted-foreground">Nenhuma mensagem ainda.</p>}
						{config.mensagens.map((m, i) => (
							<button
								key={`${m.id}-${i}`}
								type="button"
								aria-pressed={i === idx} onClick={() => setSel(i)}
								className={cn("w-full px-4 py-3 text-left transition-colors", i === idx ? "bg-primary text-primary-foreground" : "hover:bg-accent")}
							>
								<span className="flex items-center gap-2">
									<span className={cn("h-1.5 w-1.5 shrink-0 border border-current", m.ativo && "bg-current")} />
									<span className="min-w-0 flex-1 truncate text-sm font-semibold">{m.nome}</span>
								</span>
								<span className="mt-0.5 block truncate pl-3.5 font-mono text-[11px] opacity-80">{resumo(m)}</span>
							</button>
						))}
						{podeEditar && config.mensagens.length < 20 && (
							<Button
								variant="ghost"
								className="h-11 w-full justify-start"
								onClick={() => {
									set({ mensagens: [...config.mensagens, nova(config.mensagens.length)] });
									setSel(config.mensagens.length);
								}}
							>
								<Plus className="mr-2 h-4 w-4" /> Nova mensagem
							</Button>
						)}
					</GlassPanel>
				</div>

				{atual ? (
					<div className="min-w-0 space-y-6">
						<Section label="Agendamento">
							<GlassPanel
								title={atual.nome}
								icon={Settings2}
								bodyClassName="space-y-4"
							>
								<div className="flex flex-wrap items-center gap-2">
									<Button size="sm" variant="outline" disabled={!atual.id || enviando === atual.id || !podeEditar} onClick={() => enviarAgora(atual)}>
										{enviando === atual.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
										Enviar agora
									</Button>
									{podeEditar && (
										<Button size="sm" variant="ghost" className="text-muted-foreground hover:text-destructive" onClick={() => set({ mensagens: config.mensagens.filter((_, j) => j !== idx) })}>
											<Trash2 className="mr-2 h-4 w-4" />
											Remover
										</Button>
									)}
								</div>
								<div className="grid gap-3 sm:grid-cols-2">
									<Campo label="Nome (só no painel)">
										<Input disabled={!podeEditar} value={atual.nome} maxLength={60} onChange={(e) => setM({ nome: e.target.value })} />
									</Campo>
									<Campo label="Canal">
										<ChannelPicker canais={dados.canais.filter((c) => c.tipo !== 4)} multiplo={false} selecionados={atual.canal ? [atual.canal] : []} onChange={(ids) => setM({ canal: ids[0] || "" })} placeholder="Escolher canal" />
									</Campo>
								</div>

								<Segmentos
									disabled={!podeEditar}
									valor={atual.modo}
									onChange={(modo) => setM({ modo })}
									opcoes={[
										{ id: "intervalo", label: "Por intervalo" },
										{ id: "horario", label: "Em horários" },
									]}
								/>

								{atual.modo === "intervalo" ? (
									<SettingRow label="Enviar a cada (minutos)" description="Mínimo 5 minutos.">
										<CampoNumero valor={atual.intervalo_min} min={5} max={10080} disabled={!podeEditar} className="w-28" onChange={(v) => setM({ intervalo_min: v })} />
									</SettingRow>
								) : (
									<div className="space-y-3 border border-border bg-background p-4">
										<div className="flex flex-wrap items-center gap-2">
											{atual.horarios.map((h) => (
												<span key={h} className="flex items-center gap-1 border border-forte px-2.5 py-1 font-mono text-sm">
													{h}
													{podeEditar && (
														<button type="button" aria-label={`Remover ${h}`} className="text-muted-foreground hover:text-destructive" onClick={() => setM({ horarios: atual.horarios.filter((x) => x !== h) })}>
															<X className="h-3.5 w-3.5" />
														</button>
													)}
												</span>
											))}
											{podeEditar && (
												<span className="flex items-center gap-1">
													<SeletorHora valor={novoHorario} onChange={setNovoHorario} className="h-8 w-28" />
													<Button size="sm" variant="outline" aria-label="Adicionar horário" onClick={() => novoHorario && !atual.horarios.includes(novoHorario) && setM({ horarios: [...atual.horarios, novoHorario].sort() })}>
														<Plus className="h-3.5 w-3.5" />
													</Button>
												</span>
											)}
										</div>
										<div className="flex flex-wrap gap-px">
											{DIAS.map((d, n) => (
												<button
													key={d}
													type="button"
													aria-pressed={atual.dias.includes(n)} disabled={!podeEditar}
													onClick={() => setM({ dias: atual.dias.includes(n) ? atual.dias.filter((x) => x !== n) : [...atual.dias, n].sort() })}
													className={cn(
														"border px-3 py-1.5 text-xs font-semibold transition-colors",
														atual.dias.includes(n) ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:border-forte hover:text-foreground"
													)}
												>
													{d}
												</button>
											))}
										</div>
									</div>
								)}

								<div className="grid gap-3 sm:grid-cols-2">
									<SettingRow label="Ativa">
										<Switch disabled={!podeEditar} checked={atual.ativo} onCheckedChange={(v) => setM({ ativo: v })} />
									</SettingRow>
									<SettingRow label="Apagar a anterior" description="Mantém só a última no canal.">
										<Switch disabled={!podeEditar} checked={atual.apagar_anterior} onCheckedChange={(v) => setM({ apagar_anterior: v })} />
									</SettingRow>
									<SettingRow label="Só se houver conversa" description="Pula se ninguém falou desde o último envio.">
										<Switch disabled={!podeEditar} checked={atual.so_com_atividade} onCheckedChange={(v) => setM({ so_com_atividade: v })} />
									</SettingRow>
									<Campo caixa label="Mencionar">
										<SelectSimples
											disabled={!podeEditar}
											valor={atual.mencao}
											onChange={(mencao) => setM({ mencao })}
											opcoes={[
												{ valor: "", label: "Ninguém" },
												{ valor: "here", label: "@here" },
												{ valor: "everyone", label: "@everyone" },
												...dados.cargos.map((c) => ({ valor: c.id, label: `@${c.nome}` })),
											]}
										/>
									</Campo>
								</div>
								{dados.status[atual.id]?.ultimo_envio && (
									<p className="font-mono text-xs text-muted-foreground">
										Último envio: {new Date(dados.status[atual.id].ultimo_envio as string).toLocaleString("pt-BR")} · {dados.status[atual.id].envios} envio(s)
									</p>
								)}
							</GlassPanel>
						</Section>
						<Section label="Mensagem">
							<GlassPanel>
								<EditorMensagem
									key={`${atual.id}-${idx}`}
									def={{ ...dados.def, chave: `${dados.def.chave}-${idx}` }}
									value={atual.mensagem}
									onChange={(v) => setM({ mensagem: v })}
									onRestaurar={() => setM({ mensagem: null })}
									disabled={!podeEditar}
									cor={dados.previa.cor}
								/>
							</GlassPanel>
						</Section>
					</div>
				) : (
					<EmptyState icon={CalendarClock} title="Crie a primeira mensagem" description="Clique em Nova mensagem para começar." />
				)}
			</div>
		</div>
	);
}
