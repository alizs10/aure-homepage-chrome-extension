import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { useSettingsStore } from "@/stores";
import { LOCAL_STORAGE_KEYS } from "@/constants/storage_keys";
import type { Theme } from "@/types";
import { ThemeContext } from "./ThemeContext";

function getCachedTheme(): Theme | null {
    try {
        const value = localStorage.getItem(LOCAL_STORAGE_KEYS.theme);
        if (value === "light" || value === "dark" || value === "system") {
            return value;
        }
    } catch {
        // Ignore storage errors
    }
    return null;
}

export function ThemeProvider({
    children,
}: {
    children: ReactNode;
}) {
    const persistedTheme = useSettingsStore((s) => s.settings?.theme);
    const previewTheme = useSettingsStore((s) => s.preview?.theme);
    const theme = previewTheme ?? persistedTheme ?? getCachedTheme() ?? "system";
    const update = useSettingsStore((s) => s.update);
    const loading = useSettingsStore((s) => s.loading);

    useEffect(() => {
        if (!persistedTheme) return;
        try {
            localStorage.setItem(LOCAL_STORAGE_KEYS.theme, persistedTheme);
        } catch {
            // Ignore storage errors
        }
    }, [persistedTheme]);

    const [systemIsDark, setSystemIsDark] = useState(() =>
        typeof window !== "undefined"
            ? window.matchMedia("(prefers-color-scheme: dark)").matches
            : false
    );

    useEffect(() => {
        const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

        const handleChange = (event: MediaQueryListEvent) => {
            setSystemIsDark(event.matches);
        };

        mediaQuery.addEventListener("change", handleChange);

        return () => {
            mediaQuery.removeEventListener("change", handleChange);
        };
    }, []);

    const resolvedTheme: "light" | "dark" =
        theme === "dark" || (theme === "system" && systemIsDark) ? "dark" : "light";

    useLayoutEffect(() => {
        document.documentElement.classList.toggle("dark", resolvedTheme === "dark");
    }, [resolvedTheme]);

    const setTheme = async (newTheme: Theme) => {
        await update({ theme: newTheme });
    };

    return (
        <ThemeContext.Provider
            value={{
                theme,
                resolvedTheme,
                isDark: resolvedTheme === "dark",
                setTheme,
                loading,
            }}
        >
            {children}
        </ThemeContext.Provider>
    );
}