import { Typography } from "@aure/ui/typography";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { cn } from "@/lib/util";
import { TABS } from "../constants/tabs";
import CheckForUpdate from "./CheckForUpdate";
import AboutTabDetails from "./tabs-details/about-tab-details/AboutTabDetails";
import PreferencesTabDetails from "./tabs-details/preferences-tab-details/PreferencesTabDetails";
import SearchTabDetails from "./tabs-details/search-tab-details/SearchTabDetails";
import BookmarksTabDetails from "./tabs-details/bookmarks-tab-details/BookmarksTabDetails";
import UserInfoTabDetails from "./tabs-details/user-info-tab-details/UserInfoTabDetails";
import CommandsTabDetails from "./tabs-details/commands-tab-details/CommandsTabDetails";
import PrivacyTabDetails from "./tabs-details/privacy-tab-details/PrivacyTabDetails";
import SyncTabDetails from "./tabs-details/sync-tab-details/SyncTabDetails";

export default function TabDetails() {
  const [searchParams] = useSearchParams();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isScrolled, setIsScrolled] = useState(false);

  const activeTab = searchParams.get("tab") || "preferences";

  const tab = useMemo(() => {
    return TABS.find((t) => t.id === activeTab) || TABS[0];
  }, [activeTab]);

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setIsScrolled(el.scrollTop > 4);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = 0;
    updateScrollState();
  }, [activeTab, updateScrollState]);

  return (
    <div className="relative z-0 h-full flex-1 md:col-span-2 lg:col-span-2 xl:col-span-3 min-h-0 rounded-3xl flex flex-col overflow-hidden">
      <div aria-hidden="true" className="glass absolute inset-0 -z-10 rounded-[inherit] pointer-events-none" />
      <div
        ref={scrollRef}
        onScroll={updateScrollState}
        className="flex-1 min-h-0 m-[2px] flex flex-col gap-y-6 p-[calc(1rem-2px)] pt-0 md:pb-[calc(1.25rem-2px)] md:px-[calc(2rem-2px)] md:pt-0 overflow-y-auto scrollbar-none rounded-[calc(1.5rem-2px)]"
      >
        <div
          className={cn(
            "sticky top-0 z-20 -mx-[calc(1rem-2px)] px-[calc(1rem-2px)] pt-[calc(1rem-2px)] pb-3 md:-mx-[calc(2rem-2px)] md:px-[calc(2rem-2px)] md:pt-[calc(1.25rem-2px)] md:pb-3 rounded-t-[calc(1.5rem-2px)] flex-center-between gap-2 flex-wrap transition-colors",
            isScrolled && "bg-gradient-to-b from-background/70 via-background/40 to-transparent",
          )}
        >
          <div className="flex-row-center gap-x-2">
            {tab?.Icon && <tab.Icon className="size-5 md:size-6 shrink-0" />}
            <Typography
              as="h2"
              variant="lg"
              className="capitalize"
              weight="semibold"
            >
              {tab?.label}
            </Typography>
          </div>

          {activeTab === "about" && <CheckForUpdate />}
        </div>

        {activeTab === "user-information" && <UserInfoTabDetails />}
        {activeTab === "sync" && <SyncTabDetails />}
        {activeTab === "preferences" && <PreferencesTabDetails />}
        {activeTab === "search" && <SearchTabDetails />}
        {activeTab === "bookmarks" && <BookmarksTabDetails />}
        {activeTab === "commands" && <CommandsTabDetails />}
        {activeTab === "privacy" && <PrivacyTabDetails />}
        {activeTab === "about" && <AboutTabDetails />}
      </div>
    </div>
  );
}
