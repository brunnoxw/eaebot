"use client";

import { useState, type ReactNode } from "react";
import { Hash, KeyRound, Loader2, Lock, RefreshCw, Trash2, UserX, Users } from "lucide-react";
import { Campo, Carregando, EmptyState, FotoUsuario, GlassPanel, Section, SettingRow } from "@/components/dash-ui";
import {
	ChannelChip,
	ChannelPicker,
	RoleChip,
	RolePicker,
	type CanalOpcao,
	type CargoOpcao,
} from "@/components/seletores";
import { UserChip, UserPicker, type UsuarioOpcao } from "@/components/UserPicker";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useListaPaginada } from "./componentes";
import { quando, usuarioVazio, type ConfigBlacklistCargos, type ConfigBlacklistUsuarios, type Pessoa } from "./tipos";
import { ControlesPagina } from "@/components/Paginacao";

function ListaCargos({
	cargos,
	ids,
	onChange,
	placeholder,
}: {
	cargos: CargoOpcao[];
	ids: string[];
	onChange: (ids: string[]) => void;
	placeholder: string;
}) {
	const porId = new Map(cargos.map((c) => [c.id, c]));
	return (
		<>
			<RolePicker cargos={cargos} paraDar={false} selecionados={ids} onChange={onChange} placeholder={placeholder} />
			{ids.length > 0 && (
				<div className="flex flex-wrap gap-1.5">
					{ids.map((id) => (
						<RoleChip
							key={id}
							cargo={porId.get(id) || { id, nome: "Cargo apagado", cor: "#000000" }}
							onRemove={() => onChange(ids.filter((c) => c !== id))}
						/>
					))}
				</div>
			)}
		</>
	);
}

function ListaUsuarios({
	ids,
	conhecidos,
	setConhecidos,
	onChange,
}: {
	ids: string[];
	conhecidos: UsuarioOpcao[];
	setConhecidos: (u: UsuarioOpcao[]) => void;
	onChange: (ids: string[]) => void;
}) {
	return (
		<>
			<UserPicker
				buscarUrl="/api/bans/usuarios"
				selecionados={ids}
				conhecidos={conhecidos}
				placeholder="Adicionar usuário"
				onChange={(novos, marcados) => {
					setConhecidos([...conhecidos.filter((u) => !novos.includes(u.id)), ...marcados]);
					onChange(novos);
				}}
			/>
			{ids.length > 0 && (
				<div className="flex flex-wrap gap-1.5">
					{ids.map((id) => (
						<UserChip
							key={id}
							usuario={conhecidos.find((u) => u.id === id) || usuarioVazio(id)}
							onRemove={() => onChange(ids.filter((u) => u !== id))}
						/>
					))}
				</div>
			)}
		</>
	);
}

