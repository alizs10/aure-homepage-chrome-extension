import { useMemo, useState, type ReactNode } from "react";
import { Button } from "@aure/ui/button";
import { Tabs, TabsList, TabsTab } from "@aure/ui/tabs";
import { Typography } from "@aure/ui/typography";
import { copyToClipboard } from "@/helpers";
import { toast } from "@aure/ui/toast";
import {
    CalendarIcon,
    CheckIcon,
    CheckSquareIcon,
    CopyIcon,
    FileTextIcon,
    PaletteIcon,
    SearchIcon,
    SmileIcon,
    TimerIcon
} from 'lucide-react';
import { SettingCard } from "../../shared";

type CommandCategory = "all" | "search" | "notes" | "mood" | "calendar" | "theme" | "pomodoro";

const CATEGORIES: { id: CommandCategory; label: string }[] = [
    { id: "all", label: "All" },
    { id: "search", label: "Search" },
    { id: "notes", label: "Notes & Tasks" },
    { id: "mood", label: "Mood" },
    { id: "calendar", label: "Calendar" },
    { id: "theme", label: "Theme" },
    { id: "pomodoro", label: "Pomodoro" },
];

function ExampleBlock({
    examples,
}: {
    examples: { label?: string; command: string; suffix?: string }[];
}) {
    const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

    const handleCopy = async (command: string, idx: number) => {
        await copyToClipboard(command);
        setCopiedIdx(idx);
        toast.success(`Copied "${command}"`);
        setTimeout(() => setCopiedIdx(null), 1500);
    };

    return (
        <div className="px-4 py-2.5 bg-secondary/50 rounded-3xl font-mono text-xs text-muted-foreground flex flex-col gap-y-1.5 break-words">
            {examples.map((ex, idx) => (
                <div key={idx} className="flex items-center justify-between gap-x-2">
                    <span className="min-w-0">
                        {ex.label && <span>{ex.label} </span>}
                        <span className="text-foreground">{ex.command}</span>
                        {ex.suffix && <span> {ex.suffix}</span>}
                    </span>
                    <Button
                        type="button"
                        size="icon-xs"
                        variant="ghost"
                        onClick={() => handleCopy(ex.command, idx)}
                        aria-label={`Copy ${ex.command}`}
                        title="Copy command"
                        className="shrink-0"
                    >
                        {copiedIdx === idx ? (
                            <CheckIcon className="size-3.5 text-success" />
                        ) : (
                            <CopyIcon className="size-3.5" />
                        )}
                    </Button>
                </div>
            ))}
        </div>
    );
}

interface CommandItem {
    id: string;
    category: Exclude<CommandCategory, "all">;
    Icon: typeof SearchIcon;
    syntax: ReactNode;
    description: ReactNode;
    blocks: { label?: string; command: string; suffix?: string }[][];
}

