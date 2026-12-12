import { Typography } from "@aure/ui/typography";
import { Tabs, TabsList } from "@aure/ui/tabs";
import NewPetPopup from "./components/NewPetPopup";
import PetRulesPopup from "./components/PetRulesPopup";
import PetsCells from "./components/PetsCells";
import StatsPopup from "./components/StatsPopup";

export default function PetHouse() {
    return (
        // 🌟 row-span-1 makes it exactly 15rem (h-60)
        <div className="w-full flex flex-col rounded-3xl glass h-full gap-y-4 overflow-clip">
            <div className="flex-center-between p-5">
                <Typography className='capitalize text-nowrap' variant='14-16-20' weight='semibold' as="h3">
                    pet house
                </Typography>

                <Tabs size="sm" className="w-fit">
                    <TabsList
                        className="gap-0"
                        rightAction={
                            <div className="flex-row-center gap-x-1">
                                <NewPetPopup />
                                <StatsPopup />
                                <PetRulesPopup />
                            </div>
                        }
                    >
                        {null}
                    </TabsList>
                </Tabs>
            </div>

            <PetsCells />
        </div>
    );
}