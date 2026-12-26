"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCheck, Layers, ShieldCheck, Users } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, GlassPanel, Section, SettingRow, StatTile, StatusPill, Carregando } from "@/components/dash-ui";
import { RoleChip, RolePicker, type CargoOpcao } from "@/components/seletores";
import { UserChip, UserPicker, type UsuarioOpcao } from "@/components/UserPicker";
import { UnsavedChangesAlert } from "@/components/UnsavedChangesAlert";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

interface Config {
	ativo: boolean;
	usuarios: string[];
	cargos: string[];
	sistemas: string[];
}

interface Sistema {
	key: string;
	label: string;
	desc: string;
}

interface Resposta {
	sucesso: boolean;
	erro?: string;
	config: Config;
	sistemas: Sistema[];
	usuarios: UsuarioOpcao[];
	cargos: CargoOpcao[];
}

export default function WhitelistGlobalPage() {
	const { toast } = useToast();
	const [carregando, setCarregando] = useState(true);
	const [salvando, setSalvando] = useState(false);
	const [dados, setDados] = useState<Resposta | null>(null);
	const [config, setConfig] = useState<Config | null>(null);
	const [original, setOriginal] = useState<Config | null>(null);
	const [conhecidos, setConhecidos] = useState<UsuarioOpcao[]>([]);

	const aplicar = (res: Resposta) => {
		setDados(res);
		setConfig(res.config);
		setOriginal(res.config);
		setConhecidos(res.usuarios || []);
	};

	useEffect(() => {
		api
			.get("/api/whitelist-global/config")
			.then((res: Resposta) => {
				if (!res?.sucesso) throw new Error(res?.erro || "Falha ao carregar");
				aplicar(res);
			})
			.catch((e: any) => toast({ title: "Erro ao carregar", description: e?.message, variant: "destructive" }))
			.finally(() => setCarregando(false));
	}, []);

	const cargoPorId = useMemo(() => new Map((dados?.cargos || []).map((c) => [c.id, c])), [dados]);

	const cabecalho = (ativo?: boolean) => (
		<PageHeader
			eyebrow="Proteção"
			title="Whitelist Global"
			description="Quem estiver aqui passa livre por todos os sistemas marcados de uma vez, sem cadastrar sistema por sistema."
			icon={ShieldCheck}
			actions={
				ativo === undefined ? undefined : (
					<StatusPill active={ativo} activeLabel="Whitelist Global ativa" inactiveLabel="Whitelist Global desligada" />
				)
			}
		/>
	);

	if (carregando || !config || !original || !dados) {
		return (
			<div className="space-y-6 p-4 md:p-6">
				{cabecalho()}
				{carregando ? <Carregando /> : <EmptyState icon={AlertTriangle} title="Não consegui carregar" description="Recarregue a página para tentar de novo." />}
			</div>
		);
	}

	const alterado = JSON.stringify(config) !== JSON.stringify(original);
	const set = (p: Partial<Config>) => setConfig((c) => (c ? { ...c, ...p } : c));
	const todos = config.sistemas.length === dados.sistemas.length;
	const alternarSistema = (key: string, ligado: boolean) =>
		set({ sistemas: ligado ? config.sistemas.filter((s) => s !== key).concat(key) : config.sistemas.filter((s) => s !== key) });

	const salvar = async () => {
		try {
			setSalvando(true);
			const res = await api.put("/api/whitelist-global/config", config);
			if (!res?.sucesso) throw new Error(res?.erro || "Falha ao salvar");
			aplicar(res);
			toast({ title: "Salvo!", description: "Todos os sistemas já estão usando a nova Whitelist Global." });
		} catch (e: any) {
			toast({ title: "Erro ao salvar", description: e?.message, variant: "destructive" });
		} finally {
			setSalvando(false);
		}
	};

	return (
		<div className={cn("relative space-y-6 p-4 md:p-6", alterado && "pb-24")}>
			{cabecalho(original.ativo)}
			<UnsavedChangesAlert show={alterado} onSave={salvar} onDiscard={() => setConfig(original)} loading={salvando} />

			<div className="flex items-start gap-3 border border-forte bg-card px-4 py-3 text-sm">
				<AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
				<p className="text-muted-foreground">
					Quem está aqui <span className="font-semibold text-foreground">não é punido</span> pelos sistemas marcados
					(Anti-Nuke, Ações em Massa, Proteção de Cargos...). Coloque só pessoas de total confiança. As whitelists de
					cada sistema continuam valendo junto com esta.
				</p>
			</div>

			<div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
				<StatTile icon={Users} label="Usuários" value={original.usuarios.length} />
				<StatTile icon={ShieldCheck} label="Cargos" value={original.cargos.length} />
				<StatTile icon={Layers} label="Sistemas cobertos" value={`${original.sistemas.length}/${dados.sistemas.length}`} />
			</div>

			<Section label="Geral">
				<SettingRow className="bg-card" label="Ativar a Whitelist Global" description="Desligada, cada sistema volta a usar só a própria whitelist.">
					<Switch checked={config.ativo} onCheckedChange={(v) => set({ ativo: v })} />
				</SettingRow>
			</Section>

			<Section label="Quem passa livre">
				<div className="grid gap-6 lg:grid-cols-2">
					<GlassPanel title="Usuários" description="Livres em todos os sistemas marcados." icon={Users} bodyClassName="space-y-3">
						<UserPicker
							buscarUrl="/api/whitelist-global/usuarios"
							selecionados={config.usuarios}
							conhecidos={conhecidos}
							placeholder="Adicionar usuário"
							onChange={(ids, marcados) => {
								setConhecidos((atual) => [...atual.filter((u) => !ids.includes(u.id)), ...marcados]);
								set({ usuarios: ids });
							}}
						/>
						{config.usuarios.length === 0 ? (
							<p className="text-sm text-muted-foreground">Nenhum usuário.</p>
						) : (
							<div className="flex flex-wrap gap-1.5">
								{config.usuarios.map((id) => (
									<UserChip
										key={id}
										usuario={conhecidos.find((u) => u.id === id) || { id, nome: id, avatar: null, bot: false, noServidor: false }}
										onRemove={() => set({ usuarios: config.usuarios.filter((u) => u !== id) })}
									/>
								))}
							</div>
						)}
					</GlassPanel>
					<GlassPanel title="Cargos" description="Quem tiver um desses cargos fica livre." icon={ShieldCheck} bodyClassName="space-y-3">
						<RolePicker
							cargos={dados.cargos}
							paraDar={false}
							selecionados={config.cargos}
							onChange={(ids) => set({ cargos: ids })}
							placeholder="Adicionar cargo"
						/>
						{config.cargos.length === 0 ? (
							<p className="text-sm text-muted-foreground">Nenhum cargo.</p>
						) : (
							<div className="flex flex-wrap gap-1.5">
								{config.cargos.map((id) => (
									<RoleChip
										key={id}
										cargo={cargoPorId.get(id) || { id, nome: "Cargo apagado", cor: "#000000" }}
										onRemove={() => set({ cargos: config.cargos.filter((c) => c !== id) })}
									/>
								))}
							</div>
						)}
					</GlassPanel>
				</div>
			</Section>

			<Section label="Onde vale">
				<GlassPanel
					title="Sistemas"
					description="Marcar todos também cobre os sistemas que forem criados depois."
					icon={Layers}
					bodyClassName="divide-y divide-border p-0"
					action={
						<Button
							variant="outline"
							size="sm"
							onClick={() => set({ sistemas: todos ? [] : dados.sistemas.map((s) => s.key) })}
						>
							<CheckCheck className="mr-2 h-4 w-4" />
							{todos ? "Desmarcar todos" : "Marcar todos"}
						</Button>
					}
				>
					{dados.sistemas.map((s) => (
						<SettingRow key={s.key} label={s.label} description={s.desc} className="border-0 bg-transparent px-5">
							<Switch checked={config.sistemas.includes(s.key)} onCheckedChange={(v) => alternarSistema(s.key, v)} />
						</SettingRow>
					))}
				</GlassPanel>
			</Section>
		</div>
	);
}
