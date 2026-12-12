import { Typography } from "@aure/ui/typography";
import { Button } from "@aure/ui/button";
import { Dropdown } from "@aure/ui/dropdown";
import { Tabs, TabsList, TabsTab } from "@aure/ui/tabs";
import { ArrowUpDownIcon, PlusIcon } from 'lucide-react';
import { useState, useMemo } from 'react';
import { useProgresses } from '../hooks/useProgresses';
import { useProgressesStore } from '../store';
import ProgressItem from './ProgressItem';
import ProgressModal from '../modals/ProgressModal';
import ProgressDetailModal from '../modals/ProgressDetailModal';
import { progressFilters, progressSortOptions } from '../constants/filters';
import type { Progress, ProgressFilter, ProgressSort } from '../types';

export default function ProgressesContent() {
    const {
        data,
        labels,
        loading,
        filter,
        labelFilter,
        sortBy,
        onFilterChange,
        onLabelFilterChange,
        onSortChange,
    } = useProgresses();
    const [modalOpen, setModalOpen] = useState(false);
    const [editingProgress, setEditingProgress] = useState<Progress | null>(null);
    const [selectedProgress, setSelectedProgress] = useState<Progress | null>(null);

    const handleAdd = () => {
        setEditingProgress(null);
        setModalOpen(true);
    };

    const handleEdit = (progress: Progress) => {
        setEditingProgress(progress);
        setModalOpen(true);
    };

    const handleView = (progress: Progress) => {
        setSelectedProgress(progress);
    };

    const handleEditFromDetail = () => {
        if (selectedProgress) {
            const latest = useProgressesStore.getState().data.find((p) => p.id === selectedProgress.id) || selectedProgress;
            setEditingProgress(latest);
            setModalOpen(true);
            setSelectedProgress(null);
        }
    };

    const handleClose = () => {
        setModalOpen(false);
        setEditingProgress(null);
    };

    // 🌟 Prepare options for the Label Dropdown
    const labelOptions = useMemo(() => [
        { label: "All Labels", value: "all" },
        ...labels.map(l => ({ label: l.name, value: l.name }))
    ], [labels]);

    return (
        <div className="relative z-0 h-full w-full rounded-3xl flex flex-col gap-y-4 p-5">
            <div aria-hidden="true" className="glass absolute inset-0 -z-10 rounded-[inherit] pointer-events-none" />
            <div className="flex flex-col gap-y-3">
                <div className="flex-center-between">
                    <Typography className='capitalize text-nowrap' variant='14-16-20' weight='semibold' as="h3">
                        Progresses
                    </Typography>
                    <Button size='icon-sm' variant='primary' onClick={handleAdd}>
                        <PlusIcon className='size-4' />
                    </Button>
                </div>

                <div className="flex-center-between h-9">
                    {/* 🌟 Label Filter Dropdown */}
                    <Dropdown
                        value={labelFilter}
                        options={labelOptions}
                        onValueChange={onLabelFilterChange}
                        triggerVariant="ghost"
                        align='start'
                    />

                    {/* Status Filter Tabs & Sort */}
                    <Tabs<ProgressFilter>
                        value={filter}
                        onValueChange={onFilterChange}
                        size="sm"
                        className="w-fit"
                    >
                        <TabsList
                            rightAction={
                                <Dropdown<ProgressSort>
                                    value={sortBy}
                                    options={progressSortOptions}
                                    onValueChange={onSortChange}
                                    triggerVariant="ghost"
                                    triggerClassName="[--button-height:var(--aure-button-height-xs)] [--edge-icon:var(--aure-button-icon-edge-xs)] [--button-icon-size:var(--aure-button-icon-size-xs)]"
                                    hideLabel
                                    icon={<ArrowUpDownIcon className="size-3.5" />}
                                    align="end"
                                />
                            }
                        >
                            {progressFilters.map((f) => (
                                <TabsTab
                                    key={f.value}
                                    value={f.value}
                                    iconOnly={Boolean(f.icon)}
                                    title={f.label}
                                    aria-label={f.label}
                                >
                                    {f.icon ? (
                                        f.icon
                                    ) : (
                                        <Typography variant='xxs' weight='medium'>
                                            {f.label}
                                        </Typography>
                                    )}
                                </TabsTab>
                            ))}
                        </TabsList>
                    </Tabs>
                </div>
            </div>

            {loading ? (
                <div className="flex-1 min-h-0 flex-center">Loading...</div>
            ) : data.length === 0 ? (
                <div className="flex-1 min-h-0 flex-center flex-col gap-y-2">
                    <Typography variant="sm" className="text-muted-foreground">
                        No progresses found.
                    </Typography>
                    <Typography variant="xs" className="text-muted-foreground">
                        Click + to add one.
                    </Typography>
                </div>
            ) : (
                <div className="flex-1 min-h-0 overflow-y-auto scrollbar-hide flex flex-col gap-y-3 px-4 -mx-4 py-3 -my-3">
                    {data.map((progress) => (
                        <ProgressItem
                            key={progress.id}
                            progress={progress}
                            onView={handleView}
                            onEdit={handleEdit}
                        />
                    ))}
                </div>
            )}

            {selectedProgress && (
                <ProgressDetailModal
                    open={Boolean(selectedProgress)}
                    onClose={() => setSelectedProgress(null)}
                    progress={selectedProgress}
                    onEdit={handleEditFromDetail}
                />
            )}

            {modalOpen && (
                <ProgressModal open={modalOpen} onClose={handleClose} progress={editingProgress} />
            )}
        </div>
    );
}