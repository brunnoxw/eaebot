import type { ReactNode } from "react";
import { toast as sonner } from "sonner";

interface Aviso {
	title?: ReactNode;
	description?: ReactNode;
	variant?: "default" | "destructive";
	duration?: number;
}

export function toast({ title, description, variant, duration }: Aviso) {
	const mostrar = variant === "destructive" ? sonner.error : sonner.success;
	return mostrar(title ?? description, { description: title ? description : undefined, duration });
}

const api = { toast };

export const useToast = () => api;
