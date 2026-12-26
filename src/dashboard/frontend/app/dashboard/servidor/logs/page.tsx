"use client";

import { AlertTriangle, FileText, Wand2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Carregando, EmptyState } from "@/components/dash-ui";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { UnsavedChangesAlert } from "@/components/UnsavedChangesAlert";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { AutoSetupDialog, type CanalServidor } from "./AutoSetupDialog";
import { TODAS_CHAVES } from "./eventos";
import { type CanalLog, ListaLogs, type MapaLogs } from "./ListaLogs";

type ConfigApi = Record<string, Record<string, { ativo?: boolean; channelID?: string }> | undefined>;

const paraMapa = (config: ConfigApi): MapaLogs =>
	Object.fromEntries(
		TODAS_CHAVES.map((chave) => {
			const [cat, ev] = chave.split(".");
			const x = config?.[cat]?.[ev];
			return [chave, (x?.ativo && x.channelID) || ""];
		})
	);

const paraApi = (mapa: MapaLogs) => {
	const config: ConfigApi = {};
	for (const chave of TODAS_CHAVES) {
		const [cat, ev] = chave.split(".");
		config[cat] = { ...config[cat], [ev]: { ativo: !!mapa[chave], channelID: mapa[chave] } };
	}
	return config;
};

export default function LogsPage() {
	const [salvo, setSalvo] = useState<MapaLogs | null>(null);
	const [mapa, setMapa] = useState<MapaLogs>({});
	const [canais, setCanais] = useState<CanalLog[]>([]);
	const [todosCanais, setTodosCanais] = useState<CanalServidor[]>([]);
	const [falhou, setFalhou] = useState(false);
	const [setupAberto, setSetupAberto] = useState(false);

	const carregar = useCallback(async () => {
		setFalhou(false);
		try {
			const [config, logs, servidor] = await Promise.all([api.get("/api/logs/config"), api.get("/api/logs/channels"), api.get("/api/server/channels").catch(() => null)]);
			const novo = paraMapa(config);
			setMapa(novo);
			setSalvo(novo);
			setCanais(logs.canais);
			setTodosCanais(servidor?.canais || []);
		} catch {
			setFalhou(true);
		}
	}, []);

	useEffect(() => {
		carregar();
	}, [carregar]);

	const mudou = !!salvo && TODAS_CHAVES.some((c) => salvo[c] !== mapa[c]);
	const salvar = async () => {
		try {
			await api.put("/api/logs/config", paraApi(mapa));
			setSalvo(mapa);
		} catch (erro) {
			toast.error("Não deu para salvar os logs. Tente de novo.");
			throw erro;
		}
	};

	return (
		<div className={cn("space-y-6 p-4 md:p-6", mudou && "pb-32 md:pb-28")}>
			<UnsavedChangesAlert show={mudou} onSave={salvar} onDiscard={() => salvo && setMapa(salvo)} />
			<PageHeader
				eyebrow="Moderação"
				title="Logs"
				description="Escolha o que o bot registra e em qual canal."
				icon={FileText}
				actions={
					<Button variant="outline" onClick={() => setSetupAberto(true)} disabled={!salvo}>
						<Wand2 className="mr-2 h-4 w-4" />
						Criar canais prontos
					</Button>
				}
			/>
			<AutoSetupDialog open={setupAberto} onOpenChange={setSetupAberto} canais={todosCanais} hasUnsavedChanges={mudou} onDone={carregar} />

			{falhou && !salvo ? (
				<EmptyState icon={AlertTriangle} title="Não deu para carregar os logs" description="Confira se o bot está ligado e tente de novo." action={<Button onClick={carregar}>Tentar de novo</Button>} />
			) : !salvo ? (
				<Carregando />
			) : (
				<ListaLogs mapa={mapa} canais={canais} onMudar={(chaves, canal) => setMapa((m) => ({ ...m, ...Object.fromEntries(chaves.map((c) => [c, canal])) }))} />
			)}
		</div>
	);
}
