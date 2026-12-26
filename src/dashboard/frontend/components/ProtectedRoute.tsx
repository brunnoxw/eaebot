"use client";

import { useAuth } from "@/hooks/use-auth";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import Link from "next/link";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Carregando, EmptyState } from "@/components/dash-ui";

interface ProtectedRouteProps {
	children: React.ReactNode;
}

export function ProtectedRoute({ children }: ProtectedRouteProps) {
	const { isAuthenticated, isLoading, permissoesLoading, canAccessPath } =
		useAuth();
	const router = useRouter();
	const pathname = usePathname();

	useEffect(() => {
		if (!isLoading && !isAuthenticated) {
			router.push("/login");
		}
	}, [isAuthenticated, isLoading, router]);

	if (isLoading || (isAuthenticated && permissoesLoading)) {
		return (
			<Carregando texto="Conferindo seu acesso" className="min-h-[70vh]" />
		);
	}

	if (!isAuthenticated) {
		return null;
	}

	if (!canAccessPath(pathname)) {
		return (
			<div className="p-4 md:p-6">
				<EmptyState
					icon={Lock}
					title="Sem permissão"
					description="Você não tem permissão para acessar esta página. Peça a um administrador do painel para liberar o acesso em Permissões."
					action={
						<Button asChild variant="outline">
							<Link href="/dashboard">Voltar ao início</Link>
						</Button>
					}
					className="min-h-[50vh]"
				/>
			</div>
		);
	}

	return <>{children}</>;
}
