import { SearchIcon, TerminalIcon } from "lucide-react";
import { useState, useRef, useEffect, type ChangeEvent } from "react";
import { Button } from "@aure/ui/button";
import { Popup } from "@aure/ui/popup";
import { TextInput } from "@aure/ui/text-input";
import { getDestination } from "./helpers/search";
import Suggestions, { type Suggestion } from "./Suggestions";
import { commands } from "@/lib/commands";
import { motion } from "framer-motion";
import useWidth from "@/hooks/useWidth";
import { useSettingsStore } from "@/stores";
import {
  getSearchEngine,
  parseEngineCommand,
} from "@/constants/searchEngines";

function getDefaultSelectedIndex(value: string): number {
  const trimmed = value.trim();
  if (!trimmed || value.startsWith("/")) return -1;
  const parsed = parseEngineCommand(value);
  if (
    parsed.isEngineMode &&
    (!parsed.engine || !parsed.hasSpace || !parsed.query)
  ) {
    return -1;
  }
  return 0;
}

export default function SearchInput() {
  const [searchValue, setSearchValue] = useState("");
  const [inputDisplayValue, setInputDisplayValue] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [highlightedSuggestion, setHighlightedSuggestion] =
    useState<Suggestion | null>(null);

  // 🌟 FIX: Moved selectedIndex up to be the single source of truth
  const [selectedIndex, setSelectedIndex] = useState(-1);

  const searchEngine =
    useSettingsStore((state) => state.settings?.search_engine) ?? "google";
  const openInNewTab =
    useSettingsStore((state) => state.settings?.open_search_in_new_tab) ??
    false;
  const activeEngine = getSearchEngine(searchEngine);

  const navigateTo = (url: string) => {
    if (openInNewTab) {
      window.open(url, "_blank");
    } else {
      window.location.href = url;
    }
  };

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const focusInput = () => {
      if (
        !document.activeElement ||
        document.activeElement === document.body ||
        document.activeElement === inputRef.current
      ) {
        inputRef.current?.focus();
      }
    };

    // Explicitly focus input on mount across multiple event loop ticks
    focusInput();
    const rafId = requestAnimationFrame(focusInput);
    const timer1 = setTimeout(focusInput, 50);
    const timer2 = setTimeout(focusInput, 150);

    // Ensure search input regains focus when tab/window gains focus
    const handleWindowFocus = () => {
      focusInput();
    };

    window.addEventListener("focus", handleWindowFocus);
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(timer1);
      clearTimeout(timer2);
      window.removeEventListener("focus", handleWindowFocus);
    };
  }, []);

  const { width } = useWidth();

  const isCommandMode = searchValue.startsWith("/");
  const parsedEngine = parseEngineCommand(searchValue);
  const isEngineMode = parsedEngine.isEngineMode;
  const targetEngine = parsedEngine.engine;

  const buttonSpace =
    width >= 1024 ? "4.5rem" : width >= 768 ? "4rem" : "3.5rem";

  useEffect(() => {
    if (!showSuggestions) return;
    const rafId = requestAnimationFrame(() => {
      if (document.activeElement !== inputRef.current) {
        inputRef.current?.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(rafId);
  }, [showSuggestions]);

  function handleSuggestionSelect(suggestion: Suggestion) {
    if (suggestion.source === "command") {
      const command = commands.find((command) => command.id === suggestion.id);

      if (command) {
        const query = searchValue.slice(1).trim();
        const firstWord = query.split(" ")[0].toLowerCase();
        const isKeywordMatch = command.keywords.includes(firstWord);
        const trigger = isKeywordMatch ? firstWord : command.label.slice(1);
        const args = query.slice(trigger.length).trim();

        command.handler(args);
        setSearchValue("");
        setInputDisplayValue("");
        setShowSuggestions(false);
        setSelectedIndex(-1);
      }
      return;
    }

    if (suggestion.source === "engine") {
      if (
        typeof suggestion.id === "string" &&
        suggestion.id.startsWith("engine-choice-")
      ) {
        const engineId = suggestion.id.replace("engine-choice-", "");
        const newValue = `@${engineId} `;
        setSearchValue(newValue);
        setInputDisplayValue(newValue);
        setShowSuggestions(true);
        setSelectedIndex(-1);
        inputRef.current?.focus();
        return;
      }
      if (
        suggestion.url &&
        suggestion.url !== "#" &&
        suggestion.url !== "undefined"
      ) {
        navigateTo(suggestion.url);
        setSearchValue("");
        setInputDisplayValue("");
        setShowSuggestions(false);
        setSelectedIndex(-1);
        return;
      }
    }

    if (
      suggestion.url &&
      suggestion.url !== "#" &&
      suggestion.url !== "undefined"
    ) {
      navigateTo(suggestion.url);
      setSearchValue("");
      setInputDisplayValue("");
      setShowSuggestions(false);
      setSelectedIndex(-1);
    } else {
      console.warn("Attempted to navigate to invalid URL:", suggestion.url);
    }
  }

  function handleHighlight(suggestion: Suggestion | null) {
    setHighlightedSuggestion(suggestion);
    if (!suggestion) {
      setInputDisplayValue(searchValue);
      return;
    }

    if (suggestion.source === "direct" || suggestion.id === "direct-search") {
      setInputDisplayValue(searchValue);
      return;
    }

    if (isEngineMode && targetEngine) {
      if (suggestion.id === "direct-engine-search") {
        setInputDisplayValue(searchValue);
      } else if (suggestion.source === "google") {
        setInputDisplayValue(`@${parsedEngine.trigger} ${suggestion.label}`);
      } else {
        setInputDisplayValue(suggestion.label);
      }
      return;
    }

    setInputDisplayValue(suggestion.label);
  }

  function onChange(e: ChangeEvent<HTMLInputElement>) {
    const newValue = e.target.value;

    setSearchValue(newValue);
    setInputDisplayValue(newValue);
    setShowSuggestions(true);
    setHighlightedSuggestion(null);
    setSelectedIndex(getDefaultSelectedIndex(newValue));
  }

  function handleSearch() {
    if (
      highlightedSuggestion &&
      highlightedSuggestion.source !== "command" &&
      highlightedSuggestion.source !== "google" &&
      highlightedSuggestion.source !== "engine"
    ) {
      const dest = getDestination(highlightedSuggestion.url, searchEngine);
      if (dest) {
        navigateTo(dest);
        setSearchValue("");
        setInputDisplayValue("");
        setShowSuggestions(false);
        setHighlightedSuggestion(null);
        setSelectedIndex(-1);
        return;
      }
    }

    if (highlightedSuggestion?.source === "command") {
      handleSuggestionSelect(highlightedSuggestion);
      setHighlightedSuggestion(null);
      setSelectedIndex(-1);
      return;
    }

    if (highlightedSuggestion?.source === "google") {
      handleSuggestionSelect(highlightedSuggestion);
      setHighlightedSuggestion(null);
      setSelectedIndex(-1);
      return;
    }

    if (highlightedSuggestion?.source === "engine") {
      handleSuggestionSelect(highlightedSuggestion);
      setHighlightedSuggestion(null);
      setSelectedIndex(-1);
      return;
    }

    if (isCommandMode) {
      const query = searchValue.slice(1).trim();
      if (!query) {
        setShowSuggestions(false);
        return;
      }

      const firstWord = query.split(" ")[0].toLowerCase();
      const matchedCommand = commands.find(
        (command) =>
          command.label === `/${firstWord}` ||
          command.keywords.includes(firstWord),
      );

      if (matchedCommand) {
        const args = query.slice(firstWord.length).trim();
        matchedCommand.handler(args);
        setSearchValue("");
        setInputDisplayValue("");
        setShowSuggestions(false);
        setSelectedIndex(-1);
        return;
      }

      setShowSuggestions(false);
      setSelectedIndex(-1);
      return;
    }

    const queryToSearch = inputDisplayValue || searchValue;
    const url = getDestination(queryToSearch, searchEngine);
    if (!url) return;

    navigateTo(url);
    setSearchValue("");
    setInputDisplayValue("");
    setShowSuggestions(false);
    setSelectedIndex(-1);
  }

  return (
    <div className="relative flex h-12 w-full flex-nowrap px-4 md:h-14 md:px-8 lg:h-16 lg:px-10">
      <Popup
        open={showSuggestions}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setShowSuggestions(false);
            setInputDisplayValue(searchValue);
            setHighlightedSuggestion(null);
            setSelectedIndex(-1);
          }
        }}
        side="bottom"
        align="start"
        sideOffset={16}
        className="w-(--anchor-width) overflow-clip"
        trigger={(triggerProps) => (
          <div
            {...triggerProps}
            onClick={undefined}
            className="flex min-w-0 flex-1 flex-nowrap overflow-clip rounded-3xl pointer-events-auto"
          >
              <motion.div
                initial={false}
                animate={{
                  width: searchValue ? `calc(100% - ${buttonSpace})` : "100%",
                }}
                transition={{ type: "spring", stiffness: 350, damping: 30 }}
                className="z-30 shrink-0"
              >
                <TextInput
                  ref={inputRef}
                  className={`h-full w-full text-sm sm:px-6 sm:text-lg md:py-2.5 md:text-xl lg:px-10 lg:py-4 lg:text-2xl`}
                  placeholder={
                    isCommandMode
                      ? "Type a command..."
                      : targetEngine
                        ? `Search with ${targetEngine.name}...`
                        : isEngineMode
                          ? "Choose a search engine..."
                          : `Search with ${activeEngine.name}...`
                  }
                  value={inputDisplayValue}
                  onChange={onChange}
                  onClick={() => {
                    setShowSuggestions(true);
                    if (selectedIndex === -1) {
                      setSelectedIndex(getDefaultSelectedIndex(searchValue));
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      e.stopPropagation();
                      handleSearch();
                      return;
                    }
                    if (e.key === "Escape") {
                      e.stopPropagation();
                      setShowSuggestions(false);
                      setInputDisplayValue(searchValue);
                      setHighlightedSuggestion(null);
                      setSelectedIndex(-1);
                    }
                  }}
                  autoFocus
                />
              </motion.div>

              <div className="z-30 shrink-0">
                <Button onClick={handleSearch} size="icon" className="ml-2 h-full min-w-fit rounded-3xl">
                  {isCommandMode ? (
                    <TerminalIcon className="size-5 md:size-6 lg:size-7" />
                  ) : (
                    <SearchIcon className="size-5 md:size-6 lg:size-7" />
                  )}
                </Button>
              </div>
            </div>
        )}
      >
        <Suggestions
          searchValue={searchValue}
          isCommandMode={isCommandMode}
          selectedIndex={selectedIndex}
          onIndexChange={setSelectedIndex}
          onSuggestionSelect={handleSuggestionSelect}
          onHighlight={handleHighlight}
        />
      </Popup>
    </div>
  );
}
