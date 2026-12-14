import { getTopSites, type TopSite } from "@/lib/browser/top-sites";
import browser from "webextension-polyfill";
import { commands } from "@/lib/commands";
import { useCallback, useEffect, useRef, useState, useMemo } from "react";
import { Typography } from "@aure/ui/typography";
import { Badge } from "@aure/ui/badge";
import { Button } from "@aure/ui/button";
import { SparklesIcon } from "lucide-react";
import { toast } from "@aure/ui/toast";
import {
  checkHostPermissions,
  requestHostPermissions,
  subscribePermissionsChange,
} from "@/lib/browser";
import { sliceText } from "@/helpers";
import { useFavoritesStore, useFoldersStore } from "@/features/bookmarks";
import { isValidUrl } from "./helpers/search";
import type { ComponentProps } from "react";
import { cn } from "@/lib/util";
import { useSettingsStore } from "@/stores";
import {
  getSearchEngine,
  parseEngineCommand,
  filterSearchEngines,
} from "@/constants/searchEngines";

export interface Suggestion {
  id: string | number;
  url: string;
  label: string;
  description?: string;
  source:
  | "google"
  | "top-sites"
  | "command"
  | "history"
  | "favorite"
  | "folder"
  | "direct"
  | "engine";
}

const BADGE_CONFIG: Record<
  Suggestion["source"],
  { variant: ComponentProps<typeof Badge>["variant"]; label: string }
> = {
  google: { variant: "lime", label: "Search" },
  "top-sites": { variant: "cherry", label: "Top Site" },
  command: { variant: "default", label: "Command" },
  favorite: { variant: "orchid", label: "Favorite" },
  folder: { variant: "ocean", label: "Folder" },
  history: { variant: "secondary", label: "History" },
  direct: { variant: "tangerine", label: "Go" },
  engine: { variant: "ocean", label: "Engine" },
};

function getMatchScore(suggestion: Suggestion, query: string): number {
  if (suggestion.source === "command" || suggestion.source === "engine") {
    return 0;
  }

  if (suggestion.source === "direct") {
    return 1000;
  }

  const q = query.toLowerCase().trim();
  if (!q) return 0;

  const label = suggestion.label.toLowerCase().trim();
  let url = "";
  let host = "";
  try {
    if (suggestion.url && suggestion.url !== "#") {
      const parsed = new URL(
        suggestion.url.startsWith("http")
          ? suggestion.url
          : `https://${suggestion.url}`,
      );
      host = parsed.hostname.toLowerCase().replace(/^www\./, "");
      url = suggestion.url.toLowerCase();
    }
  } catch {
    url = (suggestion.url || "").toLowerCase();
    host = url;
  }

  let score: number;

  if (label === q) {
    score = 500;
  } else if (host === q) {
    score = 480;
  } else if (label.startsWith(q)) {
    score = 400;
  } else if (host.startsWith(q)) {
    score = 380;
  } else if (label.split(/[\s\-_/|:]+/).some((word) => word.startsWith(q))) {
    score = 300;
  } else if (label.includes(q)) {
    score = 200;
  } else if (host.includes(q)) {
    score = 150;
  } else if (url.includes(q)) {
    score = 100;
  } else {
    score = 50;
  }

  if (suggestion.source === "top-sites") {
    score += 8;
  } else if (suggestion.source === "favorite") {
    score += 7;
  } else if (suggestion.source === "folder") {
    score += 6;
  } else if (suggestion.source === "history") {
    score += 5;
  } else if (suggestion.source === "google") {
    score += 1;
  }

  return score;
}

interface SuggestionsProps {
  searchValue: string;
  isCommandMode: boolean;
  selectedIndex: number; // 🌟 Controlled by parent
  onIndexChange: (index: number | ((prev: number) => number)) => void; // 🌟 Controlled by parent
  onSuggestionSelect?: (suggestion: Suggestion) => void;
  onHighlight?: (suggestion: Suggestion | null) => void;
}

