"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
	AlertTriangle,
	AtSign,
	Ban,
	CaseUpper,
	ChevronDown,
	Copy,
	Link2,
	MailWarning,
	MessageSquareWarning,
	Plus,
	ScrollText,
	Shield,
	ShieldCheck,
	Smile,
	Sparkles,
	Trash2,
	Type,
	UserX,
	type LucideIcon
} from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { RegexModeracaoEditor } from "@/components/RegexModeracaoEditor";
import { UnsavedChangesAlert } from "@/components/UnsavedChangesAlert";
import { GlassPanel, Section, SettingRow, StatTile, StatusPill, Campo, Carregando, Segmentos } from "@/components/dash-ui";
import {
	ChannelChip,
	ChannelPicker,
	RoleChip,
	RolePicker,
	type CanalOpcao,
	type CargoOpcao,
} from "@/components/seletores";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { CampoNumero } from "@/components/CampoNumero";
import { SelectSimples } from "@/components/SelectSimples";

type Punicao = "delete" | "timeout" | "kick" | "ban";

interface RegraBase {
	ativo: boolean;
	punicao: Punicao;
	avisos: number;
	duracao_timeout: number;
	canais_permitidos: string[];
	cargos_imunes: string[];
}

interface Palavra {
	palavra: string;
	punicao: Punicao | null;
	avisos: number | null;
}

interface Regras {
	anti_spam: RegraBase & { max_mensagens: number; periodo: number };
	anti_convites: RegraBase & { permitir_proprios: boolean };
	emojis: RegraBase & { limite: number };
	anti_links: RegraBase & { links_permitidos: string[] };
	anti_mencoes: RegraBase & { limite: number };
	duplicado: RegraBase & { seguidas: number };
	caps: RegraBase & { porcentagem: number; minimo_letras: number };
	zalgo: RegraBase;
	palavras: RegraBase & { lista: Palavra[]; regex_patterns?: string[] };
}

interface Config {
	ativo: boolean;
	logs: { ativo: boolean; canal: string | null };
	cargos_imunes: string[];
	regras: Regras;
}

type ChaveRegra = keyof Regras;

const PUNICOES: { id: Punicao; label: string }[] = [
	{ id: "delete", label: "Apagar" },
	{ id: "timeout", label: "Castigo" },
	{ id: "kick", label: "Expulsar" },
	{ id: "ban", label: "Banir" },
];

const INFO_REGRAS: Record<ChaveRegra, { titulo: string; desc: string; icone: LucideIcon }> = {
	anti_spam: { titulo: "Anti-Spam", desc: "Muitas mensagens em pouco tempo.", icone: MessageSquareWarning },
	anti_convites: { titulo: "Anti-Convites", desc: "Convites de outros servidores do Discord.", icone: MailWarning },
	anti_links: { titulo: "Anti-Links", desc: "Links fora da lista de sites permitidos.", icone: Link2 },
	anti_mencoes: { titulo: "Anti-Menções", desc: "Muitas menções numa mensagem só.", icone: AtSign },
	emojis: { titulo: "Controle de Emojis", desc: "Excesso de emojis por mensagem.", icone: Smile },
	duplicado: { titulo: "Texto Duplicado", desc: "A mesma mensagem repetida em sequência.", icone: Copy },
	caps: { titulo: "Anti-Caps Lock", desc: "Mensagens quase todas em MAIÚSCULAS.", icone: CaseUpper },
	zalgo: { titulo: "Anti-Zalgo", desc: "Texto com caracteres empilhados (z̸a̷l̶g̵o̴).", icone: Type },
	palavras: { titulo: "Bloqueador de Palavras", desc: "Palavras, frases e expressões regulares.", icone: Ban },
};

const ORDEM: ChaveRegra[] = [
	"anti_spam",
	"anti_convites",
	"anti_links",
	"anti_mencoes",
	"emojis",
	"duplicado",
	"caps",
	"zalgo",
];

