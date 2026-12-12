import { Button } from "@aure/ui/button";
import { Tabs, TabsList, TabsTab } from "@aure/ui/tabs";
import { Settings2Icon } from 'lucide-react';
import { Typography } from "@aure/ui/typography";

interface PaginationDotsProps {
    totalPages: number;
    currentPage: number;
    onPageChange: (page: number) => void;
    onCustomize: () => void;
}

export default function PaginationDots({
    totalPages,
    currentPage,
    onPageChange,
    onCustomize,
}: PaginationDotsProps) {
    // Responsive circle size based on number of pages
    const circleSize = totalPages <= 3 ? 'size-6' : totalPages <= 6 ? 'size-5' : 'size-4';

    return (
        <Tabs<number>
            value={currentPage}
            onValueChange={onPageChange}
            className="fixed bottom-3 left-1/2 -translate-x-1/2 w-fit"
        >
            <TabsList
                className={totalPages <= 1 ? "gap-0" : undefined}
                rightAction={
                    <Button
                        size="sm"
                        variant="ghost"
                        onClick={onCustomize}
                        className="text-muted-foreground"
                        leftIcon={<Settings2Icon className="size-4" />}
                    >
                        <Typography variant="xs" weight="medium">
                            Organize
                        </Typography>
                    </Button>
                }
            >
                {totalPages > 1
                    ? Array.from({ length: totalPages }, (_, i) => {
                        const page = i + 1;
                        const isActive = currentPage === page;
                        return (
                            <TabsTab
                                key={page}
                                value={page}
                                iconOnly
                                aria-label={`Page ${page}`}
                                title={`Page ${page}`}
                            >
                                <span
                                    className={`rounded-full flex-center text-[10px] font-medium leading-none transition-colors ${circleSize} ${isActive
                                        ? 'bg-primary text-primary-foreground'
                                        : 'bg-secondary dark:bg-border text-muted-foreground'
                                        }`}
                                >
                                    {page}
                                </span>
                            </TabsTab>
                        );
                    })
                    : null}
            </TabsList>
        </Tabs>
    );
}