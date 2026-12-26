"use client";

import { Loader2, RefreshCw, Sparkles } from "lucide-react";
import { useState } from "react";
import { GlassPanel, SettingRow } from "@/components/dash-ui";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { definirAtualizacao, useAtualizacao, type Atualizacao } from "@/hooks/use-atualizacao";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { DialogAtualizacao } from "./DialogAtualizacao";

function situacao(dados: Atualizacao) {
	if (dados.nova) return `Já saiu a versão ${dados.nova.versao}.`;
	if (dados.erro) return "Não consegui consultar o GitHub agora. O bot tenta de novo sozinho.";
	if (!dados.verificadoEm) return "Ainda não verifiquei se há versão nova.";
	const quando = new Date(dados.verificadoEm).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
	return `Nenhuma versão nova. Verificado em ${quando}.`;
}

export function PainelAtualizacao() {
	const dados = useAtualizacao();
	const [aberto, setAberto] = useState(false);
	const [ocupado, setOcupado] = useState(false);
	if (!dados) return null;

	const enviar = async (pedido: () => Promise<Atualizacao>, ok?: string) => {
		setOcupado(true);
		try {
			definirAtualizacao(await pedido());
			if (ok) toast({ title: ok });
		} catch (e) {
			toast({ title: "Não deu certo", description: e instanceof Error ? e.message : undefined, variant: "destructive" });
		} finally {
			setOcupado(false);
		}
	};

	return (
		<GlassPanel title="Atualizações" description="O bot procura versão nova sozinho e avisa você" icon={Sparkles} bodyClassName="space-y-3">
			<SettingRow label={`Versão ${dados.atual}`} description={situacao(dados)}>
				{dados.nova ? (
					<Button size="sm" onClick={() => setAberto(true)}>
						Ver novidades
					</Button>
				) : (
					<Button size="sm" variant="outline" disabled={ocupado} onClick={() => enviar(() => api.post("/api/bot/atualizacao/verificar", {}))}>
						{ocupado ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
						Verificar
					</Button>
				)}
			</SettingRow>
			<SettingRow label="Avisar por DM" description="Os donos do bot recebem uma mensagem por dia enquanto houver versão nova. Salva na hora.">
				<Switch
					checked={dados.dm}
					disabled={ocupado}
					onCheckedChange={(dm) => enviar(() => api.put("/api/bot/atualizacao", { dm }), dm ? "Aviso por DM ligado" : "Aviso por DM desligado")}
				/>
			</SettingRow>
			{dados.nova && <DialogAtualizacao nova={dados.nova} atual={dados.atual} aberto={aberto} onOpenChange={setAberto} />}
		</GlassPanel>
	);
}
