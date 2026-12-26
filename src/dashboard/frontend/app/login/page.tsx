"use client";

import { ArrowRight, Lock } from "lucide-react";
import { TelaCheia } from "@/components/marca/TelaCheia";
import { Button } from "@/components/ui/button";

export default function LoginPage() {
	const backendUrl =
		process.env.NEXT_PUBLIC_BACKEND_URL ||
		process.env.NEXT_PUBLIC_API_URL ||
		"http://localhost:80";

	return (
		<TelaCheia cena="entrada" rotulo="painel" titulo="eae, bora entrar?" descricao="Entre com a sua conta do Discord para abrir o painel do servidor.">
			<Button
				variant="cartaz"
				size="lg"
				className="w-full"
				onClick={() => {
					window.location.href = `${backendUrl}/dashboard/login`;
				}}
			>
				Entrar com Discord
				<ArrowRight className="ml-3 h-4 w-4" />
			</Button>
			<p className="flex items-center gap-2 text-xs text-muted-foreground">
				<Lock className="h-3.5 w-3.5 shrink-0" />
				Login oficial do Discord (OAuth2). Sua senha não passa por aqui.
			</p>
		</TelaCheia>
	);
}
