"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Carregando } from "@/components/dash-ui";

export default function ProtecaoServidorAntigaRedirect() {
	const router = useRouter();
	useEffect(() => {
		router.replace("/dashboard/protecao/protecaoservidor");
	}, [router]);
	return (
		<Carregando />
	);
}
