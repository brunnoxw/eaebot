"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Carregando } from "@/components/dash-ui";

export default function AntiNukeRedirect() {
	const router = useRouter();
	useEffect(() => {
		router.replace("/dashboard/protecao/protecaoservidor?aba=antinuke");
	}, [router]);
	return (
		<Carregando />
	);
}
