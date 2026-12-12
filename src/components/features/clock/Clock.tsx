import { Typography } from "@aure/ui/typography";
import { formatDisplayDate } from '@/helpers'
import { useEffect, useState } from 'react'

export default function Clock() {

    const [now, setNow] = useState(new Date())

    useEffect(() => {
        const interval = setInterval(() => {
            setNow(new Date())
        }, 1000)

        return () => clearInterval(interval)
    }, [])

    return (
        <div className="h-full flex-center">
            <Typography variant='12' className='hidden sm:block text-nowrap' weight='medium' as="h3">
                {formatDisplayDate(now, "MMM d, HH:mm:ss")}
            </Typography>
            <Typography variant='12' className='sm:hidden text-nowrap' weight='medium' as="h3">
                {formatDisplayDate(now, "HH:mm")}
            </Typography>
        </div>
    )
}
