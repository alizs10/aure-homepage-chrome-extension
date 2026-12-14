import { z } from "zod";

export const wizardSchema = z.object({
    name: z
        .string()
        .trim()
        .min(2, "Please enter at least 2 characters."),

    theme: z.enum(["light", "dark", "system"]),
    wallpaper: z.string(),
    wallpaper_brightness: z.string().optional(),
    wallpaper_blur: z.string().optional(),
    accent: z.string().optional(),
    blur: z.string().optional(),
    saturation: z.string().optional(),
    ui_style: z.enum(["glass", "solid"]).optional(),
    glass_bg_color: z.string().optional(),
    glass_bg_opacity: z.number().optional(),
    solid_bg_color: z.string().optional(),
    search_engine: z.string().optional(),
    open_search_in_new_tab: z.boolean().optional(),
    enable_ip_checker: z.boolean().optional(),
});

export type WizardFormValues = z.infer<typeof wizardSchema>;