function MembrosNaLista<T extends { _id: string; data: string; membroID: string; membroInfo: Pessoa | null }>({
	url,
	urlRemover,
	titulo,
	descricao,
	detalhe,
	vazio,
	onMudou,
}: {
	url: string;
	urlRemover: string;
	titulo: string;
	descricao: string;
	detalhe: (item: T) => ReactNode;
	vazio: string;
	onMudou: () => void;
}) {
	const { toast } = useToast();
	const { itens, paginacao, carregando, pagina, setPagina, recarregar } = useListaPaginada<T>(url, "membros", 10);
	const [remover, setRemover] = useState<T | null>(null);
	const [removendo, setRemovendo] = useState<string | null>(null);

	const confirmar = async () => {
		if (!remover) return;
		const alvo = remover;
		setRemover(null);
		try {
			setRemovendo(alvo._id);
			const res = await api.delete(`${urlRemover}/${alvo._id}`);
			if (!res?.sucesso) throw new Error(res?.erro || "Falha ao remover");
			toast({ title: "Removido da blacklist" });
			await recarregar();
			onMudou();
		} catch (e: any) {
			toast({ title: "Erro ao remover", description: e?.message, variant: "destructive" });
		} finally {
			setRemovendo(null);
		}
	};

	return (
		<>
			<GlassPanel
				title={titulo}
				description={paginacao ? `${paginacao.total_items} ${paginacao.total_items === 1 ? "membro" : "membros"}. ${descricao}` : descricao}
				icon={UserX}
				bodyClassName="p-0"
				action={
					<Button size="sm" variant="outline" onClick={recarregar} disabled={carregando}>
						<RefreshCw className={cn("mr-2 h-4 w-4", carregando && "animate-spin")} />
						Atualizar
					</Button>
				}
			>
				{carregando && itens.length === 0 ? (
					<Carregando className="min-h-0 py-12" />
				) : itens.length === 0 ? (
					<div className="p-5">
						<EmptyState icon={UserX} title="Ninguém na lista" description={vazio} />
					</div>
				) : (
					<>
						<div className="divide-y divide-border">
							{itens.map((item) => (
								<div key={item._id} className="flex items-center gap-3 px-5 py-3">
									<FotoUsuario src={item.membroInfo?.avatar} className="h-9 w-9" />
									<div className="min-w-0 flex-1">
										<p className="truncate text-sm font-medium">{item.membroInfo?.username || item.membroID}</p>
										<p className="truncate text-xs text-muted-foreground">
											{detalhe(item)} · {quando(item.data)}
										</p>
									</div>
									<Button
										size="icon"
										variant="ghost"
										className="h-8 w-8 text-muted-foreground hover:text-destructive"
										disabled={removendo === item._id}
										onClick={() => setRemover(item)}
										aria-label="Remover da blacklist"
									>
										{removendo === item._id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
									</Button>
								</div>
							))}
						</div>
						<ControlesPagina paginacao={paginacao} pagina={pagina} setPagina={setPagina} />
					</>
				)}
			</GlassPanel>

			<AlertDialog open={!!remover} onOpenChange={(v) => !v && setRemover(null)}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Tirar {remover?.membroInfo?.username || remover?.membroID} da blacklist?</AlertDialogTitle>
						<AlertDialogDescription>A pessoa volta a poder entrar/receber os cargos normalmente.</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>Cancelar</AlertDialogCancel>
						<AlertDialogAction onClick={confirmar}>Remover</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
}

interface MembroBlacklist {
	_id: string;
	membroID: string;
	autorID: string;
	motivo: string;
	data: string;
	membroInfo: Pessoa | null;
	autorInfo: Pessoa | null;
}

export function AbaBlacklistUsuarios({
	config,
	setConfig,
	cargos,
	canais,
	conhecidos,
	setConhecidos,
	onMudou,
}: {
	config: ConfigBlacklistUsuarios;
	setConfig: (c: ConfigBlacklistUsuarios) => void;
	cargos: CargoOpcao[];
	canais: CanalOpcao[];
	conhecidos: UsuarioOpcao[];
	setConhecidos: (u: UsuarioOpcao[]) => void;
	onMudou: () => void;
}) {
	const perms = config.perms_gerenciar_bl;
	const setPerms = (p: Partial<typeof perms>) => setConfig({ ...config, perms_gerenciar_bl: { ...perms, ...p } });
	const setLogs = (l: Partial<ConfigBlacklistUsuarios["logs"]>) => setConfig({ ...config, logs: { ...config.logs, ...l } });
	const canal = canais.find((c) => c.id === config.logs.canal_logs);

	return (
		<div className="space-y-6">
			<div className="grid gap-6 lg:grid-cols-2">
				<Section label="Funcionamento">
					<GlassPanel title="Blacklist de usuários" description="Quem está na lista não consegue ficar no servidor." icon={Lock} bodyClassName="space-y-3">
						<SettingRow label="Ativar blacklist" description="Desligada, ninguém é barrado.">
							<Switch checked={config.ativo} onCheckedChange={(v) => setConfig({ ...config, ativo: v })} />
						</SettingRow>
						<SettingRow label="Logs" description="Avisa quando alguém da lista tenta entrar ou é adicionado.">
							<Switch checked={config.logs.ativo} onCheckedChange={(v) => setLogs({ ativo: v })} />
						</SettingRow>
						{config.logs.ativo && (
							<>
								<Campo caixa label="Canal de logs">
									<ChannelPicker
										canais={canais}
										multiplo={false}
										selecionados={config.logs.canal_logs ? [config.logs.canal_logs] : []}
										onChange={(ids) => setLogs({ canal_logs: ids[0] || "" })}
										placeholder="Escolher canal"
									/>
									{config.logs.canal_logs && (
										<ChannelChip canal={canal || { id: config.logs.canal_logs, nome: "Canal apagado", tipo: 0 }} onRemove={() => setLogs({ canal_logs: "" })} />
									)}
								</Campo>
								<Campo caixa label="Webhook (opcional)" ajuda="Uma cópia das logs num webhook.">
									<Input
										placeholder="https://discord.com/api/webhooks/..."
										value={config.logs.webhook_logs_bl}
										onChange={(e) => setLogs({ webhook_logs_bl: e.target.value.trim() })}
									/>
								</Campo>
							</>
						)}
					</GlassPanel>
				</Section>
				<Section label="Quem gerencia">
					<GlassPanel title="Permissões" description="Quem pode adicionar e remover pessoas da blacklist." icon={KeyRound} bodyClassName="space-y-3">
						<Campo caixa label="Cargos">
							<ListaCargos
								cargos={cargos}
								ids={perms.cargos_permitidos}
								onChange={(ids) => setPerms({ cargos_permitidos: ids })}
								placeholder="Adicionar cargo"
							/>
						</Campo>
						<Campo caixa label="Usuários" ajuda="Podem gerenciar mesmo sem ter um dos cargos.">
							<ListaUsuarios
								ids={perms.usuarios_permitidos}
								conhecidos={conhecidos}
								setConhecidos={setConhecidos}
								onChange={(ids) => setPerms({ usuarios_permitidos: ids })}
							/>
						</Campo>
					</GlassPanel>
				</Section>
			</div>
			<MembrosNaLista<MembroBlacklist>
				url="/api/blacklist/membros"
				urlRemover="/api/blacklist/membros"
				titulo="Na blacklist"
				descricao="Adicione pelo comando de blacklist no Discord."
				vazio="Ninguém na blacklist de usuários."
				detalhe={(m) => `${m.motivo || "sem motivo"} · por ${m.autorInfo?.username || m.autorID}`}
				onMudou={onMudou}
			/>
		</div>
	);
}

interface MembroBlCargo {
	_id: string;
	membroID: string;
	userID: string;
	data: string;
	membroInfo: Pessoa | null;
	userInfo: Pessoa | null;
}

export function AbaBlacklistCargos({
	config,
	setConfig,
	cargos,
	conhecidos,
	setConhecidos,
	onMudou,
}: {
	config: ConfigBlacklistCargos;
	setConfig: (c: ConfigBlacklistCargos) => void;
	cargos: CargoOpcao[];
	conhecidos: UsuarioOpcao[];
	setConhecidos: (u: UsuarioOpcao[]) => void;
	onMudou: () => void;
}) {
	const perms = config.perms_gerenciar;
	const setPerms = (p: Partial<typeof perms>) => setConfig({ ...config, perms_gerenciar: { ...perms, ...p } });

	return (
		<div className="space-y-6">
			<div className="grid gap-6 lg:grid-cols-2">
				<Section label="Funcionamento">
					<GlassPanel
						title="Blacklist de cargos"
						description="Quem está na lista perde os cargos bloqueados e não consegue recebê-los de volta."
						icon={Hash}
						bodyClassName="space-y-3"
					>
						<SettingRow label="Ativar blacklist de cargos" description="Usada pelo comando !blcargo.">
							<Switch checked={config.ativo} onCheckedChange={(v) => setConfig({ ...config, ativo: v })} />
						</SettingRow>
						<Campo caixa label="Cargos bloqueados" ajuda="Tirados de quem está na lista.">
							<ListaCargos
								cargos={cargos}
								ids={config.cargos_bloqueados}
								onChange={(ids) => setConfig({ ...config, cargos_bloqueados: ids })}
								placeholder="Adicionar cargo"
							/>
						</Campo>
					</GlassPanel>
				</Section>
				<Section label="Quem gerencia">
					<GlassPanel title="Permissões" description="Quem pode usar o !blcargo." icon={Users} bodyClassName="space-y-3">
						<Campo caixa label="Cargos">
							<ListaCargos
								cargos={cargos}
								ids={perms.cargos_permitidos}
								onChange={(ids) => setPerms({ cargos_permitidos: ids })}
								placeholder="Adicionar cargo"
							/>
						</Campo>
						<Campo caixa label="Usuários" ajuda="Podem usar mesmo sem ter um dos cargos.">
							<ListaUsuarios
								ids={perms.usuarios_permitidos}
								conhecidos={conhecidos}
								setConhecidos={setConhecidos}
								onChange={(ids) => setPerms({ usuarios_permitidos: ids })}
							/>
						</Campo>
					</GlassPanel>
				</Section>
			</div>
			<MembrosNaLista<MembroBlCargo>
				url="/api/blacklist-cargos/membros"
				urlRemover="/api/blacklist-cargos/membros"
				titulo="Na blacklist de cargos"
				descricao="Adicione pelo comando !blcargo."
				vazio="Ninguém na blacklist de cargos."
				detalhe={(m) => `por ${m.userInfo?.username || m.userID}`}
				onMudou={onMudou}
			/>
		</div>
	);
}
