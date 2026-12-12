import { Typography } from "@aure/ui/typography";
import { Badge } from "@aure/ui/badge";
import { ModalHeader } from "@aure/ui/modal";
import { ModalWrapper } from "@aure/ui/modal";
import type { ChangelogEntry } from '@/lib/changelog'
import { formatDisplayDate } from '@/helpers/date'

interface UpdateDetailModalProps {
    entry: ChangelogEntry | null
    onClose: () => void
    isLatest: boolean
}

export default function UpdateDetailModal({ entry, onClose, isLatest }: UpdateDetailModalProps) {
    return (
        <ModalWrapper
            open={!!entry}
            onClose={onClose}
            className="max-w-4/5 sm:max-w-xl"
        >
            <div className="rounded-3xl glass flex flex-col w-full max-h-[80vh] overflow-hidden">
                <div className="flex-1 min-h-0 p-3 md:p-5 flex flex-col gap-5 overflow-y-auto scrollbar-none">
                <ModalHeader
                    title={`Release v${entry?.version ?? ''}`}
                    onClose={onClose}
                />

                {entry && (
                    <>
                        <div className="flex items-center gap-2 flex-wrap">
                            {isLatest && (

                                <Badge variant='default' size='sm'>
                                    Latest Release
                                </Badge>
                            )}
                            {entry.date && (
                                <Typography variant="xs" className="text-muted-foreground">
                                    {formatDisplayDate(entry.date)}
                                </Typography>
                            )}
                        </div>

                        <Typography variant="xl" weight="bold">
                            {entry.title}
                        </Typography>

                        {/* 🌟 Full markdown content with scoped styles */}
                        <div
                            className="changelog-content"
                            dangerouslySetInnerHTML={{ __html: entry.contentHtml }}
                        />
                    </>
                )}
                </div>
            </div>
        </ModalWrapper>
    )
}