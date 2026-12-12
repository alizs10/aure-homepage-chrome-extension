import { Typography } from "@aure/ui/typography";
import { Checkbox } from "@aure/ui/checkbox";
import ItemFooter from "./ItemFooter";

interface ChecklistItemProps {
  item: {
    content: string;
    status?: boolean;
    id: number;
  };
  onChange: (id: number) => void;
  date: number;
  edited?: boolean;
}

export function ChecklistItem({
  item,
  onChange,
  date,
  edited,
}: ChecklistItemProps) {
  const content = item.content.substring(3, item.content.length);

  return (
    <div className="flex-row-center gap-x-1 min-w-0">
      <Checkbox size="md" checked={!!item.status} onChange={() => onChange(item.id)} />
      <div className="rounded-3xl glass min-w-2/3 flex-1 px-4 py-2 flex flex-col gap-y-2">
        <Typography
          className={`wrap-break-word ${item.status ? "line-through" : ""}`}
          variant="sm"
        >
          {content}
        </Typography>
        <ItemFooter date={date} edited={edited} />
      </div>
    </div>
  );
}
