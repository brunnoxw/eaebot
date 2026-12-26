"use client";

import { useEffect, useState } from "react";

type Dica = { texto: string; x: number; y: number; acima: boolean };

export function DicaGlobal() {
	const [dica, setDica] = useState<Dica | null>(null);
	useEffect(() => {
		let alvo: HTMLElement | null = null;
		let texto = "";
		let timer: ReturnType<typeof setTimeout>;
		const soltar = () => {
			clearTimeout(timer);
			if (alvo && !alvo.hasAttribute("title")) alvo.setAttribute("title", texto);
			alvo = null;
			setDica(null);
		};
		const entrar = (e: Event) => {
			const el = (e.target as Element | null)?.closest?.<HTMLElement>("[title]");
			if (alvo && (alvo === el || alvo.contains(e.target as Node))) return;
			soltar();
			texto = el?.getAttribute("title")?.trim() || "";
			if (!el || !texto || el.tagName === "IFRAME") return;
			alvo = el;
			el.removeAttribute("title");
			timer = setTimeout(() => {
				if (!el.isConnected) return soltar();
				const r = el.getBoundingClientRect();
				const acima = r.top > 60;
				setDica({ texto, acima, x: Math.min(window.innerWidth - 130, Math.max(130, r.left + r.width / 2)), y: acima ? r.top - 8 : r.bottom + 8 });
			}, 300);
		};
		document.addEventListener("pointerover", entrar);
		document.addEventListener("pointerdown", soltar);
		document.addEventListener("scroll", soltar, true);
		document.documentElement.addEventListener("pointerleave", soltar);
		return () => {
			soltar();
			document.removeEventListener("pointerover", entrar);
			document.removeEventListener("pointerdown", soltar);
			document.removeEventListener("scroll", soltar, true);
			document.documentElement.removeEventListener("pointerleave", soltar);
		};
	}, []);
	if (!dica) return null;
	return (
		<div
			role="tooltip"
			style={{ left: dica.x, top: dica.y, transform: `translate(-50%, ${dica.acima ? "-100%" : "0"})` }}
			className="pointer-events-none fixed z-[200] max-w-[250px] border border-forte bg-popover px-2.5 py-1.5 text-center text-xs leading-snug text-popover-foreground animate-in fade-in-0"
		>
			{dica.texto}
		</div>
	);
}
