"use client";

import { Gavel, Link2, ShieldCheck, Webhook } from "lucide-react";
import { GlassPanel, Section, SettingRow, Campo } from "@/components/dash-ui";
import { RoleChip, RolePicker, type CargoOpcao } from "@/components/seletores";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

import type { ConfigBans } from "./tipos";

export function AbaSistema({
	bans,
	setBans,
	cargos,
}: {
	bans: ConfigBans;
	setBans: (b: ConfigBans) => void;
	cargos: CargoOpcao[];
}) {
	const cargoPorId = new Map(cargos.map((c) => [c.id, c]));
	const setConfig = (parcial: Partial<ConfigBans["config"]>) => setBans({ ...bans, config: { ...bans.config, ...parcial } });
	const webhookValido = !bans.config.logs.webhook_logs_ban || /^https:\/\/(\w+\.)?discord(app)?\.com\/api\/webhooks\//.test(bans.config.logs.webhook_logs_ban);
	const conviteValido =
		!bans.config.proxy.servidor_proxy_invite || /^https:\/\/discord\.gg\/[a-zA-Z0-9]+$/.test(bans.config.proxy.servidor_proxy_invite);

	return (
		<div className="grid gap-6 lg:grid-cols-2">
			<Section label="Comando de ban">
				<GlassPanel title="Funcionamento" description="O comando !ban e as regras dele." icon={Gavel} bodyClassName="space-y-3">
					<SettingRow label="Ativar sistema de ban" description="Desligado, o comando !ban não funciona.">
						<Switch checked={bans.ativo} onCheckedChange={(v) => setBans({ ...bans, ativo: v })} />
					</SettingRow>
					<SettingRow
						label="Limite infinito"
						description="Quem tem um cargo da aba Limites bane sem limite (o ranking continua contando)."
					>
						<Switch checked={bans.config.limite_infinito} onCheckedChange={(v) => setConfig({ limite_infinito: v })} />
					</SettingRow>
				</GlassPanel>
			</Section>

			<Section label="Anti-ban">
				<GlassPanel
					title="Proteção contra ban"
					description="Membros com o cargo anti-ban só podem ser banidos pelos cargos escolhidos."
					icon={ShieldCheck}
					bodyClassName="space-y-3"
				>
					<Campo caixa label="Cargo anti-ban" ajuda="Quem tiver este cargo fica protegido.">
						<RolePicker
							cargos={cargos}
							multiplo={false}
							paraDar={false}
							selecionados={bans.config.cargo_antiban ? [bans.config.cargo_antiban] : []}
							onChange={(ids) => setConfig({ cargo_antiban: ids[0] || "" })}
							placeholder="Escolher cargo"
						/>
						{bans.config.cargo_antiban && (
							<RoleChip
								cargo={cargoPorId.get(bans.config.cargo_antiban) || { id: bans.config.cargo_antiban, nome: "Cargo apagado", cor: "#000000" }}
								onRemove={() => setConfig({ cargo_antiban: "" })}
							/>
						)}
					</Campo>
					<Campo caixa label="Quem pode banir mesmo assim" ajuda="Cargos que banem membros com anti-ban e dão anti-ban.">
						<RolePicker
							cargos={cargos}
							paraDar={false}
							selecionados={bans.config.cargos_perm_ban_antiban}
							onChange={(ids) => setConfig({ cargos_perm_ban_antiban: ids })}
							placeholder="Adicionar cargo"
						/>
						{bans.config.cargos_perm_ban_antiban.length > 0 && (
							<div className="flex flex-wrap gap-1.5">
								{bans.config.cargos_perm_ban_antiban.map((id) => (
									<RoleChip
										key={id}
										cargo={cargoPorId.get(id) || { id, nome: "Cargo apagado", cor: "#000000" }}
										onRemove={() =>
											setConfig({ cargos_perm_ban_antiban: bans.config.cargos_perm_ban_antiban.filter((c) => c !== id) })
										}
									/>
								))}
							</div>
						)}
					</Campo>
				</GlassPanel>
			</Section>

			<Section label="Integrações">
				<GlassPanel title="Logs por webhook" description="Uma cópia de cada ban num webhook (outro servidor, por exemplo)." icon={Webhook} bodyClassName="space-y-3">
					<SettingRow label="Enviar para o webhook" description="Além do canal de logs normal.">
						<Switch
							checked={bans.config.logs.logs_ativo}
							onCheckedChange={(v) => setConfig({ logs: { ...bans.config.logs, logs_ativo: v } })}
						/>
					</SettingRow>
					{bans.config.logs.logs_ativo && (
						<Campo caixa label="URL do webhook">
							<Input
								placeholder="https://discord.com/api/webhooks/..."
								value={bans.config.logs.webhook_logs_ban}
								onChange={(e) => setConfig({ logs: { ...bans.config.logs, webhook_logs_ban: e.target.value.trim() } })}
							/>
							{!webhookValido && <p className="border-l-2 border-forte pl-3 text-xs">Isso não parece um webhook do Discord.</p>}
						</Campo>
					)}
				</GlassPanel>
			</Section>

			<Section label="Proxy">
				<GlassPanel
					title="Servidor de recurso"
					description="Quem for banido recebe na DM um convite para pedir a revisão do ban."
					icon={Link2}
					bodyClassName="space-y-3"
				>
					<SettingRow label="Mandar convite do proxy" description="Mostra um botão para o servidor de recurso na DM de ban.">
						<Switch
							checked={bans.config.proxy.ativo}
							onCheckedChange={(v) => setConfig({ proxy: { ...bans.config.proxy, ativo: v } })}
						/>
					</SettingRow>
					{bans.config.proxy.ativo && (
						<Campo caixa label="Convite">
							<Input
								placeholder="https://discord.gg/..."
								value={bans.config.proxy.servidor_proxy_invite}
								onChange={(e) => setConfig({ proxy: { ...bans.config.proxy, servidor_proxy_invite: e.target.value.trim() } })}
							/>
							{!conviteValido && <p className="border-l-2 border-forte pl-3 text-xs">Use o formato https://discord.gg/codigo.</p>}
						</Campo>
					)}
				</GlassPanel>
			</Section>
		</div>
	);
}
