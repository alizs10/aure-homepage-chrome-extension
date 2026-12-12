import { Typography } from "@aure/ui/typography";
import { ModalHeader } from "@aure/ui/modal";
import { ModalWrapper } from "@aure/ui/modal";
import { ProgressBar } from "@aure/ui/progress-bar";
import { CircularProgressBar, type CircularProgressSegment } from "@aure/ui/circular-progress-bar";
import { format } from "date-fns";
import type { DayLog } from "../../../types";
import { isColor } from "@/features/wallpapers";
import { useWallpaperBackground } from "@/hooks/useWallpaperBackground";
import { useTheme } from "@/hooks/useTheme";
import { useSettingsStore } from "@/stores";
import { accentOptions } from "@/types";
import { useMemo, useRef, useState } from "react";
import { toast } from "@aure/ui/toast";
import { Button } from "@aure/ui/button";
import { ScanSquareIcon } from "lucide-react";
import { cn } from "@/lib/util";
import { captureElementToPng } from "@/lib/dom-screenshot";

interface DayDetailModalProps {
  open: boolean;
  onClose: () => void;
  day: DayLog;
  formatDuration: (ms: number) => string;
}

export default function DayDetailModal({
  open,
  onClose,
  day,
  formatDuration,
}: DayDetailModalProps) {
  const { background } = useWallpaperBackground();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const { settings } = useSettingsStore();

  const modalRef = useRef<HTMLDivElement>(null);
  const [isCapturing, setIsCapturing] = useState(false);

  const [year, month, dayNum] = day.dateKey.split("-").map(Number);
  const dateObj = new Date(year, month - 1, dayNum);
  const fullDate = format(dateObj, "MMM d, yyyy");

  // Accent and Theme Colors (safe for capture without currentColor / CSS variable loss)
  const currentAccent =
    accentOptions.find((opt) => opt.id === settings?.accent) ||
    accentOptions[0];
  const primaryColor = isDark ? currentAccent.dark : currentAccent.light;

  const focusColor = isDark ? "#6366f1" : "#4f46e5"; // indigo-500 : indigo-600
  const shortBreakColor = isDark ? "#84cc16" : "#16a34a"; // lime-500 : green-600
  const longBreakColor = isDark ? "#f59e0b" : "#d97706"; // amber-500 : amber-600

  const { focusTime, shortBreakTime, longBreakTime } = useMemo(() => {
    let focus = 0;
    let shortBreak = 0;
    let longBreak = 0;

    day.entries.forEach((entry) => {
      if (entry.type === "focus") {
        focus += entry.duration;
      } else if (entry.type === "short-break") {
        shortBreak += entry.duration;
      } else if (entry.type === "long-break") {
        longBreak += entry.duration;
      }
    });

    return {
      focusTime: focus,
      shortBreakTime: shortBreak,
      longBreakTime: longBreak,
    };
  }, [day.entries]);

  const segments: CircularProgressSegment[] = useMemo(
    () => [
      {
        value: focusTime,
        color: focusColor,
        className: "text-indigo-600 dark:text-indigo-500",
        label: `Focus: ${formatDuration(focusTime)}`,
        key: "focus",
      },
      {
        value: shortBreakTime,
        color: shortBreakColor,
        className: "text-success",
        label: `Short Break: ${formatDuration(shortBreakTime)}`,
        key: "short-break",
      },
      {
        value: longBreakTime,
        color: longBreakColor,
        className: "text-warning",
        label: `Long Break: ${formatDuration(longBreakTime)}`,
        key: "long-break",
      },
    ],
    [
      focusTime,
      shortBreakTime,
      longBreakTime,
      formatDuration,
      focusColor,
      shortBreakColor,
      longBreakColor,
    ],
  );

  const taskBreakdown = (() => {
    const map = new Map<string, { name: string; duration: number }>();
    day.entries.forEach((entry) => {
      if (entry.type === "focus") {
        const name = entry.taskName || "Unknown Task";
        const existing = map.get(name) || { name, duration: 0 };
        existing.duration += entry.duration;
        map.set(name, existing);
      }
    });
    return Array.from(map.values()).sort((a, b) => b.duration - a.duration);
  })();

  const totalFocusTime = focusTime;

  const handleCapture = async () => {
    if (!modalRef.current) return;
    try {
      setIsCapturing(true);
      // Wait for React to render the capture state (hide buttons)
      await new Promise((resolve) => setTimeout(resolve, 100));

      const dataUrl = await captureElementToPng(modalRef.current);

      const link = document.createElement("a");
      const timeString = format(new Date(), "HH-mm-ss");
      link.download = `focus-summary-${day.dateKey}_${timeString}.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast.success("Screenshot saved!");
    } catch (err) {
      console.error("Screenshot failed", err);
      toast.error("Failed to capture screenshot");
    } finally {
      setIsCapturing(false);
    }
  };

  return (
    <ModalWrapper open={open} onClose={onClose}>
      {/* 1. Outer Shell: Handles shadows and rounded corners without clipping them */}
      <div
        ref={modalRef}
        data-accent={settings?.accent || "default"}
        className={cn(
          "w-full max-w-4/5 sm:max-w-md flex flex-col relative scrollbar-none glass",
          isCapturing ? "" : "max-h-[80vh] rounded-3xl",
        )}
      >
        {/* 2. Clipping Layer: Handles overflow and hides the blurred edges */}
        <div
          className={cn(
            "relative flex-1 flex flex-col min-h-0 overflow-hidden",
            isCapturing ? "" : "rounded-3xl",
          )}
        >
          {isColor(background) ? (
            <>
              <div
                className="absolute z-0 inset-0"
                style={{ backgroundColor: background }}
              />
              <div
                className={cn(
                  "absolute z-0 inset-0 glass",
                  isCapturing ? "" : "rounded-3xl",
                )}
              />
            </>
          ) : (
            <>
              {/* Solid base to prevent transparent edge bleed */}
              <div className="absolute z-0 inset-0 bg-background" />

              {/* Blurred wallpaper background */}
              <div
                style={{ backgroundImage: `url(${background})` }}
                className="absolute z-0 inset-0 bg-cover bg-center blur-sm scale-105"
              />

              {/* Theme-aware overlay so content remains readable */}
              <div className="absolute z-0 inset-0 bg-background/50" />

              {/* Glass surface styles (tint, blur/saturation, rim) */}
              <div
                className={cn(
                  "absolute z-0 inset-0 glass",
                  isCapturing ? "" : "rounded-3xl",
                )}
              />
            </>
          )}

          {/* 3. Scrollable Content Layer */}
          <div
            className={cn(
              "relative z-10 flex-1 flex flex-col p-5 gap-5",
              isCapturing ? "" : "overflow-y-auto scrollbar-none",
            )}
          >
            <ModalHeader
              title="Daily Summary"
              onClose={onClose}
              hideClose={isCapturing}
            />

            <div className="w-full flex flex-col items-center gap-3 py-1">
              <div className="relative flex items-center justify-center rounded-full size-56 glass">
                <CircularProgressBar
                  size={200}
                  strokeWidth={10}
                  gap={4}
                  segments={segments}
                  showTrack={false}
                >
                  <Typography
                    as="div"
                    variant="2xl"
                    weight="bold"
                    className="text-primary tabular-nums leading-tight m-0 text-center"
                  >
                    {formatDuration(totalFocusTime)}
                  </Typography>

                  <Typography
                    as="div"
                    variant="xs"
                    className="text-muted-foreground m-0 text-center"
                  >
                    Total focus time
                  </Typography>
                </CircularProgressBar>
              </div>

              {/* Session type breakdown indicators */}
              <div className="flex items-center justify-center flex-wrap gap-x-3.5 gap-y-1.5 text-xs">
                <div className="flex items-center gap-1.5">
                  <span
                    className="size-2 rounded-full shrink-0"
                    style={{ backgroundColor: focusColor }}
                  />
                  <Typography
                    variant="xs"
                    className="text-muted-foreground"
                  >
                    Focus:{" "}
                    <span className="font-semibold text-foreground tabular-nums">
                      {formatDuration(focusTime)}
                    </span>
                  </Typography>
                </div>
                <div className="flex items-center gap-1.5">
                  <span
                    className="size-2 rounded-full shrink-0"
                    style={{ backgroundColor: shortBreakColor }}
                  />
                  <Typography
                    variant="xs"
                    className="text-muted-foreground"
                  >
                    Short:{" "}
                    <span className="font-semibold text-foreground tabular-nums">
                      {formatDuration(shortBreakTime)}
                    </span>
                  </Typography>
                </div>
                <div className="flex items-center gap-1.5">
                  <span
                    className="size-2 rounded-full shrink-0"
                    style={{ backgroundColor: longBreakColor }}
                  />
                  <Typography
                    variant="xs"
                    className="text-muted-foreground"
                  >
                    Long:{" "}
                    <span className="font-semibold text-foreground tabular-nums">
                      {formatDuration(longBreakTime)}
                    </span>
                  </Typography>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex-center-between">
                <Typography
                  variant="xs"
                  weight="semibold"
                  className="text-muted-foreground"
                >
                  Tasks
                </Typography>
                <Typography variant="xxs" weight="medium">
                  {fullDate}
                </Typography>
              </div>

              {taskBreakdown.length > 0 ? (
                <div className="flex flex-col gap-5">
                  {taskBreakdown.map((task) => {
                    const percentage =
                      totalFocusTime > 0
                        ? (task.duration / totalFocusTime) * 100
                        : 0;
                    return (
                      <div key={task.name} className="flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <Typography
                            variant="xs"
                            weight="medium"
                            className="truncate pr-2"
                          >
                            {task.name}
                          </Typography>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Typography
                              variant="sm"
                              weight="semibold"
                              className="text-primary tabular-nums"
                            >
                              {formatDuration(task.duration)}
                            </Typography>
                          </div>
                        </div>
                        <ProgressBar
                          value={percentage}
                          fillStyle={{ backgroundColor: primaryColor }}
                        />
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex-center py-6">
                  <Typography
                    variant="sm"
                    className="text-muted-foreground"
                  >
                    No focus sessions recorded.
                  </Typography>
                </div>
              )}
            </div>

            {/* Screenshot Button (Hidden during capture) */}
            {!isCapturing && (
              <Button
                variant="primary-active"
                size="sm"
                className="w-full mt-2"
                onClick={handleCapture}
                leftIcon={<ScanSquareIcon className="size-4" />}
              >
                Take screenshot
              </Button>
            )}
          </div>
        </div>
      </div>
    </ModalWrapper>
  );
}
