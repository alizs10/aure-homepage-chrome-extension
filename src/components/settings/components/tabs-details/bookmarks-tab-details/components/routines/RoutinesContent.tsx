import AddNewRoutine from "./AddNewRoutine";
import RoutinesList from "./RoutinesList";
import { useRoutines } from "@/features/bookmarks";
import { SettingActionListSection } from "@/components/settings/components/shared";

export default function RoutinesContent() {
    const { data: routines } = useRoutines();

    return (
        <SettingActionListSection
            title="Routines"
            count={routines.length}
            maxCount={5}
            description="Group up to 5 websites into a routine. With one click on Home, all sites launch simultaneously in new tabs."
            addAction={<AddNewRoutine />}
        >
            <RoutinesList />
        </SettingActionListSection>
    );
}
