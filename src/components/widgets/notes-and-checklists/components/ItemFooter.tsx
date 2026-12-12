import { Typography } from "@aure/ui/typography";
import { formatDate } from 'date-fns';
import { useMemo } from 'react';

interface ItemFooterProps {
    date: number;
    edited?: boolean;
}

export default function ItemFooter({ date, edited }: ItemFooterProps) {

    const formattedDate = useMemo(() => {

        const dateObj = new Date(date);
        return formatDate(dateObj, "yyyy-MM-dd HH:mm");


    }, [date]);

    return (
        <Typography className="wrap-break-word text-muted-foreground ml-auto" variant="10">
            {edited && 'edited - '} {formattedDate}
        </Typography>
    )
}
