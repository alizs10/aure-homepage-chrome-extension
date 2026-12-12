import { Typography } from "@aure/ui/typography";
import { Popup } from "@aure/ui/popup";
import { CircleQuestionMarkIcon } from "lucide-react";
import { Button } from "@aure/ui/button";

const listOfInfo = [
    { label: "Max age", value: "Cats: 10y • Dogs: 15y" },
    { label: "Time", value: "1 real day = 1 pet year" },
    { label: "Feeding", value: "Feed each pet 3x per day" },
    { label: "Death", value: "Pets can die from starvation or old age" },
];

export default function PetRulesPopup() {
    return (
        <Popup
            trigger={(props, state) => (
                <Button
                    {...props}
                    variant={state.open ? "primary-active" : "ghost"}
                    size="icon-xs"
                >
                    <CircleQuestionMarkIcon className="size-3.5" />
                </Button>
            )}
            className="py-3 px-4 min-w-55"
        >
            <ul className="flex flex-col gap-y-1.5">
                {listOfInfo.map((item, index) => (
                    <li key={index}>
                        <Typography className="text-nowrap" variant="xs">
                            <span className="font-medium text-muted-foreground">{item.label}:</span>{" "}
                            {item.value}
                        </Typography>
                    </li>
                ))}
            </ul>
        </Popup>
    );
}