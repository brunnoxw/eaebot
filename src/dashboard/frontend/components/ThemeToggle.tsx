"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

export function ThemeToggle() {
	const { resolvedTheme, setTheme } = useTheme();
	const [mounted, setMounted] = useState(false);
	useEffect(() => setMounted(true), []);

	const claro = mounted && resolvedTheme === "light";
	const rotulo = claro ? "Mudar para o tema escuro" : "Mudar para o tema claro";
	return (
		<Button variant="outline" size="icon" title={rotulo} aria-label={rotulo} onClick={() => setTheme(claro ? "dark" : "light")}>
			{claro ? <Moon className="h-[1.2rem] w-[1.2rem]" /> : <Sun className="h-[1.2rem] w-[1.2rem]" />}
		</Button>
	);
}
