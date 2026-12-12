import { useEffect, useState } from "react";
import { ImagePlusIcon } from "lucide-react";

import WallpaperCard from "@/components/common/WallpaperCard";
import { Button } from "@aure/ui/button";
import { Typography } from "@aure/ui/typography";
import AddWallpaperModal from "@/components/settings/components/tabs-details/preferences-tab-details/modals/AddWallpaperModal";
import { DEFAULT_WALLPAPERS, SOLID_COLOR_WALLPAPERS, useWallpaperStore } from "@/features/wallpapers";
import { cn } from "@/lib/util";

export const SETTINGS_WALLPAPER_GRID_COLS =
    "grid-cols-2 sm:grid-cols-3 md:grid-cols-2 lg:grid-cols-3 gap-2 lg:gap-4 p-1";

export interface WallpaperPickerProps {
    value?: string;
    onSelect: (wallpaperId: string) => void;
    headerAction?: boolean;
    showAddInGrid?: boolean;
    gridClassName?: string;
    className?: string;
}

export default function WallpaperPicker({
    value = "default",
    onSelect,
    headerAction = false,
    showAddInGrid = false,
    gridClassName,
    className,
}: WallpaperPickerProps) {
    const [open, setOpen] = useState(false);
    const { customWallpapers, fetchWallpapers, deleteWallpaper } = useWallpaperStore();

    useEffect(() => {
        fetchWallpapers();
    }, [fetchWallpapers]);

    const allWallpapers = [...DEFAULT_WALLPAPERS, ...customWallpapers];

    const isWallpaperActive = (wpId: string) => {
        if (value === wpId) return true;
        if ((!value || value === "default") && wpId === "default") return true;
        return false;
    };

    const handleDelete = async (id: string) => {
        await deleteWallpaper(id);
        if (value === id) {
            onSelect("default");
        }
    };

    const handleWallpaperAdded = (newId: string) => {
        onSelect(newId);
    };

    return (
        <div className={cn("flex flex-col gap-y-4", className)}>
            {/* --- Photos / Wallpapers Section --- */}
            <div className="flex flex-col gap-y-2">
                {headerAction ? (
                    <div className="flex-center-between px-1">
                        <Typography as="h4" variant="sm" weight="semibold">
                            Wallpapers
                        </Typography>

                        <Button
                            leftIcon={<ImagePlusIcon className="size-4" />}
                            onClick={() => setOpen(true)}
                        >
                            <Typography as="span" variant="xs">
                                Add Wallpaper
                            </Typography>
                        </Button>
                    </div>
                ) : (
                    <Typography as="h4" variant="sm" weight="medium" className="text-muted-foreground px-1">
                        Wallpapers
                    </Typography>
                )}

                <div
                    className={cn(
                        "grid",
                        gridClassName || SETTINGS_WALLPAPER_GRID_COLS
                    )}
                >
                    {allWallpapers.map((wp) => (
                        <WallpaperCard
                            key={wp.id}
                            lightVariant={wp.variants.light}
                            darkVariant={wp.variants.dark}
                            name={wp.name}
                            description={wp.description}
                            isActive={isWallpaperActive(wp.id)}
                            onSelect={() => onSelect(wp.id)}
                            deletable={wp.id !== "default"}
                            onDelete={() => handleDelete(wp.id)}
                        />
                    ))}

                    {showAddInGrid && (
                        <button
                            type="button"
                            onClick={() => setOpen(true)}
                            className="aspect-video rounded-3xl bg-secondary/50 border-2 border-border hover:border-primary focus-visible:outline-2 focus-visible:outline-primary transition-colors flex flex-col items-center justify-center gap-y-4 cursor-pointer overflow-hidden relative"
                        >
                            <ImagePlusIcon className="size-6 xl:size-10 text-muted-foreground" />
                            <Typography className="text-nowrap" variant="14-12-10-12-14" weight="medium">
                                Add Your Own Wallpaper
                            </Typography>
                        </button>
                    )}
                </div>
            </div>

            {/* --- Solid Colors Section --- */}
            <div className="flex flex-col gap-y-2">
                <Typography as="h5" variant="xs" weight="medium" className="text-muted-foreground px-1">
                    Solid Colors
                </Typography>

                <div
                    className={cn(
                        "grid",
                        gridClassName || SETTINGS_WALLPAPER_GRID_COLS
                    )}
                >
                    {SOLID_COLOR_WALLPAPERS.map((wp) => (
                        <WallpaperCard
                            key={wp.id}
                            lightVariant={wp.variants.light}
                            darkVariant={wp.variants.dark}
                            name={wp.name}
                            description={wp.description}
                            showName={true}
                            isActive={isWallpaperActive(wp.id)}
                            onSelect={() => onSelect(wp.id)}
                            deletable={false}
                        />
                    ))}
                </div>
            </div>

            {open && (
                <AddWallpaperModal
                    open={open}
                    onClose={() => setOpen(false)}
                    onWallpaperChange={handleWallpaperAdded}
                />
            )}
        </div>
    );
}
