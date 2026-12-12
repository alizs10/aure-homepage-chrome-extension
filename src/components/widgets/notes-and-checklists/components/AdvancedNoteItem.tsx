import { Typography } from "@aure/ui/typography";
import { Checkbox } from "@aure/ui/checkbox";
import ItemFooter from "./ItemFooter";
import type { AdvancedNote, TaskBlock } from "../types";
import { useNotesAndChecklists } from "../hooks/useNotesAndChecklists";

interface AdvancedNoteItemProps {
  item: AdvancedNote;
  onToggleTask: (noteId: number, blockId: string) => void;
  date: number;
  edited?: boolean;
}
export function AdvancedNoteItem({
  item,
  onToggleTask,
  date,
  edited,
}: AdvancedNoteItemProps) {
  const { showChecked } = useNotesAndChecklists();

  return (
    // 1. Add min-w-0 to the card container
    <div className="rounded-3xl glass px-4 py-2 flex flex-col gap-y-3 w-full min-w-0">
      {item.blocks.map((block) => {
        if (block.type === "task" && !showChecked && block.status) {
          return null;
        }

        if (block.type === "text") {
          return (
            <Typography
              key={block.id}
              variant="sm"
              className="wrap-break-word"
            >
              {block.content}
            </Typography>
          );
        }

        if (block.type === "task") {
          const task = block as TaskBlock;
          return (
            // 2. Add min-w-0 to the task row and the text flex child
            <div key={block.id} className="flex flex-row gap-x-2 min-w-0">
              <Checkbox
                checked={!!task.status}
                onChange={() => onToggleTask(item.id, task.id)}
                size="sm"
              />
              <Typography
                variant="sm"
                className={`flex-1 min-w-0 leading-snug mt-0.5 wrap-break-word ${task.status ? "line-through text-muted-foreground" : ""}`}
              >
                {task.content}
              </Typography>
            </div>
          );
        }

        return null;
      })}
      <ItemFooter date={date} edited={edited} />
    </div>
  );
}
