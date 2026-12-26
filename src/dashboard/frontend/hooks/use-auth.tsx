"use client";

import React, { useState, useEffect, createContext, useContext } from "react";

interface User {
	id: string;
	name: string;
	username: string;
	avatar: string;
}

export interface PermissaoCatalogo {
	key: string;
	categoria: string;
	label: string;
	desc: string;
	perigosa: boolean;
	paginas: string[];
}

interface AuthContextType {
	user: User | null;
	permissoes: string[];
	isDono: boolean;
	catalogo: PermissaoCatalogo[];
	permissoesLoading: boolean;
	can: (perm: string) => boolean;
	canAccessPath: (path: string) => boolean;
	refreshPermissoes: () => Promise<void>;
	isLoading: boolean;
	isAuthenticated: boolean;
	error: string | null;
	login: () => void;
	logout: () => Promise<void>;
	refreshAuth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

let motivoNegado = "sem_permissao";

export function AuthProvider({ children }: { children: React.ReactNode }) {
	const [user, setUser] = useState<User | null>(null);
	const [isLoading, setIsLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [tokenChecked, setTokenChecked] = useState(false);
	const [permissoes, setPermissoes] = useState<string[]>([]);
	const [isDono, setIsDono] = useState(false);
	const [catalogo, setCatalogo] = useState<PermissaoCatalogo[]>([]);
	const [permissoesLoading, setPermissoesLoading] = useState(true);

	const backendUrl =
		process.env.NEXT_PUBLIC_BACKEND_URL ||
		process.env.NEXT_PUBLIC_API_URL ||
		"http://localhost:80";

	const limparPermissoes = () => {
		setPermissoes([]);
		setIsDono(false);
		setCatalogo([]);
	};

	const carregarPermissoes = async (token: string): Promise<boolean> => {
		const headers = {
			"Content-Type": "application/json",
			Authorization: `Bearer ${token}`,
		};
		try {
			const [meRes, catRes] = await Promise.all([
				fetch(`${backendUrl}/api/rbac/me`, { credentials: "include", headers }),
				fetch(`${backendUrl}/api/rbac/catalogo`, { credentials: "include", headers }),
			]);
			if (meRes.status === 401 || meRes.status === 403) {
				const corpo = await meRes.json().catch(() => ({}));
				motivoNegado = corpo?.codigo || (meRes.status === 401 ? "token_invalido" : "sem_permissao");
				limparPermissoes();
				return false;
			}
			if (meRes.ok) {
				const me = await meRes.json();
				setPermissoes(Array.isArray(me.permissoes) ? me.permissoes : []);
				setIsDono(!!me.dono);
			}
			if (catRes.ok) {
				const cat = await catRes.json();
				setCatalogo(Array.isArray(cat.permissoes) ? cat.permissoes : []);
			}
			return true;
		} catch (e) {
			console.error("[FRONTEND AUTH] ❌ Erro ao carregar permissões:", e);
			limparPermissoes();
			return true;
		}
	};

	const checkAuthStatus = async () => {
		try {
			setError(null);
			setIsLoading(true);
			console.log("[FRONTEND AUTH] 🔍 Verificando status de autenticação...");
			console.log("[FRONTEND AUTH] 🌐 Backend URL:", backendUrl);

			const token =
				typeof window !== "undefined"
					? localStorage.getItem("auth_token")
					: null;
			console.log(
				"[FRONTEND AUTH] 🔑 Token encontrado no localStorage:",
				token ? "✅ Sim" : "❌ Não"
			);

			if (!token) {
				console.log("[FRONTEND AUTH] ❌ Nenhum token encontrado");
				setUser(null);
				setIsLoading(false);
				return;
			}

			const response = await fetch(`${backendUrl}/api/auth/status`, {
				credentials: "include",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${token}`,
				},
			});

			console.log("[FRONTEND AUTH] 📡 Response status:", response.status);
			console.log(
				"[FRONTEND AUTH] 📡 Response headers:",
				Object.fromEntries(response.headers.entries())
			);

			if (response.ok) {
				const data = await response.json();
				console.log("[FRONTEND AUTH] 📦 Response data:", data);

				if (data.authenticated) {
					console.log(
						"[FRONTEND AUTH] ✅ Usuário autenticado:",
						data.user.username
					);
					const temAcesso = await carregarPermissoes(token);
					if (!temAcesso) {
						setUser(null);
						localStorage.removeItem("auth_token");
						if (window.location.pathname.startsWith("/dashboard")) {
							window.location.href = `/acesso-negado?motivo=${encodeURIComponent(motivoNegado)}&id=${encodeURIComponent(data.user?.id || "")}`;
						}
						return;
					}
					setUser(data.user);
				} else {
					console.log("[FRONTEND AUTH] ❌ Resposta indica não autenticado");
					setUser(null);
					if (typeof window !== "undefined") {
						localStorage.removeItem("auth_token");
					}
				}
			} else {
				console.log("[FRONTEND AUTH] ❌ Resposta não OK:", response.status);
				setUser(null);
				if (typeof window !== "undefined") {
					localStorage.removeItem("auth_token");
				}
			}
		} catch (error) {
			console.error(
				"[FRONTEND AUTH] ❌ Erro ao verificar autenticação:",
				error
			);
			setUser(null);
			setError(
				"Não foi possível conectar ao backend. Tente novamente mais tarde."
			);
		} finally {
			setPermissoesLoading(false);
			setIsLoading(false);
		}
	};

	const refreshPermissoes = async () => {
		const token =
			typeof window !== "undefined" ? localStorage.getItem("auth_token") : null;
		if (token) await carregarPermissoes(token);
	};

	const can = (perm: string) => isDono || permissoes.includes(perm);

	const canAccessPath = (path: string) => {
		const limpo = path.replace(/\/+$/, "") || "/";
		const exigidas = catalogo.filter((p) =>
			p.paginas.some((pg) => limpo === pg || limpo.startsWith(`${pg}/`))
		);
		if (exigidas.length === 0) return true;
		return exigidas.some((p) => can(p.key));
	};

	const login = () => {
		window.location.href = `${backendUrl}/dashboard/login`;
	};
	const logout = async () => {
		try {
			if (typeof window !== "undefined") {
				localStorage.removeItem("auth_token");
			}

			await fetch(`${backendUrl}/api/auth/logout`, {
				method: "POST",
				credentials: "include",
				headers: {
					"Content-Type": "application/json",
				},
			});

			setUser(null);
			limparPermissoes();
			window.location.href = "/";
		} catch (error) {
			console.error("Erro ao fazer logout:", error);
			setUser(null);
			if (typeof window !== "undefined") {
				localStorage.removeItem("auth_token");
			}
			window.location.href = "/";
		}
	};

	const refreshAuth = async () => {
		await checkAuthStatus();
	};

	useEffect(() => {
		if (typeof window !== "undefined" && !tokenChecked) {
			const token = localStorage.getItem("auth_token");
			console.log(
				"[FRONTEND AUTH] 🚀 Verificação inicial de token:",
				token ? "✅ Existe" : "❌ Não existe"
			);
			setTokenChecked(true);
		}
	}, []);

	useEffect(() => {
		if (!tokenChecked) return;

		checkAuthStatus();

		const handleTokenUpdate = () => {
			console.log(
				"[FRONTEND AUTH] 🔄 Token atualizado, verificando novamente..."
			);
			checkAuthStatus();
		};

		window.addEventListener("auth-token-updated", handleTokenUpdate);

		return () => {
			window.removeEventListener("auth-token-updated", handleTokenUpdate);
		};
	}, [tokenChecked]);

	const value = {
		user,
		isLoading,
		isAuthenticated: !!user,
		permissoes,
		isDono,
		catalogo,
		permissoesLoading,
		can,
		canAccessPath,
		refreshPermissoes,
		error,
		login,
		logout,
		refreshAuth,
	};

	return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
	const context = useContext(AuthContext);
	if (context === undefined) {
		throw new Error("useAuth deve ser usado dentro de um AuthProvider");
	}
	return context;
}
