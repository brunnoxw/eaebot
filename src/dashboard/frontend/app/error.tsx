"use client";

import { useEffect } from "react";
import { RefreshCw } from "lucide-react";
import { TelaCheia } from "@/components/marca/TelaCheia";
import { Button } from "@/components/ui/button";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
	useEffect(() => {
		console.error(error);
	}, [error]);

	return (
		<TelaCheia rotulo="erro" titulo="Algo deu errado" descricao="Aconteceu um erro inesperado. Tente de novo.">
			<Button onClick={reset} variant="cartaz" size="lg" className="w-full">
				<RefreshCw className="mr-3 h-4 w-4" />
				Tentar de novo
			</Button>
			<Button
				onClick={() => {
					window.location.href = "/";
				}}
				variant="cartazVazado"
				size="lg"
				className="w-full"
			>
				Voltar ao início
			</Button>
		</TelaCheia>
	);
}
