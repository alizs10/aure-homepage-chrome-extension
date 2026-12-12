import { Typography } from "@aure/ui/typography";
import { useMoodTracker } from '../hooks/useMoodTracker'

export default function Score() {

    const { score } = useMoodTracker()


    return (
        <div className="rounded-3xl glass px-4 py-1.5 text-nowrap">
            <Typography variant="12-12-14-12-14">
                Score: {score}/5
            </Typography>
        </div>
    )
}
