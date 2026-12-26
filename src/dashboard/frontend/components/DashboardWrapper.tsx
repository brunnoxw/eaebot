"use client";
import { usePathname } from "next/navigation";
import { Sidebar, MobileSidebar } from "@/components/Sidebar";
import { SimpleHeader } from "@/components/Header";
import { SidebarProvider } from "@/contexts/SidebarContext";
import { FaixaAtualizacao } from "@/components/atualizacao/FaixaAtualizacao";
import { useAuth } from "@/hooks/use-auth";
interface DashboardWrapperProps {
	children: React.ReactNode;
}
export function DashboardWrapper({ children }: DashboardWrapperProps) {
	const pathname = usePathname();
	const { isAuthenticated, isLoading } = useAuth();
	const isDashboardRoute = () => {
		const excludedRoutes = ["/", "/login", "/componentes"];
		if (excludedRoutes.includes(pathname)) {
			return false;
		}
		return pathname.startsWith("/dashboard");
	};
	const shouldShowSidebar = isDashboardRoute() && !isLoading && isAuthenticated;
	return (
		<SidebarProvider>
			{shouldShowSidebar ? (
				<div className="min-h-full bg-background md:pl-64">
					<Sidebar key="dashboard-sidebar" />
					<SimpleHeader />
					<main className="min-w-0 pt-16">
						<FaixaAtualizacao />
						{children}
					</main>
					<MobileSidebar />
				</div>
			) : (
				<div className="min-h-screen bg-background">
					<SimpleHeader />
					<div className="min-h-[calc(100vh-4rem)] pt-16">{children}</div>
				</div>
			)}
		</SidebarProvider>
	);
}
