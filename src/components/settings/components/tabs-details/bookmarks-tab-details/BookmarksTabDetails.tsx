import { useState } from "react";
import { Badge } from "@aure/ui/badge";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@aure/ui/tabs";
import { Typography } from "@aure/ui/typography";
import { useFavorites, useFolders, useRoutines } from "@/features/bookmarks";
import BookmarkBehaviorSection from "./components/BookmarkBehaviorSection";
import BookmarkVisibilitySection from "./components/BookmarkVisibilitySection";
import FavoritesContent from "./components/favorites/FavoritesContent";
import FoldersContent from "./components/folders/FoldersContent";
import RoutinesContent from "./components/routines/RoutinesContent";

type BookmarkSubTab = "display" | "favorites" | "folders" | "routines";

export default function BookmarksTabDetails() {
  const [subTab, setSubTab] = useState<BookmarkSubTab>("display");
  const { data: favorites } = useFavorites();
  const { data: folders } = useFolders();
  const { data: routines } = useRoutines();

  return (
    <div className="h-fit flex-1 flex flex-col gap-y-6">
      <Typography variant="sm" className="text-muted-foreground">
        Choose bookmark opening behavior and manage your homepage bookmarks,
        favorite websites, folders, and routines.
      </Typography>

      <Tabs<BookmarkSubTab>
        value={subTab}
        onValueChange={setSubTab}
        size="sm"
        className="flex flex-col gap-y-6"
      >
        <TabsList className="w-full sm:w-fit overflow-x-auto scrollbar-none">
          <TabsTab value="display">Display &amp; Behavior</TabsTab>
          <TabsTab value="favorites">
            <span className="inline-flex items-center gap-x-1.5">
              <span>Favorites</span>
              <Badge variant="secondary" size="xs">
                {favorites.length}
              </Badge>
            </span>
          </TabsTab>
          <TabsTab value="folders">
            <span className="inline-flex items-center gap-x-1.5">
              <span>Folders</span>
              <Badge variant="secondary" size="xs">
                {folders.length}
              </Badge>
            </span>
          </TabsTab>
          <TabsTab value="routines">
            <span className="inline-flex items-center gap-x-1.5">
              <span>Routines</span>
              <Badge variant="secondary" size="xs">
                {routines.length}
              </Badge>
            </span>
          </TabsTab>
        </TabsList>

        <TabsPanel value="display" className="flex flex-col gap-y-8">
          <BookmarkVisibilitySection />
          <BookmarkBehaviorSection />
        </TabsPanel>

        <TabsPanel value="favorites">
          <FavoritesContent />
        </TabsPanel>

        <TabsPanel value="folders">
          <FoldersContent />
        </TabsPanel>

        <TabsPanel value="routines">
          <RoutinesContent />
        </TabsPanel>
      </Tabs>
    </div>
  );
}
