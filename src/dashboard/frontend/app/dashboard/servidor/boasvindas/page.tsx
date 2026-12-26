"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, DoorOpen, ImageIcon, Loader2, LogIn, LogOut, Mail, MessageSquareText, Send, Settings2 } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Abas, EmptyState, GlassPanel, Section, SettingRow, StatTile, StatusPill, Campo, Carregando } from "@/components/dash-ui";
import { ChannelPicker, type CanalOpcao } from "@/components/seletores";
import { UnsavedChangesAlert } from "@/components/UnsavedChangesAlert";
import { CampoNumero } from "@/components/CampoNumero";
import { Deslizante, EditorCard, Elemento, Escolha, usePreviaCard, type VisualComum } from "@/components/EditorCard";
import { EditorMensagem } from "@/components/v2/EditorMensagem";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import type { MensagemDef, V2 } from "@/lib/types-v2";
import { cn } from "@/lib/utils";

type Card = VisualComum & {
	layout: "esquerda" | "centro" | "direita";
	formato: "padrao" | "faixa" | "alto";
	fundo_tipo: "cor" | "imagem" | "avatar";
	moldura: "linha" | "neon" | "nenhuma";
	avatar_tamanho: number;
	avatar_anel: boolean;
	titulo: string;
	subtitulo: string;
	selo: string;
};
type Config = {
	ignorar_bots: boolean;
	entrada: { ativo: boolean; canal: string; mensagem: V2[] | null; apagar_apos: number; card: Card };
	dm: { ativo: boolean; mensagem: V2[] | null };
	saida: { ativo: boolean; canal: string; mensagem: V2[] | null; card: Card };
};
type Resposta = {
	sucesso: boolean;
	erro?: string;
	config: Config;
	estatisticas: { entradas: number; saidas: number };
	mensagens: Record<"entrada" | "dm" | "saida", MensagemDef>;
	canais: CanalOpcao[];
	previa: { cor: string; bot_nome: string; bot_avatar: string | null };
};
type Aba = "entrada" | "dm" | "saida";

const ABAS: { id: Aba; label: string; icone: typeof LogIn }[] = [
	{ id: "entrada", label: "Entrada", icone: LogIn },
	{ id: "dm", label: "DM", icone: Mail },
	{ id: "saida", label: "Saída", icone: LogOut },
];

