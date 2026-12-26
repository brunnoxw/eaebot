"use client";

import { useEffect, useState } from "react";
import { LayoutGrid, Server, ShieldAlert, Users, Zap, type LucideIcon } from "lucide-react";
import { Abas } from "@/components/dash-ui";
import { PageHeader } from "@/components/PageHeader";
import { useAuth } from "@/hooks/use-auth";
import { AbaAcoesMassa } from "./AbaAcoesMassa";
import { AbaAntiNuke } from "./AbaAntiNuke";
import { AbaMembrosChat } from "./AbaMembrosChat";
import { AbaVisaoGeral, type AbaCentral } from "./AbaVisaoGeral";

const ABAS: { id: AbaCentral; label: string; icone: LucideIcon; perms: string[] | null }[] = [
	{ id: "visao", label: "Visão geral", icone: LayoutGrid, perms: null },
	{ id: "antinuke", label: "Anti-Nuke", icone: ShieldAlert, perms: ["antinuke_ver", "antinuke_configurar"] },
	{ id: "acoes_massa", label: "Ações em massa", icone: Zap, perms: ["acoes_massa_ver", "acoes_massa_configurar"] },
	{ id: "membros", label: "Membros & Chat", icone: Users, perms: ["protecao_servidor"] },
];

export default function ProtecaoDoServidorPage() {
	const { can } = useAuth();
	const [aba, setAba] = useState<AbaCentral>("visao");
	const disponiveis = ABAS.filter((a) => !a.perms || a.perms.some((p) => can(p)));

	useEffect(() => {
		const pedida = new URLSearchParams(window.location.search).get("aba") as AbaCentral | null;
		if (pedida && ABAS.some((a) => a.id === pedida)) setAba(pedida);
	}, []);

	const irPara = (nova: AbaCentral) => {
		setAba(nova);
		const url = new URL(window.location.href);
		if (nova === "visao") url.searchParams.delete("aba");
		else url.searchParams.set("aba", nova);
		window.history.replaceState(null, "", url.toString());
		window.scrollTo({ top: 0, behavior: "smooth" });
	};

	const atual = disponiveis.some((a) => a.id === aba) ? aba : "visao";

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				eyebrow="Proteção"
				title="Proteção do Servidor"
				description="Tudo que protege a estrutura e os membros do servidor, num lugar só."
				icon={Server}
			/>

		<Abas abas={disponiveis} valor={atual} onChange={irPara} />

			{atual === "visao" && <AbaVisaoGeral irPara={irPara} />}
			{atual === "antinuke" && <AbaAntiNuke />}
			{atual === "acoes_massa" && <AbaAcoesMassa />}
			{atual === "membros" && <AbaMembrosChat />}
		</div>
	);
}
