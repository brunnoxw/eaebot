"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Bell, Hash, Inbox, Layers, MousePointerClick, Shield, SlidersHorizontal, Users } from "lucide-react";
import { CampoNumero } from "@/components/CampoNumero";
import { confirmar } from "@/components/Confirmar";
import { PageHeader } from "@/components/PageHeader";
import { SeletorCor } from "@/components/SeletorCor";
import { SelectSimples } from "@/components/SelectSimples";
import { SeletorHora } from "@/components/SeletorHora";
import { SeletorTempo } from "@/components/SeletorTempo";
import { UnsavedChangesAlert } from "@/components/UnsavedChangesAlert";
import { Campo, Carregando, EmptyState, FotoUsuario, GlassPanel, Section, SettingRow, StatTile, StatusPill } from "@/components/dash-ui";
import { CanalOpcao, CargoOpcao, ChannelPicker, RolePicker } from "@/components/seletores";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";

const CARGOS = [
	{ id: "1", nome: "Administrador", cor: "#ed4245" },
	{ id: "2", nome: "Moderador", cor: "#5865f2" },
] as CargoOpcao[];
const CANAIS = [
	{ id: "1", nome: "geral" },
	{ id: "2", nome: "logs" },
] as CanalOpcao[];

export default function ComponentesPage() {
	const { toast } = useToast();
	const [ligado, setLigado] = useState(true);
	const [numero, setNumero] = useState(5);
	const [cor, setCor] = useState("");
	const [tempo, setTempo] = useState(60);
	const [hora, setHora] = useState("18:30");
	const [opcao, setOpcao] = useState("");
	const [cargos, setCargos] = useState<string[]>(["2"]);
	const [canais, setCanais] = useState<string[]>([]);
	const [barra, setBarra] = useState(false);

	return (
		<main className="space-y-6 p-4 md:p-6">
			<PageHeader
				eyebrow="Desenvolvimento"
				title="Componentes"
				description="As peças usadas em todas as páginas do painel"
				icon={Layers}
				actions={
					<Button asChild variant="outline" size="sm">
						<Link href="/dashboard">
							<ArrowLeft className="mr-2 h-4 w-4" />
							Painel
						</Link>
					</Button>
				}
			/>

			<Section label="Números">
				<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
					<StatTile icon={Users} label="Padrão" value="128" />
					<StatTile icon={Bell} label="Aviso" value="12" tone="amber" />
					<StatTile icon={Shield} label="Perigo" value="3" tone="destructive" />
					<StatTile icon={Hash} label="Neutro" value="0" tone="muted" />
				</div>
			</Section>

			<div className="grid items-start gap-6 lg:grid-cols-2">
				<GlassPanel title="Formulário" description="Campo, Input, SelectSimples, CampoNumero, SeletorTempo, SeletorCor" icon={SlidersHorizontal} bodyClassName="space-y-5">
					<Campo label="Texto" ajuda="A ajuda explica o efeito do campo">
						<Input placeholder="Digite algo" />
					</Campo>
					<Campo label="Texto longo">
						<Textarea rows={2} placeholder="Digite algo" />
					</Campo>
					<div className="grid gap-4 sm:grid-cols-2">
						<Campo label="Escolha">
							<SelectSimples
								valor={opcao}
								onChange={setOpcao}
								rotulo="Escolha"
								opcoes={[
									{ valor: "", label: "Nenhum" },
									{ valor: "a", label: "Opção A" },
								]}
							/>
						</Campo>
						<Campo label="Número">
							<CampoNumero valor={numero} min={1} max={60} onChange={setNumero} sufixo="min" />
						</Campo>
					</div>
					<Campo label="Tempo">
						<SeletorTempo minutos={tempo} onChange={setTempo} />
						<SeletorHora valor={hora} onChange={setHora} className="max-w-[9rem]" />
					</Campo>
					<Campo label="Cor">
						<SeletorCor value={cor} padrao="#FFFFFF" onChange={setCor} />
					</Campo>
					<Campo label="Cargos">
						<RolePicker placeholder="Escolher cargos" cargos={CARGOS} selecionados={cargos} onChange={setCargos} />
					</Campo>
					<Campo label="Canais">
						<ChannelPicker placeholder="Escolher canais" canais={CANAIS} selecionados={canais} onChange={setCanais} />
					</Campo>
				</GlassPanel>

				<div className="space-y-6">
					<GlassPanel title="Ações" description="Button, confirmar, toast" icon={MousePointerClick} bodyClassName="space-y-4">
						<div className="flex flex-wrap gap-2">
							<Button onClick={() => toast({ title: "Salvo!", description: "Aviso de sucesso." })}>Principal</Button>
							<Button variant="outline" onClick={() => setBarra(true)}>
								Barra de salvar
							</Button>
							<Button variant="ghost" onClick={() => toast({ title: "Algo deu errado", variant: "destructive" })}>
								Aviso de erro
							</Button>
							<Button
								variant="destructive"
								onClick={() => confirmar({ titulo: "Excluir o item?", descricao: "Não dá para desfazer.", acao: "Excluir", perigo: true })}
							>
								Perigo
							</Button>
						</div>
						<SettingRow label="Opção" description="SettingRow com Switch">
							<Switch checked={ligado} onCheckedChange={setLigado} aria-label="Opção" />
						</SettingRow>
						<div className="flex flex-wrap items-center gap-2">
							<StatusPill active={ligado} />
							<Badge>Selo</Badge>
							<Badge variant="outline">Contorno</Badge>
							<FotoUsuario />
						</div>
					</GlassPanel>

					<GlassPanel title="Abas e estados" description="Tabs, EmptyState, Carregando" icon={Inbox}>
						<Tabs defaultValue="vazio">
							<TabsList>
								<TabsTrigger value="vazio">Vazio</TabsTrigger>
								<TabsTrigger value="carregando">Carregando</TabsTrigger>
							</TabsList>
							<TabsContent value="vazio">
								<EmptyState icon={Inbox} title="Nada por aqui" description="Diga o que fazer para o conteúdo aparecer." />
							</TabsContent>
							<TabsContent value="carregando">
								<Carregando className="min-h-0 py-10" texto="Carregando…" />
							</TabsContent>
						</Tabs>
					</GlassPanel>
				</div>
			</div>

			<UnsavedChangesAlert show={barra} onSave={() => setBarra(false)} onDiscard={() => setBarra(false)} />
		</main>
	);
}
