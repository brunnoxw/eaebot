"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { Check, Copy, LogOut, Monitor, Moon, Palette, RefreshCw, Settings, Sun } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { FotoUsuario, GlassPanel, Section, SettingRow } from "@/components/dash-ui";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";

const TEMAS = [
	{ id: "dark", label: "Escuro", desc: "Fundo preto", icone: Moon },
	{ id: "light", label: "Claro", desc: "Fundo claro", icone: Sun },
	{ id: "system", label: "Sistema", desc: "Segue o seu dispositivo", icone: Monitor },
] as const;

export default function ConfiguracoesContaPage() {
	const { theme, setTheme } = useTheme();
	const { user, isDono, permissoes, logout, refreshPermissoes } = useAuth();
	const [montado, setMontado] = useState(false);
	const [atualizando, setAtualizando] = useState(false);
	useEffect(() => setMontado(true), []);

	const copiarId = () => {
		if (!user) return;
		navigator.clipboard?.writeText(user.id).then(() => toast.success("ID copiado"));
	};
	const atualizarPermissoes = async () => {
		setAtualizando(true);
		try {
			await refreshPermissoes();
			toast.success("Permissões atualizadas");
		} finally {
			setAtualizando(false);
		}
	};

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader eyebrow="Conta" title="Configurações" description="Aparência do painel neste navegador e atalhos da sua conta." icon={Settings} />

			<div className="grid gap-6 lg:grid-cols-2">
				<Section label="Aparência">
					<GlassPanel icon={Palette} title="Tema" description="Salvo neste navegador." bodyClassName="grid gap-2 sm:grid-cols-3">
						{TEMAS.map((t) => {
							const ativo = montado && theme === t.id;
							return (
								<button
									key={t.id}
									type="button"
									onClick={() => setTheme(t.id)}
									aria-pressed={ativo}
									className={cn("flex items-center gap-3 border p-4 text-left transition-colors sm:flex-col sm:items-start", ativo ? "border-primary bg-secondary" : "border-border bg-background hover:border-forte")}
								>
									<t.icone className={cn("h-5 w-5 shrink-0", !ativo && "text-muted-foreground")} />
									<span className="min-w-0 flex-1">
										<span className="flex items-center gap-2 text-sm font-bold">
											{t.label}
											{ativo && <Check className="h-4 w-4" />}
										</span>
										<span className="mt-0.5 block text-xs text-muted-foreground">{t.desc}</span>
									</span>
								</button>
							);
						})}
					</GlassPanel>
				</Section>

				<Section label="Conta">
					<GlassPanel bodyClassName="space-y-3">
						{user && (
							<div className="flex items-center gap-3">
								<FotoUsuario src={user.avatar} className="h-12 w-12" />
								<div className="min-w-0 flex-1">
									<p className="truncate font-semibold">{user.name}</p>
									<p className="truncate font-mono text-xs text-muted-foreground">@{user.username}</p>
								</div>
								<Button asChild size="sm" variant="outline">
									<Link href="/dashboard/profile">Ver perfil</Link>
								</Button>
							</div>
						)}
						<SettingRow label="ID do Discord" description={user?.id}>
							<Button size="sm" variant="outline" onClick={copiarId}>
								<Copy className="mr-2 h-3.5 w-3.5" /> Copiar
							</Button>
						</SettingRow>
						<SettingRow label="Acesso" description={isDono ? "Dono do painel (DEVS): acesso total." : `${permissoes.length} permissão(ões). Mudanças da equipe aparecem ao atualizar.`}>
							<Button size="sm" variant="outline" onClick={atualizarPermissoes} disabled={atualizando}>
								<RefreshCw className={cn("mr-2 h-3.5 w-3.5", atualizando && "animate-spin")} /> Atualizar
							</Button>
						</SettingRow>
						<SettingRow label="Sair" description="Encerra a sessão neste navegador.">
							<Button size="sm" variant="destructive" onClick={() => logout()}>
								<LogOut className="mr-2 h-3.5 w-3.5" /> Sair
							</Button>
						</SettingRow>
					</GlassPanel>
				</Section>
			</div>
		</div>
	);
}
