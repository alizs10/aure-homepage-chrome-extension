import { Typography } from "@aure/ui/typography";
import { Tabs, TabsList } from "@aure/ui/tabs";
import ChecklistInfoPopup from "./components/InfoPopup";
import { InputSection } from "./components/InputSection";
import { ItemsList } from "./components/ItemsList";
import NotesStatsPopup from "./components/NotesStatsPopup";
import NotesSettingsPopup from "./components/NotesSettingsPopup";

function NotesAndChecklistsContent() {
  return (
    // 🌟 row-span-2 makes it exactly 31rem (15rem + 15rem + 1rem gap)
    <div className="relative h-full w-full rounded-3xl glass flex flex-col gap-y-4 p-5">
      <div className="flex-center-between">
        <Typography
          className="capitalize text-nowrap"
          variant="14-16-20"
          weight="semibold"
          as="h3"
        >
          notes & tasks
        </Typography>

        <Tabs size="sm" className="w-fit">
          <TabsList
            className="gap-0"
            rightAction={
              <div className="flex-row-center gap-x-1">
                <NotesStatsPopup />
                <NotesSettingsPopup />
                <ChecklistInfoPopup />
              </div>
            }
          >
            {null}
          </TabsList>
        </Tabs>
      </div>

      <ItemsList />
      <InputSection />
    </div>
  );
}

export default function NotesAndChecklists() {
  return <NotesAndChecklistsContent />;
}
