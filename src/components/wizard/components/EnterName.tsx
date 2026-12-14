import { Typography } from "@aure/ui/typography";
import { TextInput } from "@aure/ui/text-input";
import type { WizardFormValues } from "@/components/wizard/validation/wizard-schema";
import { type FieldErrors, type UseFormRegister } from "react-hook-form";

export function EnterName({
  register,
  errors,
  onNext,
}: {
  register: UseFormRegister<WizardFormValues>;
  errors: FieldErrors<WizardFormValues>;
  onNext: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-y-6 max-w-md mx-auto w-full h-full my-auto p-5 sm:p-7">
      <div className="text-center flex flex-col gap-y-2">
        <Typography variant="lg" weight="semibold">
          What should we call you?
        </Typography>
        <Typography variant="sm" className="text-muted-foreground">
          This name will appear in your personalized greeting on the homepage.
        </Typography>
      </div>

      <div className="w-full flex flex-col gap-y-2">
        <TextInput
          {...register("name")}
          placeholder="Enter your name or nickname..."
          className="text-base py-3 px-4 text-center"
          error={errors.name?.message}
          errorClassName="text-center"
          onKeyDown={(e) => {
            if (e.code === "Enter") {
              e.preventDefault();
              onNext();
            }
          }}
          autoFocus
        />
      </div>
    </div>
  );
}
