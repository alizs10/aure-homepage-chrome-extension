import { useState } from "react";
import { Trash2Icon } from "lucide-react";
import { Button } from "@aure/ui/button";
import { ConfirmDialog } from "@aure/ui/dialog";
import { toast } from "@aure/ui/toast";
import { isColor } from "@/features/wallpapers";
import { ItemTooltip } from "@aure/ui/item-tooltip";
import { Badge, type BadgeProps } from "@aure/ui/badge";

interface WallpaperCardProps {
  lightVariant?: string;
  darkVariant?: string;
  name: string;
  description?: string;
  showName?: boolean;
  badgeVariant?: BadgeProps["variant"];
  badgeSize?: BadgeProps["size"];
  isActive: boolean;
  onSelect: () => void;
  deletable?: boolean;
  onDelete?: () => void;
}

export default function WallpaperCard({
  lightVariant,
  darkVariant,
  name,
  description,
  showName = false,
  badgeVariant = "secondary",
  badgeSize = "sm",
  isActive,
  onSelect,
  deletable,
  onDelete,
}: WallpaperCardProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const isDarkColor = isColor(darkVariant);
  const isLightColor = isColor(lightVariant);

  const card = (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={isActive}
      aria-label={`Select ${name} wallpaper`}
      onClick={() => onSelect()}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
      className={`${isActive ? "outline-primary" : "outline-transparent hover:outline-primary focus-visible:outline-primary"} outline-2 p-1 rounded-[28px] cursor-pointer`}
    >
      <div className="relative group aspect-video rounded-3xl overflow-hidden cursor-pointer border border-border/40">
        <div
          style={{
            background: darkVariant
              ? isDarkColor
                ? darkVariant
                : `url(${darkVariant})`
              : "none",
            backgroundSize: isDarkColor ? undefined : "cover",
            backgroundPosition: isDarkColor ? undefined : "center",
            backgroundRepeat: isDarkColor ? undefined : "no-repeat",
          }}
          className="relative aspect-video bg-secondary/50"
        >
          {lightVariant &&
            (isLightColor ? (
              <div
                style={{
                  backgroundColor: lightVariant,
                  ...(darkVariant
                    ? {
                      clipPath: "polygon(0 0, 0 0, 100% 100%, 0% 100%)",
                    }
                    : undefined),
                }}
                className="w-full h-full"
              />
            ) : (
              <img
                src={lightVariant}
                alt={name}
                className="w-full h-full object-cover"
                style={
                  darkVariant
                    ? {
                      clipPath: "polygon(0 0, 0 0, 100% 100%, 0% 100%)",
                    }
                    : undefined
                }
              />
            ))}
        </div>

        {showName && (
          <div className="absolute bottom-3 left-3 pointer-events-none">
            <Badge
              size={badgeSize}
              variant={badgeVariant}
              className="text-foreground"
              surfaceStyle="solid"
            >
              {name}
            </Badge>
          </div>
        )}

        {/* Delete button appears on hover/focus and on touch screens ONLY for custom wallpapers */}
        {deletable && (
          <Button
            size="icon-sm"
            variant="destructive"
            aria-label={`Delete ${name} wallpaper`}
            title="Delete wallpaper"
            onClick={(e) => {
              e.stopPropagation(); // Prevent triggering the parent onClick
              setConfirmOpen(true);
            }}
            onKeyDown={(e) => {
              e.stopPropagation();
            }}
            className="absolute top-3 left-3 p-1.5 bg-background/80 backdrop-blur-sm rounded-full opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity"
          >
            <Trash2Icon className="size-4 text-destructive" />
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {description ? (
        <ItemTooltip title={name} subtitle={description}>
          {card}
        </ItemTooltip>
      ) : (
        card
      )}

      {deletable && (
        <ConfirmDialog
          open={confirmOpen}
          onClose={() => setConfirmOpen(false)}
          onCancel={() => setConfirmOpen(false)}
          onConfirm={() => {
            if (onDelete) {
              onDelete();
              toast.info("Wallpaper removed!");
            }
            setConfirmOpen(false);
          }}
          title="Delete custom wallpaper?"
          description="This custom wallpaper will be permanently removed from your library."
          cancelText="Cancel"
          confirmText="Delete"
          confirmVariant="destructive"
        />
      )}
    </>
  );
}