const COMMAND_ITEMS: CommandItem[] = [
    {
        id: "search",
        category: "search",
        Icon: SearchIcon,
        syntax: <><span className="font-mono text-primary">@&lt;engine&gt;</span> &lt;query&gt;</>,
        description: (
            <>
                Performs a one-time search using a specific search engine with real-time suggestions. Supported engines: <span className="font-semibold text-foreground">@chatgpt</span>, <span className="font-semibold text-foreground">@google</span>, <span className="font-semibold text-foreground">@duckduckgo</span>, <span className="font-semibold text-foreground">@brave</span>, <span className="font-semibold text-foreground">@bing</span>, <span className="font-semibold text-foreground">@yandex</span>, <span className="font-semibold text-foreground">@gerdoo</span>.
            </>
        ),
        blocks: [
            [{ label: "Example:", command: "@chatgpt how to build a browser extension" }],
            [{ label: "Shorter:", command: "@gpt how to build a browser extension" }],
        ],
    },
    {
        id: "note",
        category: "notes",
        Icon: FileTextIcon,
        syntax: <><span className="font-mono text-primary">/note</span> &lt;content&gt;</>,
        description: "Creates a new note in your Notes & Tasks widget.",
        blocks: [
            [{ label: "Example:", command: "/note Buy groceries for dinner" }],
            [{ label: "Shorter:", command: "/n Buy groceries for dinner" }],
        ],
    },
    {
        id: "task",
        category: "notes",
        Icon: CheckSquareIcon,
        syntax: <><span className="font-mono text-primary">/task</span> &lt;content&gt;</>,
        description: "Adds a new task to your Notes & Tasks widget.",
        blocks: [
            [{ label: "Example:", command: "/task Finish the project report" }],
            [{ label: "Shorter:", command: "/t Finish the project report" }],
        ],
    },
    {
        id: "mood",
        category: "mood",
        Icon: SmileIcon,
        syntax: <><span className="font-mono text-primary">/mood</span> &lt;mood&gt;</>,
        description: (
            <>
                Logs your mood for today. Valid moods: <span className="font-semibold text-foreground">great</span>, <span className="font-semibold text-foreground">good</span>, <span className="font-semibold text-foreground">okay</span>, <span className="font-semibold text-foreground">meh</span>, <span className="font-semibold text-foreground">bad</span>. (Automatically updates if a mood is already logged for today).
            </>
        ),
        blocks: [
            [{ label: "Example:", command: "/mood great" }],
            [{ label: "Shorter:", command: "/m great" }],
        ],
    },
    {
        id: "calendar",
        category: "calendar",
        Icon: CalendarIcon,
        syntax: <><span className="font-mono text-primary">/cal</span> &lt;date&gt; &lt;content&gt;</>,
        description: (
            <>
                Adds a note to your calendar. The date can be <span className="font-semibold text-foreground">today</span>, <span className="font-semibold text-foreground">MM-DD</span>, or <span className="font-semibold text-foreground">YYYY-MM-DD</span>.
            </>
        ),
        blocks: [
            [
                { command: "/cal today Team meeting at 3 PM" },
                { command: "/cal 12-25 Christmas Day!" },
                { command: "/cal 2024-01-01 New Year's Resolution" },
            ],
            [
                { label: "Shorter:", command: "/c today Team meeting at 3 PM" },
                { label: "Shorter:", command: "/c 12-25 Christmas Day!" },
            ],
        ],
    },
    {
        id: "theme",
        category: "theme",
        Icon: PaletteIcon,
        syntax: <><span className="font-mono text-primary">/theme</span> &lt;mode&gt;</>,
        description: (
            <>
                Quickly switches the app theme. Valid modes: <span className="font-semibold text-foreground">dark</span>, <span className="font-semibold text-foreground">light</span>, or <span className="font-semibold text-foreground">system</span>.
            </>
        ),
        blocks: [[{ label: "Example:", command: "/theme dark" }]],
    },
    {
        id: "pomodoro",
        category: "pomodoro",
        Icon: TimerIcon,
        syntax: <><span className="font-mono text-primary">/pomo</span> &lt;action&gt;</>,
        description: (
            <>
                Controls the Pomodoro timer. Valid actions: <span className="font-semibold text-foreground">start</span>, <span className="font-semibold text-foreground">pause</span>, <span className="font-semibold text-foreground">resume</span>, <span className="font-semibold text-foreground">reset</span>, <span className="font-semibold text-foreground">break</span>, <span className="font-semibold text-foreground">focus</span>, <span className="font-semibold text-foreground">reset-cycle</span>, <span className="font-semibold text-foreground">create</span>.
            </>
        ),
        blocks: [
            [
                { command: "/pomo start", suffix: "- Starts the timer (requires selected task)" },
                { command: "/pomo pause", suffix: "- Pauses the timer" },
                { command: "/pomo resume", suffix: "- Resumes the timer" },
                { command: "/pomo reset", suffix: "- Resets current session" },
                { command: "/pomo break", suffix: "- Skips to break (or completes focus early)" },
                { command: "/pomo focus", suffix: "- Skips to focus (or completes break early)" },
                { command: "/pomo create <name>", suffix: "- Creates and selects a new task" },
            ],
            [
                { label: "Shorter:", command: "/p start" },
                { label: "Shorter:", command: "/p create Read a book" },
            ],
        ],
    },
];

export default function CommandsTabDetails() {
    const [activeCategory, setActiveCategory] = useState<CommandCategory>("all");

    const filteredCommands = useMemo(() => {
        if (activeCategory === "all") return COMMAND_ITEMS;
        return COMMAND_ITEMS.filter((item) => item.category === activeCategory);
    }, [activeCategory]);

    return (
        <div className="h-fit flex-1 flex flex-col gap-y-6">
            {/* Header Section */}
            <Typography variant="sm" className="text-muted-foreground">
                Quickly interact with your widgets and settings using simple text commands.
                Type <span className="font-mono bg-muted px-1.5 py-0.5 rounded text-primary">/</span> for widget actions or <span className="font-mono bg-muted px-1.5 py-0.5 rounded text-primary">@</span> to search with a specific engine.
            </Typography>

            {/* Category Filter Tabs */}
            <Tabs<CommandCategory>
                value={activeCategory}
                onValueChange={setActiveCategory}
                size="sm"
                className="flex flex-col gap-y-4"
            >
                <TabsList className="w-full sm:w-fit overflow-x-auto scrollbar-none">
                    {CATEGORIES.map((cat) => (
                        <TabsTab key={cat.id} value={cat.id}>
                            {cat.label}
                        </TabsTab>
                    ))}
                </TabsList>

                {/* Commands List */}
                <div className="flex flex-col gap-y-4">
                    {filteredCommands.map((cmd) => (
                        <SettingCard key={cmd.id} className="gap-y-2">
                            <div className="flex-row-center gap-x-2">
                                <cmd.Icon className="size-5 text-primary shrink-0" />
                                <Typography variant="md" weight="semibold">
                                    {cmd.syntax}
                                </Typography>
                            </div>
                            <Typography variant="sm" className="text-muted-foreground">
                                {cmd.description}
                            </Typography>
                            {cmd.blocks.map((examples, i) => (
                                <ExampleBlock key={i} examples={examples} />
                            ))}
                        </SettingCard>
                    ))}
                </div>
            </Tabs>
        </div>
    );
}