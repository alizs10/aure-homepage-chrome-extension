import { Typography } from "@aure/ui/typography";
import { Button } from "@aure/ui/button";
import { ConfirmDialog } from "@aure/ui/dialog";
import {
    DndContext,
    KeyboardSensor,
    PointerSensor,
    closestCenter,
    useSensor,
    useSensors,
    type DragEndEvent,
} from "@dnd-kit/core";
import {
    SortableContext,
    sortableKeyboardCoordinates,
    useSortable,
    verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronDownIcon, ChevronUpIcon, GripVerticalIcon, TrashIcon } from 'lucide-react'
import { toast } from "@aure/ui/toast"
import { useState, type ReactNode } from 'react'
import { SettingCard } from '../../shared'

export interface OrderableItem {
    id: number
    order: number
}

interface OrderableListProps<T extends OrderableItem> {
    items: T[]
    onSortUp: (id: number) => void | Promise<void>
    onSortDown: (id: number) => void | Promise<void>
    onRemove: (id: number) => void | Promise<void>
    removeToastMessage: string
    emptyMessage: string
    renderLeft: (item: T, index: number) => ReactNode
    renderRight?: (item: T) => ReactNode
}

function SortableRow<T extends OrderableItem>({
    item,
    index,
    total,
    onSortUp,
    onSortDown,
    onRequestDelete,
    renderLeft,
    renderRight,
}: {
    item: T
    index: number
    total: number
    onSortUp: (id: number) => void | Promise<void>
    onSortDown: (id: number) => void | Promise<void>
    onRequestDelete: (id: number) => void
    renderLeft: (item: T, index: number) => ReactNode
    renderRight?: (item: T) => ReactNode
}) {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id: item.id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
    };

    return (
        <li
            ref={setNodeRef}
            style={style}
            className={`flex-center-between gap-x-2 group rounded-2xl py-1 ${
                isDragging ? "opacity-60 bg-secondary/40 z-10" : ""
            }`}
        >
            <div className="flex items-center gap-x-2 min-w-0 flex-1">
                <button
                    type="button"
                    {...attributes}
                    {...listeners}
                    className="touch-none p-1 text-muted-foreground hover:text-foreground cursor-grab active:cursor-grabbing shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-primary"
                    aria-label="Drag to reorder"
                    title="Drag to reorder"
                >
                    <GripVerticalIcon className="size-4" />
                </button>
                <div className="min-w-0 flex-1">
                    {renderLeft(item, index)}
                </div>
            </div>

            <div className="flex-row-center gap-x-1 shrink-0">
                <Button
                    className='opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 transition-opacity duration-200'
                    onClick={() => onSortUp(item.id)}
                    disabled={index === 0}
                    size='icon-sm'
                    variant='ghost'
                    aria-label="Move up"
                    title="Move up"
                >
                    <ChevronUpIcon className='size-4' />
                </Button>

                <Button
                    className='opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 transition-opacity duration-200'
                    onClick={() => onSortDown(item.id)}
                    disabled={index === total - 1}
                    size='icon-sm'
                    variant='ghost'
                    aria-label="Move down"
                    title="Move down"
                >
                    <ChevronDownIcon className='size-4' />
                </Button>

                {renderRight && renderRight(item)}

                <Button
                    onClick={() => onRequestDelete(item.id)}
                    size='icon-sm'
                    variant='ghost-destructive'
                    aria-label="Delete item"
                    title="Delete"
                >
                    <TrashIcon className='size-4' />
                </Button>
            </div>
        </li>
    );
}

export function OrderableList<T extends OrderableItem>({
    items,
    onSortUp,
    onSortDown,
    onRemove,
    removeToastMessage,
    emptyMessage,
    renderLeft,
    renderRight,
}: OrderableListProps<T>) {
    const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);

    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: { distance: 5 },
        }),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        }),
    );

    const handleDragEnd = async (event: DragEndEvent) => {
        const { active, over } = event;
        if (!over || active.id === over.id) return;

        const oldIndex = items.findIndex((i) => i.id === active.id);
        const newIndex = items.findIndex((i) => i.id === over.id);
        if (oldIndex === -1 || newIndex === -1) return;

        const id = Number(active.id);
        const steps = Math.abs(newIndex - oldIndex);
        for (let step = 0; step < steps; step++) {
            if (newIndex < oldIndex) await onSortUp(id);
            else await onSortDown(id);
        }
    };

    if (items.length === 0) {
        return (
            <SettingCard className='flex-center py-10 text-center'>
                <Typography variant='xs' className='text-muted-foreground' weight='medium'>
                    {emptyMessage}
                </Typography>
            </SettingCard>
        )
    }

    return (
        <>
            <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
            >
                <SortableContext
                    items={items.map((item) => item.id)}
                    strategy={verticalListSortingStrategy}
                >
                    <ul className="flex flex-col gap-y-1.5">
                        {items.map((item, i) => (
                            <SortableRow
                                key={item.id}
                                item={item}
                                index={i}
                                total={items.length}
                                onSortUp={onSortUp}
                                onSortDown={onSortDown}
                                onRequestDelete={setPendingDeleteId}
                                renderLeft={renderLeft}
                                renderRight={renderRight}
                            />
                        ))}
                    </ul>
                </SortableContext>
            </DndContext>

            <ConfirmDialog
                open={pendingDeleteId !== null}
                onClose={() => setPendingDeleteId(null)}
                onCancel={() => setPendingDeleteId(null)}
                onConfirm={() => {
                    if (pendingDeleteId !== null) {
                        onRemove(pendingDeleteId);
                        toast.info(removeToastMessage);
                        setPendingDeleteId(null);
                    }
                }}
                title="Delete item?"
                description="This item will be permanently removed. This action cannot be undone."
                cancelText="Cancel"
                confirmText="Delete"
                confirmVariant="destructive"
            />
        </>
    )
}