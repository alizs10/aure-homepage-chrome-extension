// components/notes-and-checklists/ItemsList.tsx
import { Typography } from "@aure/ui/typography";
import { useRef } from "react";
import { useScrollToBottom } from "../../../../hooks/useScrollToBottom";
import { useNotesAndChecklists } from "../hooks/useNotesAndChecklists";
import { Item } from "./Item";

export function ItemsList() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { filteredData, data, toggleCheckbox } = useNotesAndChecklists();

  useScrollToBottom(containerRef, filteredData.length);

  return (
    <div
      ref={containerRef}
      className="flex-1 min-h-0 overflow-y-scroll overflow-x-clip scrollbar-none flex flex-col gap-y-2 px-4 -mx-4 pt-2 -mt-2 pb-14"
    >
      {filteredData.map((d, index) => (
        <Item key={d.id} item={d} index={index} onChange={toggleCheckbox} />
      ))}

      {data.length === 0 && (
        <div className="flex-1 flex-center">
          <Typography variant="sm">
            add your first note or check list
          </Typography>
        </div>
      )}
      {filteredData.length === 0 && data.length > 0 && (
        <div className="flex-1 flex-center">
          <Typography variant="sm">
            Everything is checked off.
          </Typography>
        </div>
      )}
    </div>
  );
}