export default function BoasVindasPage() {
	const { toast } = useToast();
	const { can } = useAuth();
	const podeEditar = can("boasvindas");
	const [dados, setDados] = useState<Resposta | null>(null);
	const [config, setConfig] = useState<Config | null>(null);
	const [original, setOriginal] = useState<Config | null>(null);
	const [carregando, setCarregando] = useState(true);
	const [salvando, setSalvando] = useState(false);
	const [testando, setTestando] = useState(false);
	const [aba, setAba] = useState<Aba>("entrada");

	const aplicar = (r: Resposta) => {
		setDados(r);
		setConfig(r.config);
		setOriginal(r.config);
	};

	useEffect(() => {
		api
			.get("/api/boasvindas/config")
			.then((r: Resposta) => {
				if (!r?.sucesso) throw new Error(r?.erro);
				aplicar(r);
			})
			.catch((e: any) => toast({ title: "Erro ao carregar", description: e?.message, variant: "destructive" }))
			.finally(() => setCarregando(false));
	}, []);

	const cardAtual = config && aba !== "dm" && config[aba].card.ativo ? config[aba].card : null;
	const previa = usePreviaCard("/api/boasvindas/card", cardAtual && { tipo: aba, card: cardAtual }, aba);

	const cabecalho = (ativo?: boolean) => (
		<PageHeader
			eyebrow="Membros"
			title="Boas-vindas & Adeus"
			description="Mensagem no canal com card personalizado, DM para quem entrou e aviso de saída. Tudo com placeholders e emojis."
			icon={DoorOpen}
			actions={ativo === undefined ? undefined : <StatusPill active={ativo} activeLabel="Ativo" inactiveLabel="Desligado" />}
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
	const setParte = <K extends Aba>(k: K, p: Partial<Config[K]>) => setConfig((c) => (c ? { ...c, [k]: { ...c[k], ...p } } : c));
	const setCard = (k: "entrada" | "saida", p: Partial<Card>) => setParte(k, { card: { ...config[k].card, ...p } } as any);

	const salvar = async () => {
		try {
			setSalvando(true);
			const r = await api.put("/api/boasvindas/config", config);
			if (!r?.sucesso) throw new Error(r?.erro);
			aplicar(r);
			toast({ title: "Salvo!", description: "As mensagens já estão valendo." });
		} catch (e: any) {
			toast({ title: "Erro ao salvar", description: e?.message, variant: "destructive" });
		} finally {
			setSalvando(false);
		}
	};

	const testar = async () => {
		if (alterado) return toast({ title: "Salve antes de testar" });
		try {
			setTestando(true);
			await api.post("/api/boasvindas/testar", { tipo: aba });
			toast({ title: "Teste enviado!", description: aba === "dm" ? "Confira sua DM." : "Confira o canal configurado." });
		} catch (e: any) {
			toast({ title: "Erro no teste", description: e?.message, variant: "destructive" });
		} finally {
			setTestando(false);
		}
	};

	const parte = config[aba];
	const def = dados.mensagens[aba];
	const ativoGeral = original.entrada.ativo || original.dm.ativo || original.saida.ativo;

	return (
		<div className={cn("relative space-y-6 p-4 md:p-6", alterado && "pb-24")}>
			{cabecalho(ativoGeral)}
			{podeEditar && <UnsavedChangesAlert show={alterado} onSave={salvar} onDiscard={() => setConfig(original)} loading={salvando} />}

			<div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
				<StatTile icon={LogIn} label="Boas-vindas enviadas" value={dados.estatisticas.entradas} />
				<StatTile icon={LogOut} label="Saídas avisadas" value={dados.estatisticas.saidas} tone="muted" />
				<StatTile icon={MessageSquareText} label="Mensagens personalizadas" value={(["entrada", "dm", "saida"] as Aba[]).filter((k) => config[k].mensagem).length} />
			</div>

			<Abas className="grid-cols-3" abas={ABAS.map((a) => ({ ...a, ativo: config[a.id].ativo }))} valor={aba} onChange={setAba} />

			<Section label="Configuração">
					<GlassPanel title={def.nome} description={def.descricao} icon={Settings2} bodyClassName="grid gap-3 lg:grid-cols-2">
						<SettingRow label="Ativar" description={aba === "dm" ? "Manda a mensagem no privado de quem entrou." : "Liga o envio desta mensagem."}>
							<Switch disabled={!podeEditar} checked={parte.ativo} onCheckedChange={(v) => setParte(aba, { ativo: v })} />
						</SettingRow>
						{aba !== "dm" && (
							<Campo caixa label="Canal">
								<ChannelPicker
									canais={dados.canais.filter((c) => c.tipo !== 4)}
									multiplo={false}
									selecionados={(parte as Config["entrada"]).canal ? [(parte as Config["entrada"]).canal] : []}
									onChange={(ids) => setParte(aba, { canal: ids[0] || "" } as any)}
									placeholder="Escolher canal"
								/>
							</Campo>
						)}
						{aba === "entrada" && (
							<SettingRow label="Apagar depois de (segundos)" description="0 = nunca apaga.">
								<CampoNumero valor={config.entrada.apagar_apos} min={0} max={86400} disabled={!podeEditar} className="w-28" onChange={(v) => setParte("entrada", { apagar_apos: v })} />
							</SettingRow>
						)}
						<SettingRow label="Ignorar bots" description="Bots que entram/saem não recebem mensagem.">
							<Switch disabled={!podeEditar} checked={config.ignorar_bots} onCheckedChange={(v) => setConfig({ ...config, ignorar_bots: v })} />
						</SettingRow>
						<Button variant="outline" onClick={testar} className="lg:col-span-2 lg:justify-self-start" disabled={testando || !podeEditar}>
							{testando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
							Enviar teste {aba === "dm" ? "na minha DM" : "no canal"}
						</Button>
					</GlassPanel>
			</Section>

			{aba !== "dm" && (
				<Section label="Imagem">
					<GlassPanel title="Card da mensagem" description="Escolha se a mensagem vai com ou sem imagem e deixe a imagem do seu jeito." icon={ImageIcon}>
						<EditorCard
							key={aba}
							visual={config[aba].card}
							onChange={(p) => setCard(aba, p)}
							previa={previa}
							disabled={!podeEditar}
							semImagem="Vai só o texto da mensagem"
							avisoMensagem={parte.mensagem && !JSON.stringify(parte.mensagem).includes("{imagem}") ? "Sua mensagem não tem {imagem}, então o card não aparece. Adicione uma galeria com {imagem} no editor abaixo." : null}
							comFotoDoMembro
							layout={
								<>
									<Escolha label="Posição do avatar" valor={config[aba].card.layout} disabled={!podeEditar} onChange={(layout) => setCard(aba, { layout })} opcoes={[["esquerda", "Esquerda"], ["centro", "Centro"], ["direita", "Direita"]]} />
									<Escolha label="Tamanho da imagem" valor={config[aba].card.formato} disabled={!podeEditar} onChange={(formato) => setCard(aba, { formato })} opcoes={[["faixa", "Faixa fina"], ["padrao", "Padrão"], ["alto", "Alta"]]} />
									<Escolha label="Moldura" valor={config[aba].card.moldura} disabled={!podeEditar} onChange={(moldura) => setCard(aba, { moldura })} opcoes={[["linha", "Linha fina"], ["neon", "Neon"], ["nenhuma", "Nenhuma"]]} />
									<Deslizante label="Tamanho do avatar" valor={config[aba].card.avatar_tamanho} min={0.6} max={1.2} passo={0.05} disabled={!podeEditar} onChange={(avatar_tamanho) => setCard(aba, { avatar_tamanho })} />
								</>
							}
							textos={
								<>
									<Campo label="Título">
										<Input disabled={!podeEditar} value={config[aba].card.titulo} placeholder={aba === "saida" ? "ATÉ LOGO" : "BEM-VINDO(A)"} maxLength={60} onChange={(e) => setCard(aba, { titulo: e.target.value })} />
									</Campo>
									<Campo label="Subtítulo">
										<Input disabled={!podeEditar} value={config[aba].card.subtitulo} placeholder="Vazio = não aparece" maxLength={90} onChange={(e) => setCard(aba, { subtitulo: e.target.value })} />
									</Campo>
									<Campo label="Selo" ajuda="Aceitam {usuario_nome}, {servidor}, {membros} e {membro_numero}.">
										<Input disabled={!podeEditar} value={config[aba].card.selo} placeholder="Vazio = não aparece" maxLength={40} onChange={(e) => setCard(aba, { selo: e.target.value })} />
									</Campo>
								</>
							}
							elementos={<Elemento label="Anel no avatar" valor={config[aba].card.avatar_anel} disabled={!podeEditar} onChange={(avatar_anel) => setCard(aba, { avatar_anel })} />}
						/>
					</GlassPanel>
				</Section>
			)}

			<Section label="Mensagem">
				<GlassPanel bodyClassName="p-4">
					<EditorMensagem
						def={def}
						value={parte.mensagem}
						onChange={(v) => setParte(aba, { mensagem: v } as any)}
						onRestaurar={() => setParte(aba, { mensagem: null } as any)}
						disabled={!podeEditar}
						cor={dados.previa.cor}
						imagemUrl={cardAtual ? previa.imagem : null}
						botName={dados.previa.bot_nome}
						botAvatar={dados.previa.bot_avatar}
					/>
				</GlassPanel>
			</Section>
		</div>
	);
}
