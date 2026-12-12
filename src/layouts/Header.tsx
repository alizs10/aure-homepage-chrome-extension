import { Typography } from "@aure/ui/typography";
import ThemeToggle from "@/components/common/ThemeToggle";
import Clock from "@/components/features/clock/Clock";
import NetworkStatus from "@/components/features/network-status/NetworkStatus";
import PomodoroHeaderFeature from "@/components/features/pomodoro/PomodoroHeaderFeature";
import SyncHeaderFeature from "@/components/features/sync/SyncHeaderFeature";
import HeaderUpdateChecker from "@/components/features/updates/HeaderUpdateChecker";
import Updates from "@/components/features/updates/Updates";
import { Button } from "@aure/ui/button";
import { useSettingsStore } from "@/stores";
import { HomeIcon, SettingsIcon } from "lucide-react";
import { useMemo } from "react";
import { useLocation } from "react-router-dom";

export default function Header() {
  const location = useLocation();

  const isSettingsPath = useMemo(() => {
    if (!location?.pathname) return false;
    return location?.pathname === "/settings";
  }, [location]);

  const isHomePath = useMemo(() => {
    if (!location?.pathname) return false;
    return location?.pathname === "/";
  }, [location]);

  const { settings } = useSettingsStore();

  return (
    <header className="sticky top-3 mx-5 rounded-3xl flex justify-between h-8 min-h-8 px-2 md:px-3 lg:px-4 glass-sm z-50">
      <div className="flex-row-center gap-x-4">
        {!isHomePath && (
          <Button
            variant="ghost"
            href="/"
            size="xs"
            className="gap-x-1"
            leftIcon={<HomeIcon className="size-3.5" />}
          >
            <Typography
              className="text-nowrap"
              variant="12"
              weight="medium"
              as="span"
            >
              Home
            </Typography>
          </Button>
        )}

        <div className="hidden sm:flex h-full w-fit flex-center">
          <Typography
            className="text-nowrap"
            variant="12"
            weight="semibold"
            as="h2"
          >
            Hey, {settings?.name}
          </Typography>
        </div>

        {!isSettingsPath && (
          <Button
            variant="ghost"
            href="/settings"
            size="xs"
            className="gap-x-1"
            leftIcon={<SettingsIcon className="size-3.5" />}
          >
            <Typography
              className="text-nowrap"
              variant="12"
              weight="medium"
              as="span"
            >
              Settings
            </Typography>
          </Button>
        )}
      </div>

      <div className="flex-row-center gap-x-1 sm:gap-x-2">
        <NetworkStatus />

        <div className="flex-row-center">
          {/* 🌟 Sync Status Header Feature */}
          <SyncHeaderFeature />

          {/* 🌟 New Update Checker Feature */}
          <HeaderUpdateChecker />

          {/* 🌟 Pomodoro Header Feature */}
          <PomodoroHeaderFeature />

          <Clock />
        </div>

        <Updates />
        <ThemeToggle />
      </div>
    </header>
  );
}
