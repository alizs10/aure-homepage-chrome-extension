import { Typography } from "@aure/ui/typography";
import { Button } from "@aure/ui/button";
import { TextInput } from "@aure/ui/text-input";
import { useSettingsStore } from '@/stores';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from "@aure/ui/toast";
import DataBackup from '../../DataBackup';
import { userInfoSchema, type UserInfoFormValues } from './validation/user-info-schema';

export default function UserInfoTabDetails() {

    const { settings, update } = useSettingsStore()



    const {
        register,
        handleSubmit,
        reset,
        formState: { errors, isValid, isSubmitting, isDirty },
    } = useForm<UserInfoFormValues>({
        resolver: zodResolver(userInfoSchema),
        defaultValues: { name: settings?.name ?? '' },
        mode: 'onChange', // validates on change for immediate feedback
    });

    async function onSubmit(data: UserInfoFormValues) {
        await update({
            name: data.name
        });
        reset({ name: data.name });
        toast.success("Your name updated successfully!");
    }

    useEffect(() => {
        if (settings) {
            reset({
                name: settings.name,
            });
        }
    }, [settings, reset]);
    return (
        <div className="flex flex-col gap-y-8 h-fit">
            <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-y-1.5">
                <label htmlFor="name">
                    <Typography variant="sm" weight="medium">
                        Name
                    </Typography>
                </label>

                <div className="flex flex-col sm:flex-row sm:items-stretch gap-3">
                    <div className="flex-1 min-w-0">
                        <TextInput
                            id="name"
                            {...register('name')}
                            placeholder="Your name..."
                            aria-invalid={!!errors.name}
                        />
                    </div>

                    <Button
                        type="submit"
                        disabled={!isDirty || !isValid || isSubmitting}
                        variant="primary-active"
                        size="md"
                        className="w-full sm:w-fit shrink-0"
                    >
                        <Typography variant="sm">
                            Save
                        </Typography>
                    </Button>
                </div>

                {errors.name?.message && (
                    <Typography variant="xs" className="text-destructive">
                        {errors.name.message}
                    </Typography>
                )}
            </form>

            <div className="border-t border-border/40 pt-6">
                <DataBackup />
            </div>
        </div>
    )
}
