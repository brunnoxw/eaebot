"use client";

import { useState } from "react";
import { CalendarPlus, Loader2, Plus, UserMinus } from "lucide-react";
import { Campo } from "@/components/dash-ui";
import { UserPicker, type UsuarioOpcao } from "@/components/UserPicker";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { CampoNumero } from "@/components/CampoNumero";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { SelectSimples } from "@/components/SelectSimples";
import { confirmar } from "@/components/Confirmar";

type TipoVip = { _id: string; nome: string; diasPadrao: number; status: string; icone?: string };

export function AdicionarVipDialog({ tipos, onPronto }: { tipos: TipoVip[]; onPronto: () => void }) {
	const { toast } = useToast();
	const ativos = tipos.filter((t) => t.status !== "Inativo");
	const [aberto, setAberto] = useState(false);
	const [usuario, setUsuario] = useState<string[]>([]);
	const [conhecidos, setConhecidos] = useState<UsuarioOpcao[]>([]);
	const [tipo, setTipo] = useState("");
	const [dias, setDias] = useState("");
	const [enviando, setEnviando] = useState(false);
	const tipoSel = ativos.find((t) => t._id === tipo);

	const enviar = async () => {
		if (!usuario[0] || !tipoSel) return;
		try {
			setEnviando(true);
			await api.post("/api/vips/usuarios", { userID: usuario[0], tipoVip: tipoSel._id, dias: Number(dias) || tipoSel.diasPadrao });
			toast({ title: "VIP concedido!", description: "Cargos dados e DM enviada." });
			setAberto(false);
			setUsuario([]);
			setTipo("");
			setDias("");
			onPronto();
		} catch (e: any) {
			toast({ title: "Não deu certo", description: e?.message, variant: "destructive" });
		} finally {
			setEnviando(false);
		}
	};

	return (
		<Dialog open={aberto} onOpenChange={setAberto}>
			<DialogTrigger asChild>
				<Button className="gap-2" disabled={!ativos.length}>
					<Plus className="h-4 w-4" />
					Adicionar VIP
				</Button>
			</DialogTrigger>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>Adicionar VIP</DialogTitle>
					<DialogDescription>O membro recebe os cargos do tipo e uma DM de boas-vindas.</DialogDescription>
				</DialogHeader>
				<div className="space-y-4">
					<Campo label="Membro">
						<UserPicker
							buscarUrl="/api/vips/buscar"
							selecionados={usuario}
							conhecidos={conhecidos}
							placeholder={usuario[0] ? conhecidos.find((u) => u.id === usuario[0])?.nome || usuario[0] : "Buscar membro"}
							onChange={(ids, marcados) => {
								setConhecidos(marcados);
								setUsuario(ids.slice(-1));
							}}
						/>
					</Campo>
					<Campo label="Tipo de VIP">
						<SelectSimples
							valor={tipo}
							onChange={(v) => {
								setTipo(v);
								setDias("");
							}}
							opcoes={[
								{ valor: "", label: "Escolher…" },
								...ativos.map((t) => ({
									valor: t._id,
									label: `${t.icone ? `${t.icone} ` : ""}${t.nome} (${t.diasPadrao} dias)`,
								})),
							]}
						/>
					</Campo>
					<Campo label="Dias">
						<CampoNumero rotulo="Dias" sufixo="dias" min={1} max={3650} valor={Number(dias) || tipoSel?.diasPadrao || 30} onChange={(n) => setDias(String(n))} />
					</Campo>
				</div>
				<DialogFooter>
					<Button onClick={enviar} disabled={enviando || !usuario[0] || !tipoSel}>
						{enviando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
						Conceder VIP
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

export function BotoesVip({ userID, diasPadrao, onPronto }: { userID: string; diasPadrao: number; onPronto: () => void }) {
	const { toast } = useToast();
	const [ocupado, setOcupado] = useState<"renovar" | "remover" | null>(null);
	const [renovando, setRenovando] = useState(false);
	const [dias, setDias] = useState(diasPadrao || 30);

	const renovar = async () => {
		try {
			setOcupado("renovar");
			await api.post(`/api/vips/usuarios/${userID}/renovar`, { dias });
			toast({ title: "VIP renovado!" });
			setRenovando(false);
			onPronto();
		} catch (e: any) {
			toast({ title: "Erro ao renovar", description: e?.message, variant: "destructive" });
		} finally {
			setOcupado(null);
		}
	};
	const remover = async () => {
		if (!(await confirmar({ titulo: "Remover o VIP deste membro?", descricao: "Os cargos, a call e o cargo personalizado dele serão apagados.", acao: "Remover", perigo: true }))) return;
		try {
			setOcupado("remover");
			await api.delete(`/api/vips/usuarios/${userID}`);
			toast({ title: "VIP removido" });
			onPronto();
		} catch (e: any) {
			toast({ title: "Erro ao remover", description: e?.message, variant: "destructive" });
		} finally {
			setOcupado(null);
		}
	};

	return (
		<>
			<Dialog
				open={renovando}
				onOpenChange={(v) => {
					setRenovando(v);
					if (v) setDias(diasPadrao || 30);
				}}
			>
				<DialogTrigger asChild>
					<Button variant="outline" size="sm" disabled={!!ocupado} className="gap-1.5">
						<CalendarPlus className="h-3.5 w-3.5" />
						Renovar
					</Button>
				</DialogTrigger>
				<DialogContent className="sm:max-w-sm">
					<DialogHeader>
						<DialogTitle>Renovar VIP</DialogTitle>
						<DialogDescription>Os dias são somados ao que o membro ainda tem.</DialogDescription>
					</DialogHeader>
					<Campo label="Dias a somar">
						<CampoNumero rotulo="Dias a somar" sufixo="dias" min={1} max={3650} valor={dias} onChange={setDias} />
					</Campo>
					<DialogFooter>
						<Button onClick={renovar} disabled={ocupado === "renovar"}>
							{ocupado === "renovar" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
							Renovar
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
			<Button variant="ghost" size="sm" onClick={remover} disabled={!!ocupado} className="gap-1.5 text-destructive hover:text-destructive">
				{ocupado === "remover" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserMinus className="h-3.5 w-3.5" />}
				Remover
			</Button>
		</>
	);
}
