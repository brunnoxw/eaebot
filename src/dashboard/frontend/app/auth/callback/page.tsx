"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { TelaCheia } from "@/components/marca/TelaCheia";

function Conteudo() {
	const router = useRouter();
	const searchParams = useSearchParams();
	const [status, setStatus] = useState("Conferindo seu login");

	useEffect(() => {
		const token = searchParams.get("token");

		if (!token) {
			setStatus("O login não voltou do Discord");
			setTimeout(() => router.push("/"), 2000);
			return;
		}

		localStorage.setItem("auth_token", token);
		setStatus("Tudo certo, abrindo o painel");

		window.dispatchEvent(new Event("auth-token-updated"));

		setTimeout(() => {
			router.push("/dashboard");
		}, 300);
	}, [searchParams, router]);

	return (
		<div role="status">
			<TelaCheia cena="entrada" rotulo="login" titulo={status} descricao="Só um instante.">
				<span aria-hidden className="cursor-texto block h-5 w-2.5 bg-primary" />
			</TelaCheia>
		</div>
	);
}

export default function AuthCallbackPage() {
	return (
		<Suspense fallback={null}>
			<Conteudo />
		</Suspense>
	);
}