export default function Suggestions({
  searchValue,
  isCommandMode,
  selectedIndex,
  onIndexChange,
  onSuggestionSelect,
  onHighlight,
}: SuggestionsProps) {
  const [topSites, setTopSites] = useState<TopSite[]>([]);
  const [historySuggestions, setHistorySuggestions] = useState<Suggestion[]>(
    [],
  );
  const [engineSuggestions, setEngineSuggestions] = useState<Suggestion[]>([]);

  const searchEngine =
    useSettingsStore((state) => state.settings?.search_engine) ?? "google";
  const activeEngine = getSearchEngine(searchEngine);

  const favorites = useFavoritesStore((state) => state.data);
  const folders = useFoldersStore((state) => state.data);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLLIElement | null)[]>([]);
  const [isScrolled, setIsScrolled] = useState(false);

  const updateScrollState = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    setIsScrolled(el.scrollTop > 4);
  }, []);

  const folderWebsites = useMemo(() => {
    const sites: { url: string; title: string; folderTitle: string }[] = [];
    folders.forEach((folder) => {
      folder.websites.forEach((site) => {
        sites.push({
          url: site.url,
          title: site.title,
          folderTitle: folder.title,
        });
      });
    });
    return sites;
  }, [folders]);

  const parsedEngine = useMemo(
    () => parseEngineCommand(searchValue),
    [searchValue],
  );
  const isEngineMode = parsedEngine.isEngineMode;
  const targetEngine = parsedEngine.engine;
  const currentActiveEngine = targetEngine ?? activeEngine;

  const requiredOrigins = useMemo(() => {
    return currentActiveEngine.suggestOrigins &&
      currentActiveEngine.suggestOrigins.length > 0
      ? currentActiveEngine.suggestOrigins
      : ["https://suggestqueries.google.com/*"];
  }, [currentActiveEngine]);

  const [hasPermission, setHasPermission] = useState<boolean>(true);

  useEffect(() => {
    getTopSites().then(setTopSites);
  }, []);

  useEffect(() => {
    let isMounted = true;
    checkHostPermissions(requiredOrigins).then((has) => {
      if (isMounted) setHasPermission(has);
    });
    const unsubscribe = subscribePermissionsChange(() => {
      checkHostPermissions(requiredOrigins).then((has) => {
        if (isMounted) setHasPermission(has);
      });
    });
    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [requiredOrigins]);

  const handleGrantPermission = useCallback(
    async (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const granted = await requestHostPermissions(requiredOrigins);
      if (granted) {
        setHasPermission(true);
        toast.success(
          `Live ${currentActiveEngine.name} search suggestions enabled!`,
        );
      }
    },
    [requiredOrigins, currentActiveEngine],
  );

  const query = searchValue.toLowerCase().trim();
  const rawQuery = searchValue.trim();

  const isEngineQueryMode = isEngineMode && !!targetEngine;
  const effectiveQuery = isEngineQueryMode ? parsedEngine.query : rawQuery;

  const shouldFetchHistory = !isCommandMode && !isEngineMode;
  const shouldFetchEngineSuggestions =
    !isCommandMode &&
    effectiveQuery.length > 0 &&
    !isValidUrl(effectiveQuery) &&
    hasPermission;

  if (!shouldFetchHistory && historySuggestions.length > 0)
    setHistorySuggestions([]);
  if (!shouldFetchEngineSuggestions && engineSuggestions.length > 0)
    setEngineSuggestions([]);

  const localSuggestions = useMemo(() => {
    if (isCommandMode) {
      const cmdQuery = searchValue.slice(1).toLowerCase().trim();
      if (!cmdQuery) {
        return commands.map((cmd) => ({
          id: cmd.id,
          url: "#",
          label: cmd.label,
          description: cmd.description,
          source: "command" as const,
        }));
      }
      return commands
        .filter(
          (cmd) =>
            cmd.keywords.some((keyword) => keyword.includes(cmdQuery)) ||
            cmd.label.toLowerCase().includes(cmdQuery),
        )
        .map((cmd) => ({
          id: cmd.id,
          url: "#",
          label: cmd.label,
          description: cmd.description,
          source: "command" as const,
        }));
    }

    if (isEngineMode) {
      if (!parsedEngine.hasSpace || !targetEngine) {
        const filtered = filterSearchEngines(parsedEngine.trigger);
        return filtered.map((engine) => ({
          id: `engine-choice-${engine.id}`,
          url: engine.url,
          label: `@${engine.id}`,
          description: `${engine.name} - ${engine.description}`,
          source: "engine" as const,
        }));
      }

      if (!parsedEngine.query) {
        return [
          {
            id: "engine-prompt",
            url: targetEngine.url,
            label: `Search with ${targetEngine.name}`,
            description: targetEngine.description || targetEngine.url,
            source: "engine" as const,
          },
        ];
      }

      return [
        {
          id: "direct-engine-search",
          url: targetEngine.queryUrl(parsedEngine.query),
          label: `Search "${parsedEngine.query}"`,
          description: targetEngine.queryUrl(parsedEngine.query),
          source: "google" as const,
        },
      ];
    }

    const combined: Suggestion[] = [];

    if (isValidUrl(searchValue)) {
      const cleanUrl = searchValue.startsWith("http")
        ? searchValue
        : `https://${searchValue}`;
      combined.push({
        id: "direct",
        url: cleanUrl,
        label: `Go to ${searchValue}`,
        description: "Direct Navigation",
        source: "direct",
      });
    }

    const limit = query.length === 0 ? 5 : 10;

    const filteredTopSites = topSites
      .filter(
        (site) =>
          site.title?.toLowerCase().includes(query) ||
          site.url.toLowerCase().includes(query),
      )
      .slice(0, limit);

    filteredTopSites.forEach((site, index) => {
      combined.push({
        id: `top-${index}`,
        url: site.url,
        label: site.title || site.url,
        description: site.url,
        source: "top-sites",
      });
    });

    const filteredFavorites = favorites
      .filter(
        (fav) =>
          fav.title.toLowerCase().includes(query) ||
          fav.url.toLowerCase().includes(query),
      )
      .slice(0, limit);

    filteredFavorites.forEach((fav) => {
      combined.push({
        id: `fav-${fav.id}`,
        url: fav.url,
        label: fav.title,
        description: fav.url,
        source: "favorite",
      });
    });

    const filteredFolderSites = folderWebsites
      .filter(
        (site) =>
          site.title.toLowerCase().includes(query) ||
          site.url.toLowerCase().includes(query),
      )
      .slice(0, limit);

    filteredFolderSites.forEach((site, index) => {
      combined.push({
        id: `folder-${index}`,
        url: site.url,
        label: site.title,
        description: `${site.folderTitle} Folder`,
        source: "folder",
      });
    });

    return combined;
  }, [
    searchValue,
    isCommandMode,
    isEngineMode,
    parsedEngine,
    targetEngine,
    topSites,
    favorites,
    folderWebsites,
    query,
  ]);

  useEffect(() => {
    if (!shouldFetchHistory) return;
    let isCancelled = false;
    const historyApi =
      typeof browser !== "undefined" && browser.history
        ? browser.history
        : typeof chrome !== "undefined"
          ? chrome.history
          : null;
    if (!historyApi) return;

    const searchOptions: {
      text: string;
      startTime: number;
      maxResults?: number;
    } = {
      text: query,
      startTime: 0,
    };
    if (query.length === 0) {
      searchOptions.maxResults = 30;
    }

    historyApi
      .search(searchOptions)
      .then((historyItems) => {
        if (isCancelled) return;
        const items: Suggestion[] = [];
        const seenUrls = new Set<string>();

        const sorted = [...historyItems].sort(
          (a, b) => (b.lastVisitTime ?? 0) - (a.lastVisitTime ?? 0),
        );

        for (const item of sorted) {
          if (!item.url) continue;
          const url = item.url.trim();
          if (
            !url ||
            url.startsWith("chrome://") ||
            url.startsWith("chrome-extension://") ||
            url.startsWith("moz-extension://") ||
            url.startsWith("edge://") ||
            url.startsWith("about:") ||
            url.startsWith("javascript:")
          ) {
            continue;
          }

          const normalized = url.replace(/\/$/, "");
          if (seenUrls.has(normalized)) continue;
          seenUrls.add(normalized);

          items.push({
            id: `history-${item.id || items.length}`,
            url: item.url,
            label: item.title || item.url,
            description: item.url,
            source: "history",
          });

          if (query.length === 0 && items.length >= 5) break;
        }

        setHistorySuggestions(items);
      })
      .catch((e) => console.warn("History search failed", e));
    return () => {
      isCancelled = true;
    };
  }, [shouldFetchHistory, query]);

  useEffect(() => {
    if (!shouldFetchEngineSuggestions) return;
    const timer = setTimeout(async () => {
      try {
        const suggestUrl = currentActiveEngine.suggestUrl
          ? currentActiveEngine.suggestUrl(effectiveQuery)
          : `https://suggestqueries.google.com/complete/search?client=chrome&q=${encodeURIComponent(effectiveQuery)}`;

        const response = await fetch(suggestUrl);
        const data = await response.json();

        let stringSuggestions: string[] = [];
        if (currentActiveEngine.parseSuggestions) {
          stringSuggestions = currentActiveEngine.parseSuggestions(data);
        } else if (Array.isArray(data) && Array.isArray(data[1])) {
          stringSuggestions = data[1].filter(
            (item): item is string => typeof item === "string",
          );
        }

        const items: Suggestion[] = stringSuggestions
          .slice(0, 10)
          .map((suggestion: string, index: number) => ({
            id: `search-${index}`,
            url: currentActiveEngine.queryUrl(suggestion),
            label: suggestion,
            description: currentActiveEngine.queryUrl(suggestion),
            source: "google",
          }));
        setEngineSuggestions(items);
      } catch (error) {
        // Fallback gracefully to Google if available and engine failed
        if (currentActiveEngine.id !== "google") {
          try {
            const hasGoogle = await checkHostPermissions([
              "https://suggestqueries.google.com/*",
            ]);
            if (hasGoogle) {
              const fallbackRes = await fetch(
                `https://suggestqueries.google.com/complete/search?client=chrome&q=${encodeURIComponent(effectiveQuery)}`,
              );
              const data = await fallbackRes.json();
              if (Array.isArray(data) && Array.isArray(data[1])) {
                const items: Suggestion[] = data[1]
                  .slice(0, 10)
                  .map((suggestion: string, index: number) => ({
                    id: `search-${index}`,
                    url: currentActiveEngine.queryUrl(suggestion),
                    label: suggestion,
                    description: currentActiveEngine.queryUrl(suggestion),
                    source: "google",
                  }));
                setEngineSuggestions(items);
                return;
              }
            }
          } catch {
            // Ignore fallback errors
          }
        }
        console.error("Error fetching suggestions:", error);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [shouldFetchEngineSuggestions, effectiveQuery, currentActiveEngine]);

  const suggestions = useMemo(() => {
    if (isCommandMode || isEngineMode) {
      if (isEngineMode && targetEngine && parsedEngine.hasSpace && parsedEngine.query) {
        const engineQuery = parsedEngine.query.toLowerCase().trim();
        const filteredEngineSuggestions = engineSuggestions.filter(
          (s) => s.label.toLowerCase().trim() !== engineQuery,
        );
        return [...localSuggestions, ...filteredEngineSuggestions];
      }
      return [...localSuggestions, ...engineSuggestions];
    }

    // When the input is empty, history must be at the top (capped to 5 latest)
    if (query.length === 0) {
      const historyItems = historySuggestions.slice(0, 5);
      const historyUrls = new Set(
        historyItems
          .map((s) => s.url.replace(/\/$/, ""))
          .filter((url) => url && url !== "#"),
      );

      const filteredLocal = localSuggestions.filter(
        (l) => !historyUrls.has(l.url.replace(/\/$/, "")),
      );

      return [...historyItems, ...filteredLocal];
    }

    // When the input is not empty, order is based on best match with no count limit for history
    const allCandidates = [
      ...localSuggestions,
      ...historySuggestions,
      ...engineSuggestions,
    ];

    allCandidates.sort(
      (a, b) => getMatchScore(b, query) - getMatchScore(a, query),
    );

    const seenUrls = new Set<string>();
    const ranked: Suggestion[] = [];

    const hasDirectUrl = localSuggestions.some((s) => s.source === "direct");

    for (const item of allCandidates) {
      if (item.source === "google") {
        if (!hasDirectUrl && item.label.toLowerCase().trim() === query) {
          continue;
        }
        ranked.push(item);
        continue;
      }

      if (!item.url || item.url === "#") {
        ranked.push(item);
        continue;
      }

      const normalized = item.url.replace(/\/$/, "");
      if (seenUrls.has(normalized)) continue;
      seenUrls.add(normalized);
      ranked.push(item);
    }

    if (!hasDirectUrl) {
      const typedSuggestion: Suggestion = {
        id: "direct-search",
        url: activeEngine.queryUrl(rawQuery),
        label: rawQuery,
        description: activeEngine.queryUrl(rawQuery),
        source: "google",
      };
      return [typedSuggestion, ...ranked];
    }

    return ranked;
  }, [
    isCommandMode,
    isEngineMode,
    targetEngine,
    parsedEngine.hasSpace,
    parsedEngine.query,
    query,
    rawQuery,
    activeEngine,
    localSuggestions,
    historySuggestions,
    engineSuggestions,
  ]);

  const headerTitle = useMemo(() => {
    if (isCommandMode) return "Commands";
    if (isEngineMode) {
      if (targetEngine && parsedEngine.hasSpace) {
        return `Search with ${targetEngine.name}`;
      }
      return "Search Engines";
    }
    return "Suggestions";
  }, [isCommandMode, isEngineMode, targetEngine, parsedEngine.hasSpace]);

  const emptyStateMessage = useMemo(() => {
    if (
      isEngineMode &&
      (!parsedEngine.hasSpace || !targetEngine) &&
      parsedEngine.trigger
    ) {
      return `No search engines matching "@${parsedEngine.trigger}"`;
    }
    if (searchValue.trim().length > 0) {
      return "No matches found";
    }
    return "Start typing to see suggestions";
  }, [
    isEngineMode,
    parsedEngine.hasSpace,
    parsedEngine.trigger,
    targetEngine,
    searchValue,
  ]);

  useEffect(() => {
    updateScrollState();
  }, [suggestions, updateScrollState]);

  useEffect(() => {
    if (selectedIndex >= 0) {
      if (selectedIndex === 0)
        scrollContainerRef.current?.scrollTo({ top: 0, behavior: "instant" });
      else if (itemRefs.current[selectedIndex])
        itemRefs.current[selectedIndex]?.scrollIntoView({
          block: "nearest",
          behavior: "instant",
        });
    }
  }, [selectedIndex]);

  const handleSuggestionClick = useCallback(
    (suggestion: Suggestion) => {
      if (onSuggestionSelect) onSuggestionSelect(suggestion);
    },
    [onSuggestionSelect],
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (suggestions.length === 0) return;
      switch (e.key) {
        case "ArrowDown":
          e.preventDefault();
          onIndexChange((prev) =>
            prev < suggestions.length - 1 ? prev + 1 : prev,
          );
          break;
        case "ArrowUp":
          e.preventDefault();
          onIndexChange((prev) => (prev > 0 ? prev - 1 : prev));
          break;
        case "Tab":
        case "Enter":
          if (selectedIndex >= 0 && selectedIndex < suggestions.length) {
            e.preventDefault();
            handleSuggestionClick(suggestions[selectedIndex]);
          }
          break;
        case "Escape":
          e.preventDefault();
          onIndexChange(-1);
          break;
        default:
          break;
      }
    },
    [suggestions, selectedIndex, handleSuggestionClick, onIndexChange],
  );

  useEffect(() => {
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  useEffect(() => {
    if (selectedIndex >= 0 && selectedIndex < suggestions.length) {
      onHighlight?.(suggestions[selectedIndex]);
    } else {
      onHighlight?.(null);
    }
  }, [selectedIndex, suggestions, onHighlight]);

  if (suggestions.length === 0) {
    return (
      <div className="absolute top-full left-0 right-0 px-4 md:px-8 lg:px-10 mt-4 z-50">
        <div className="relative z-0 rounded-3xl flex flex-col overflow-hidden">
          <div
            aria-hidden="true"
            className="glass glass-overlay absolute inset-0 -z-10 rounded-[inherit] pointer-events-none"
          />
          <div className="m-[2px] rounded-[calc(1.5rem-2px)] overflow-hidden">
            <div className="p-4">
              <Typography variant="md" weight="medium">
                {headerTitle}
              </Typography>
            </div>
            <div className="p-6 flex-center">
              <Typography variant="sm" className="text-muted-foreground">
                {emptyStateMessage}
              </Typography>
            </div>
            {!isCommandMode && !hasPermission && effectiveQuery.length > 0 && (
              <div className="p-3 flex items-center justify-between gap-x-3">
                <div className="flex items-center gap-x-2 min-w-0">
                  <SparklesIcon className="size-4 text-primary shrink-0" />
                  <Typography
                    variant="xs"
                    className="text-muted-foreground truncate"
                  >
                    Enable live {currentActiveEngine.name} search completions
                  </Typography>
                </div>
                <Button
                  size="xs"
                  variant="primary"
                  onClick={handleGrantPermission}
                  className="shrink-0 text-xs"
                >
                  Grant Permission
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="absolute top-full left-0 right-0 px-4 md:px-8 lg:px-10 mt-4 z-50">
      <div className="relative z-0 rounded-3xl flex flex-col overflow-hidden">
        <div
          aria-hidden="true"
          className="glass glass-overlay absolute inset-0 -z-10 rounded-[inherit] pointer-events-none"
        />
        <div
          ref={scrollContainerRef}
          onScroll={updateScrollState}
          className="flex flex-col max-h-[calc(50vh-3rem)] m-[2px] overflow-y-auto rounded-[calc(1.5rem-2px)] scrollbar-none"
        >
          <div
            className={cn(
              "p-4 z-10 sticky top-0 rounded-t-[calc(1.5rem-2px)] transition-colors",
              isScrolled &&
                "bg-gradient-to-b from-background/70 via-background/40 to-transparent",
            )}
          >
            <Typography variant="md" weight="medium">
              {headerTitle}
            </Typography>
          </div>

          <ul className="flex flex-col">
            {suggestions.map((s, index) => (
              <li
                key={s.id}
                ref={(el) => {
                  itemRefs.current[index] = el;
                }}
              >
                <a
                  href={s.url}
                  target={s.source === "command" ? "_self" : "_blank"}
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    e.preventDefault();
                    handleSuggestionClick(s);
                  }}
                  className={`flex justify-between items-center py-2.5 px-5 transition-colors duration-200 ${selectedIndex === index ? "bg-muted" : "bg-transparent hover:bg-muted"}`}
                >
                  <div className="flex flex-col gap-y-0.5 min-w-0 flex-1 pr-4">
                    <Typography
                      variant="sm"
                      weight="medium"
                      className="line-clamp-1"
                    >
                      {s.label}
                    </Typography>
                    <Typography
                      variant="xs"
                      className="text-muted-foreground line-clamp-1"
                    >
                      {sliceText(s.description || s.url, 60)}
                    </Typography>
                  </div>
                  <Badge
                    variant={BADGE_CONFIG[s.source].variant}
                    size="sm"
                    className="shrink-0"
                  >
                    {s.source === "google"
                      ? targetEngine
                        ? targetEngine.name
                        : activeEngine.name
                      : BADGE_CONFIG[s.source].label}
                  </Badge>
                </a>
              </li>
            ))}
          </ul>

          {!isCommandMode && !hasPermission && effectiveQuery.length > 0 && (
            <div className="p-3 flex items-center justify-between gap-x-3">
              <div className="flex items-center gap-x-2 min-w-0">
                <SparklesIcon className="size-4 text-primary shrink-0" />
                <Typography
                  variant="xs"
                  className="text-muted-foreground truncate"
                >
                  Enable live {currentActiveEngine.name} search completions
                </Typography>
              </div>
              <Button
                size="xs"
                variant="primary"
                onClick={handleGrantPermission}
                className="shrink-0 text-xs"
              >
                Grant Permission
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
