"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { usePathname } from "next/navigation";

interface SidebarContextType {
	open: boolean;
	setOpen: (open: boolean) => void;
	toggleSidebar: () => void;
}

const SidebarContext = createContext<SidebarContextType | undefined>(undefined);

export function useSidebar() {
	const context = useContext(SidebarContext);
	if (context === undefined) {
		throw new Error("useSidebar must be used within a SidebarProvider");
	}
	return context;
}

export function useSidebarOptional() {
	const context = useContext(SidebarContext);
	return context;
}

export function SidebarProvider({ children }: { children: React.ReactNode }) {
	const [open, setOpen] = useState(false);
	const pathname = usePathname();

	useEffect(() => {
		setOpen(false);
	}, [pathname]);

	const toggleSidebar = () => {
		setOpen(!open);
	};

	return (
		<SidebarContext.Provider value={{ open, setOpen, toggleSidebar }}>
			{children}
		</SidebarContext.Provider>
	);
}
