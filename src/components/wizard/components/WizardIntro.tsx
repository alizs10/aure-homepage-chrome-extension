import { Typography } from "@aure/ui/typography";
import { WizardStepper } from "./WizardStepper";

export function WizardIntro({ currentStep }: { currentStep: number }) {
    return (
        <div className="col-span-1 lg:col-span-2 flex-1 rounded-3xl glass p-5 flex flex-col gap-y-4 lg:gap-y-6 min-h-60 lg:min-h-100">
            <Typography variant="xl">
                Setup Wizard
            </Typography>
            <Typography variant="md">
                Lets quickly set you up!
            </Typography>

            <div className="mt-auto">
                <WizardStepper currentStep={currentStep} />
            </div>
        </div>
    );
}