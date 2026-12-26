"use client";

import { MessageSquareText, Mic, Settings2, Users, Volume2 } from "lucide-react";
import { Campo, GlassPanel, Section, SettingRow, StatusPill } from "@/components/dash-ui";
import { BotaoPublicar, CanalUnico, ListaCargos, PaginaConfig } from "@/components/PaginaConfig";
import { SeletorTempo, duracao } from "@/components/SeletorTempo";
import type { CanalOpcao, CargoOpcao } from "@/components/seletores";
import { EditorMensagem } from "@/components/v2/EditorMensagem";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/hooks/use-auth";
import { useConfig } from "@/hooks/use-config";
import { api } from "@/lib/api";
import type { MensagemDef, V2 } from "@/lib/types-v2";

type Config = {
	ativo: boolean;
	cooldown_minutos: number;
	canal_voz: string;
	remover_ensurdecido: boolean;
	avisar_dm: boolean;
	cargos_permitidos: string[];
	cargos_bloqueados: string[];
	canal_logs: string;
	painel: { canal: string; mensagem: V2[] | null };
};
type Resposta = {
	sucesso: boolean;
	erro?: string;
	config: Config;
	painel_publicado: boolean;
	mensagem: MensagemDef;
	cargos: CargoOpcao[];
	canais: CanalOpcao[];
	previa: { cor: string; bot_nome: string; bot_avatar: string | null };
};

const VOZ = 2;
const ATALHOS = [
	{ label: "5 min", valor: 5 },
	{ label: "10 min", valor: 10 },
	{ label: "30 min", valor: 30 },
	{ label: "1 hora", valor: 60 },
	{ label: "1 dia", valor: 1440 },
	{ label: "Sem espera", valor: 0 },
];

export default function UnmutePage() {
	const { can } = useAuth();
	const podeEditar = can("unmute");
	const estado = useConfig<Config, Resposta>("/api/unmute/config", "O unmute já usa a nova configuração.");
	const { dados, config, original, set, alterado, acao, ocupado, recarregar } = estado;
	const mudarMensagem = (mensagem: V2[] | null) => config && set({ painel: { ...config.painel, mensagem } });

	return (
		<PaginaConfig
			estado={estado}
			podeEditar={podeEditar}
			cabecalho={{
				eyebrow: "Canais e calls",
				title: "Unmute",
				description: "Quem foi mutado no servidor tira o próprio mute por um botão ou entrando em uma call.",
				icon: Mic,
				actions: original ? <StatusPill active={original.ativo} activeLabel="Sistema ativo" inactiveLabel="Sistema desligado" /> : undefined,
			}}
		>
			{dados && config && original && (
				<>
					<div className="grid items-start gap-6 lg:grid-cols-2">
						<Section label="Sistema">
							<GlassPanel title="Funcionamento" icon={Settings2} bodyClassName="space-y-3">
								<SettingRow label="Ativar sistema" description="Liga o botão e a call de unmute.">
									<Switch disabled={!podeEditar} checked={config.ativo} onCheckedChange={(ativo) => set({ ativo })} />
								</SettingRow>
								<Campo
									caixa
									label="Tempo de espera"
									ajuda={config.cooldown_minutos ? `Cada pessoa pode usar uma vez a cada ${duracao(config.cooldown_minutos)}.` : "Cada pessoa pode usar quantas vezes quiser."}
								>
									<SeletorTempo minutos={config.cooldown_minutos} onChange={(cooldown_minutos) => set({ cooldown_minutos })} atalhos={ATALHOS} desabilitado={!podeEditar} />
								</Campo>
								<SettingRow label="Tirar também o ensurdecer" description="Se a pessoa foi ensurdecida pela staff, ela volta a ouvir.">
									<Switch disabled={!podeEditar} checked={config.remover_ensurdecido} onCheckedChange={(remover_ensurdecido) => set({ remover_ensurdecido })} />
								</SettingRow>
								<Campo caixa label="Canal de logs" ajuda="Avisa sempre que alguém usa o unmute.">
									<CanalUnico canais={dados.canais} valor={config.canal_logs} onChange={(canal_logs) => set({ canal_logs })} placeholder="Sem logs" disabled={!podeEditar} />
								</Campo>
							</GlassPanel>
						</Section>

						<div className="space-y-6">
							<Section label="Call">
								<GlassPanel title="Call de unmute" description="A pessoa entra, o bot tira o mute e desconecta ela da call." icon={Volume2} bodyClassName="space-y-3">
									<Campo caixa label="Canal de voz" ajuda="Quem não está mutado ou ainda está na espera também é desconectado.">
										<CanalUnico
											canais={dados.canais.filter((c) => c.tipo === VOZ)}
											valor={config.canal_voz}
											onChange={(canal_voz) => set({ canal_voz })}
											placeholder="Sem call de unmute"
											disabled={!podeEditar}
										/>
									</Campo>
									<SettingRow label="Avisar por DM" description="Conta se o mute saiu ou quanto falta para usar de novo.">
										<Switch disabled={!podeEditar} checked={config.avisar_dm} onCheckedChange={(avisar_dm) => set({ avisar_dm })} />
									</SettingRow>
								</GlassPanel>
							</Section>
							<Section label="Cargos">
								<GlassPanel title="Quem pode usar" icon={Users} bodyClassName="space-y-3">
									<Campo caixa label="Cargos permitidos">
										<ListaCargos cargos={dados.cargos} valor={config.cargos_permitidos} onChange={(cargos_permitidos) => set({ cargos_permitidos })} vazio="Todo mundo pode usar." disabled={!podeEditar} />
									</Campo>
									<Campo caixa label="Cargos bloqueados" ajuda="Não usam nem se tiverem um cargo permitido.">
										<ListaCargos cargos={dados.cargos} valor={config.cargos_bloqueados} onChange={(cargos_bloqueados) => set({ cargos_bloqueados })} vazio="Nenhum cargo bloqueado." disabled={!podeEditar} />
									</Campo>
								</GlassPanel>
							</Section>
						</div>
					</div>

					<Section label="Mensagem">
						<GlassPanel
							title="Mensagem com o botão"
							description="Vai em um canal de texto ou no chat de um canal de voz. Para o botão funcionar, a pessoa precisa estar em alguma call: é uma regra do Discord."
							icon={MessageSquareText}
							bodyClassName="space-y-4"
						>
							<div className="flex flex-wrap items-center gap-3">
								<div className="min-w-[220px] flex-1">
									<CanalUnico
										canais={dados.canais}
										valor={config.painel.canal}
										onChange={(canal) => set({ painel: { ...config.painel, canal } })}
										placeholder="Canal da mensagem"
										disabled={!podeEditar}
									/>
								</div>
								<BotaoPublicar
									nome="mensagem"
									publicado={dados.painel_publicado}
									alterado={alterado}
									temCanal={!!original.painel.canal}
									ocupado={ocupado === "painel"}
									disabled={!podeEditar}
									onClick={() => acao("painel", () => api.post("/api/unmute/painel", {}).then(() => recarregar(true)), dados.painel_publicado ? "Mensagem atualizada!" : "Mensagem publicada!")}
								/>
							</div>
							<EditorMensagem
								def={dados.mensagem}
								value={config.painel.mensagem}
								onChange={mudarMensagem}
								onRestaurar={() => mudarMensagem(null)}
								disabled={!podeEditar}
								cor={dados.previa.cor}
								botName={dados.previa.bot_nome}
								botAvatar={dados.previa.bot_avatar}
							/>
						</GlassPanel>
					</Section>
				</>
			)}
		</PaginaConfig>
	);
}