export default function ModeracaoPage() {
	const { toast } = useToast();
	const [carregando, setCarregando] = useState(true);
	const [salvando, setSalvando] = useState(false);
	const [config, setConfig] = useState<Config | null>(null);
	const [original, setOriginal] = useState<Config | null>(null);
	const [cargos, setCargos] = useState<CargoOpcao[]>([]);
	const [canais, setCanais] = useState<CanalOpcao[]>([]);
	const [stats, setStats] = useState({ acoes_hoje: 0, punidos_hoje: 0 });
	const [novaPalavra, setNovaPalavra] = useState("");
	const [novoLink, setNovoLink] = useState("");

	useEffect(() => {
		(async () => {
			try {
				const res = await api.get("/api/moderacao/config");
				if (!res?.sucesso) throw new Error(res?.erro || "Falha ao carregar");
				setConfig(res.config);
				setOriginal(res.config);
				setCargos(res.cargos || []);
				setCanais(res.canais || []);
				setStats(res.estatisticas || { acoes_hoje: 0, punidos_hoje: 0 });
			} catch (e: any) {
				toast({ title: "Erro ao carregar", description: e?.message, variant: "destructive" });
			} finally {
				setCarregando(false);
			}
		})();
	}, []);

	const cargoPorId = useMemo(() => new Map(cargos.map((c) => [c.id, c])), [cargos]);
	const canalPorId = useMemo(() => new Map(canais.map((c) => [c.id, c])), [canais]);
	const canaisTexto = useMemo(() => canais.filter((c) => c.tipo !== 2), [canais]);

	if (carregando || !config || !original) {
		return (
			<div className="space-y-6 p-4 md:p-6">
				<PageHeader
					eyebrow="Moderação"
					title="Moderação"
					description="Proteções automáticas (automod) que apagam, avisam e punem no servidor."
					icon={Shield}
				/>
				<Carregando />
			</div>
		);
	}

	const alterado = JSON.stringify(config) !== JSON.stringify(original);
	const set = (parcial: Partial<Config>) => setConfig((c) => (c ? { ...c, ...parcial } : c));
	const setRegra = <K extends ChaveRegra>(chave: K, parcial: Partial<Regras[K]>) =>
		setConfig((c) => (c ? { ...c, regras: { ...c.regras, [chave]: { ...c.regras[chave], ...parcial } } } : c));

	const salvar = async () => {
		try {
			setSalvando(true);
			const res = await api.put("/api/moderacao/config", config);
			if (!res?.sucesso) throw new Error(res?.erro || "Falha ao salvar");
			setConfig(res.config);
			setOriginal(res.config);
			setStats(res.estatisticas);
			toast({ title: "Salvo!", description: "As proteções já estão valendo no servidor." });
		} catch (e: any) {
			toast({ title: "Erro ao salvar", description: e?.message, variant: "destructive" });
		} finally {
			setSalvando(false);
		}
	};

	const ativas = (Object.keys(config.regras) as ChaveRegra[]).filter((k) => config.regras[k].ativo).length;

	const comuns = (chave: ChaveRegra) => {
		const r = config.regras[chave];
		return (
			<div className="space-y-4">
				<div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_128px]">
					<Campo label="Punição">
						<Segmentos valor={r.punicao} opcoes={PUNICOES} onChange={(v) => setRegra(chave, { punicao: v } as any)} />
					</Campo>
					<Campo label="Avisos antes">
						<CampoNumero valor={r.avisos} min={0} max={20} onChange={(n) => setRegra(chave, { avisos: n } as any)} />
					</Campo>
				</div>
				{r.punicao === "timeout" && (
					<Campo label="Duração do castigo">
						<CampoNumero
							valor={r.duracao_timeout}
							min={1}
							max={40320}
							sufixo="min"
							onChange={(n) => setRegra(chave, { duracao_timeout: n } as any)}
						/>
					</Campo>
				)}
				<p className="text-xs leading-relaxed text-muted-foreground">
					{r.punicao === "delete"
						? "A mensagem é apagada e o membro recebe um aviso no canal."
						: r.avisos > 0
							? `A mensagem é apagada; nos primeiros ${r.avisos} aviso(s) o membro só é avisado, depois recebe a punição.`
							: "A mensagem é apagada e a punição é aplicada na hora."}
				</p>
				<details className="group border border-border bg-background">
					<summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2.5 text-xs font-medium text-muted-foreground hover:text-foreground">
						Exceções
						<span className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
							{r.canais_permitidos.length} canais · {r.cargos_imunes.length} cargos
							<ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
						</span>
					</summary>
					<div className="space-y-3 border-t border-border p-3">
						<Campo label="Canais onde é permitido">
							<ChannelPicker
								canais={canaisTexto}
								selecionados={r.canais_permitidos}
								onChange={(ids) => setRegra(chave, { canais_permitidos: ids } as any)}
								placeholder="Escolher canais"
							/>
						</Campo>
						{r.canais_permitidos.length > 0 && (
							<div className="flex flex-wrap gap-1.5">
								{r.canais_permitidos.map((id) => (
									<ChannelChip
										key={id}
										canal={canalPorId.get(id)}
										onRemove={() =>
											setRegra(chave, { canais_permitidos: r.canais_permitidos.filter((c) => c !== id) } as any)
										}
									/>
								))}
							</div>
						)}
						<Campo label="Cargos imunes só nesta regra">
							<RolePicker
								cargos={cargos}
								selecionados={r.cargos_imunes}
								onChange={(ids) => setRegra(chave, { cargos_imunes: ids } as any)}
								placeholder="Escolher cargos"
								paraDar={false}
							/>
						</Campo>
						{r.cargos_imunes.length > 0 && (
							<div className="flex flex-wrap gap-1.5">
								{r.cargos_imunes.map((id) => (
									<RoleChip
										key={id}
										cargo={cargoPorId.get(id)}
										onRemove={() =>
											setRegra(chave, { cargos_imunes: r.cargos_imunes.filter((c) => c !== id) } as any)
										}
									/>
								))}
							</div>
						)}
					</div>
				</details>
			</div>
		);
	};

	const especificos = (chave: ChaveRegra): ReactNode => {
		const R = config.regras;
		switch (chave) {
			case "anti_spam":
				return (
					<div className="grid grid-cols-2 gap-3">
						<Campo label="Máximo de mensagens">
							<CampoNumero valor={R.anti_spam.max_mensagens} min={2} max={50} onChange={(n) => setRegra("anti_spam", { max_mensagens: n })} />
						</Campo>
						<Campo label="Em quanto tempo">
							<CampoNumero valor={R.anti_spam.periodo} min={1} max={120} sufixo="seg" onChange={(n) => setRegra("anti_spam", { periodo: n })} />
						</Campo>
					</div>
				);
			case "anti_convites":
				return (
					<SettingRow label="Permitir convites do próprio servidor" description="Convites daqui não são bloqueados.">
						<Switch
							checked={R.anti_convites.permitir_proprios}
							onCheckedChange={(v) => setRegra("anti_convites", { permitir_proprios: v })}
						/>
					</SettingRow>
				);
			case "anti_links":
				return (
					<Campo label="Sites permitidos" ajuda="Domínio sem https://. Subdomínios também são liberados.">
						<div className="flex gap-2">
							<Input
								value={novoLink}
								onChange={(e) => setNovoLink(e.target.value)}
								onKeyDown={(e) => {
									if (e.key === "Enter") {
										e.preventDefault();
										adicionarLink();
									}
								}}
								placeholder="ex.: youtube.com"
								className="h-10"
							/>
							<Button type="button" variant="secondary" className="h-10" onClick={adicionarLink} aria-label="Adicionar site">
								<Plus className="h-4 w-4" />
							</Button>
						</div>
						<div className="flex flex-wrap gap-1.5 pt-1">
							{R.anti_links.links_permitidos.map((d) => (
								<span key={d} className="inline-flex items-center gap-1 border border-border py-1 pl-2 pr-1 font-mono text-xs">
									{d}
									<button
										type="button"
										onClick={() => setRegra("anti_links", { links_permitidos: R.anti_links.links_permitidos.filter((x) => x !== d) })}
										className="p-0.5 text-muted-foreground hover:text-destructive"
										aria-label={`Remover ${d}`}
									>
										<Trash2 className="h-3.5 w-3.5" />
									</button>
								</span>
							))}
						</div>
					</Campo>
				);
			case "anti_mencoes":
				return (
					<Campo label="Máximo de menções por mensagem">
						<CampoNumero valor={R.anti_mencoes.limite} min={1} max={50} onChange={(n) => setRegra("anti_mencoes", { limite: n })} />
					</Campo>
				);
			case "emojis":
				return (
					<Campo label="Máximo de emojis por mensagem">
						<CampoNumero valor={R.emojis.limite} min={1} max={100} onChange={(n) => setRegra("emojis", { limite: n })} />
					</Campo>
				);
			case "duplicado":
				return (
					<Campo label="Mensagens iguais seguidas">
						<CampoNumero valor={R.duplicado.seguidas} min={2} max={20} onChange={(n) => setRegra("duplicado", { seguidas: n })} />
					</Campo>
				);
			case "caps":
				return (
					<div className="grid grid-cols-2 gap-3">
						<Campo label="Máximo de maiúsculas">
							<CampoNumero valor={R.caps.porcentagem} min={10} max={100} sufixo="%" onChange={(n) => setRegra("caps", { porcentagem: n })} />
						</Campo>
						<Campo label="Só a partir de">
							<CampoNumero valor={R.caps.minimo_letras} min={1} max={200} sufixo="letras" onChange={(n) => setRegra("caps", { minimo_letras: n })} />
						</Campo>
					</div>
				);
			default:
				return null;
		}
	};

	const adicionarLink = () => {
		const d = novoLink.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
		if (!d || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(d)) {
			toast({ title: "Domínio inválido", description: "Use algo como youtube.com", variant: "destructive" });
			return;
		}
		const atual = config.regras.anti_links.links_permitidos;
		if (!atual.includes(d)) setRegra("anti_links", { links_permitidos: [...atual, d] });
		setNovoLink("");
	};

	const adicionarPalavra = () => {
		const p = novaPalavra.trim();
		if (!p) return;
		const lista = config.regras.palavras.lista;
		if (lista.some((x) => x.palavra.toLowerCase() === p.toLowerCase())) {
			setNovaPalavra("");
			return;
		}
		setRegra("palavras", { lista: [...lista, { palavra: p, punicao: null, avisos: null }] });
		setNovaPalavra("");
	};

	const cartaoRegra = (chave: ChaveRegra) => {
		const info = INFO_REGRAS[chave];
		const r = config.regras[chave];
		const Icone = info.icone;
		return (
			<section
				key={chave}
				className={cn(
					"min-w-0 border bg-card transition-colors",
					r.ativo ? "border-forte" : "border-border",
				)}
			>
				<div className="flex items-center justify-between gap-3 p-4">
					<div className="flex min-w-0 items-center gap-3">
						<span
							className={cn(
								"flex h-9 w-9 shrink-0 items-center justify-center border",
								r.ativo ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground",
							)}
						>
							<Icone className="h-4 w-4" />
						</span>
						<div className="min-w-0">
							<h3 className="font-bold tracking-tight">{info.titulo}</h3>
							<p className="text-xs text-muted-foreground">{info.desc}</p>
						</div>
					</div>
					<Switch checked={r.ativo} onCheckedChange={(v) => setRegra(chave, { ativo: v } as any)} />
				</div>
				{r.ativo && (
					<div className="space-y-4 border-t border-border p-4">
						{especificos(chave)}
						{comuns(chave)}
					</div>
				)}
			</section>
		);
	};

	return (
		<div className={cn("space-y-6 p-4 md:p-6", alterado && "pb-24")}>
			<PageHeader
				eyebrow="Moderação"
				title="Moderação"
				description="Proteções automáticas (automod) que apagam, avisam e punem no servidor."
				icon={Shield}
				actions={
					<div className="flex items-center gap-3">
						<StatusPill active={config.ativo} activeLabel="Automod ativo" inactiveLabel="Automod desligado" />
						<Switch checked={config.ativo} onCheckedChange={(v) => set({ ativo: v })} aria-label="Ativar automod" />
					</div>
				}
			/>

			<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
				<StatTile icon={ShieldCheck} label="Proteções ativas" value={`${ativas}/9`} />
				<StatTile icon={AlertTriangle} label="Ações hoje" value={stats.acoes_hoje} tone="amber" />
				<StatTile icon={UserX} label="Punidos hoje" value={stats.punidos_hoje} tone="amber" />
				<StatTile
					icon={Sparkles}
					label="Status"
					value={<span className={cn("text-base", config.ativo ? "text-foreground" : "text-muted-foreground")}>{config.ativo ? "Online" : "Desligado"}</span>}
					tone={config.ativo ? "primary" : "muted"}
				/>
			</div>

			<div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
				<GlassPanel icon={ScrollText} title="Logs" description="Registro de cada ação do automod." bodyClassName="space-y-3">
					<SettingRow label="Enviar logs" description="Manda membro, regra, ação e a mensagem apagada.">
						<Switch checked={config.logs.ativo} onCheckedChange={(v) => set({ logs: { ...config.logs, ativo: v } })} />
					</SettingRow>
					<Campo label="Canal de logs">
						<ChannelPicker
							canais={canaisTexto}
							multiplo={false}
							selecionados={config.logs.canal ? [config.logs.canal] : []}
							onChange={([id]) => set({ logs: { ...config.logs, canal: id ?? null } })}
							placeholder="Escolher canal de logs"
						/>
					</Campo>
				</GlassPanel>

				<GlassPanel
					icon={ShieldCheck}
					title="Cargos imunes"
					description="Ignorados por todas as regras. Administradores também são verificados: só quem tem estes cargos fica de fora."
					bodyClassName="space-y-3"
				>
					<RolePicker
						cargos={cargos}
						selecionados={config.cargos_imunes}
						onChange={(ids) => set({ cargos_imunes: ids })}
						placeholder="Adicionar cargo imune"
						paraDar={false}
					/>
					{config.cargos_imunes.length === 0 ? (
						<p className="text-sm text-muted-foreground">Nenhum cargo imune: todo mundo (inclusive admins) é verificado.</p>
					) : (
						<div className="flex flex-wrap gap-1.5">
							{config.cargos_imunes.map((id) => (
								<RoleChip
									key={id}
									cargo={cargoPorId.get(id)}
									onRemove={() => set({ cargos_imunes: config.cargos_imunes.filter((c) => c !== id) })}
								/>
							))}
						</div>
					)}
				</GlassPanel>
			</div>

			<Section label="Proteções">
				<div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">{ORDEM.map(cartaoRegra)}</div>
			</Section>

			<Section label="Bloqueador de palavras">
				<section
					className={cn(
						"border bg-card",
						config.regras.palavras.ativo ? "border-forte" : "border-border",
					)}
				>
					<div className="flex items-center justify-between gap-3 p-4">
						<div className="flex min-w-0 items-center gap-3">
							<span className={cn("flex h-9 w-9 shrink-0 items-center justify-center border", config.regras.palavras.ativo ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground")}>
								<Ban className="h-4 w-4" />
							</span>
							<div className="min-w-0">
								<h3 className="font-bold tracking-tight">Palavras bloqueadas</h3>
								<p className="text-xs text-muted-foreground">
									{config.regras.palavras.lista.length} palavras · {config.regras.palavras.regex_patterns?.length || 0} regex. Bloqueie termos e variações em um só lugar.
								</p>
							</div>
						</div>
						<Switch checked={config.regras.palavras.ativo} onCheckedChange={(v) => setRegra("palavras", { ativo: v })} />
					</div>
					{config.regras.palavras.ativo && (
						<div className="grid grid-cols-1 gap-6 border-t border-border p-4 lg:grid-cols-[minmax(0,1fr)_360px]">
							<div className="min-w-0 space-y-5">
								<div className="space-y-3">
								<div>
									<h4 className="text-sm font-semibold">Palavras e frases</h4>
									<p className="text-xs text-muted-foreground">Palavras inteiras, sem diferenciar maiúsculas ou acentos.</p>
								</div>
								<div className="flex flex-col gap-2 sm:flex-row">
									<Input
										value={novaPalavra}
										onChange={(e) => setNovaPalavra(e.target.value)}
										onKeyDown={(e) => {
											if (e.key === "Enter") {
												e.preventDefault();
												adicionarPalavra();
											}
										}}
										placeholder="Digite uma palavra ou frase e aperte Enter"
										className="h-10"
									/>
									<Button type="button" className="h-10" onClick={adicionarPalavra}>
										<Plus className="mr-1 h-4 w-4" /> Adicionar
									</Button>
								</div>
								{config.regras.palavras.lista.length === 0 ? (
									<p className="border border-dashed border-forte p-6 text-center text-sm text-muted-foreground">
										Nenhuma palavra bloqueada ainda.
									</p>
								) : (
									<div className="divide-y divide-border border border-border">
										{config.regras.palavras.lista.map((p, i) => (
											<div key={p.palavra} className="flex flex-wrap items-center gap-3 bg-background px-3 py-2">
												<span className="min-w-0 flex-1 truncate font-mono text-sm">{p.palavra}</span>
												<SelectSimples
													valor={p.punicao ?? ""}
													onChange={(v) => {
														const lista = [...config.regras.palavras.lista];
														lista[i] = { ...p, punicao: (v || null) as Punicao | null };
														setRegra("palavras", { lista });
													}}
													className="h-8 w-auto gap-2 text-xs"
													rotulo="Punição desta palavra"
													opcoes={[{ valor: "", label: "Punição padrão" }, ...PUNICOES.map((o) => ({ valor: o.id, label: o.label }))]}
												/>
												<button
													type="button"
													onClick={() => setRegra("palavras", { lista: config.regras.palavras.lista.filter((_, j) => j !== i) })}
													className="p-1 text-muted-foreground hover:text-destructive"
													aria-label={`Remover ${p.palavra}`}
												>
													<Trash2 className="h-4 w-4" />
												</button>
											</div>
										))}
									</div>
								)}
								</div>
								<RegexModeracaoEditor padroes={config.regras.palavras.regex_patterns || []} onChange={(regex_patterns) => setRegra("palavras", { regex_patterns })} />
							</div>
							<div className="min-w-0 space-y-3">
								<span className="rotulo block text-muted-foreground">Padrão das palavras e regex</span>
								<p className="text-xs leading-relaxed text-muted-foreground">As regex seguem a punição, os avisos e as exceções abaixo.</p>
								{comuns("palavras")}
							</div>
						</div>
					)}
				</section>
			</Section>

			<UnsavedChangesAlert
				show={alterado}
				loading={salvando}
				onSave={salvar}
				onDiscard={() => setConfig(original)}
			/>
		</div>
	);
}
