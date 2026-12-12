import { useState, type ChangeEventHandler } from "react";
import { EyeIcon, EyeOffIcon } from "lucide-react";
import { TextInput } from "@aure/ui/text-input";
import { Typography } from "@aure/ui/typography";

export interface SettingPasswordInputProps {
  id: string;
  label: string;
  value: string;
  onChange: ChangeEventHandler<HTMLInputElement>;
  placeholder?: string;
  autoComplete?: string;
  autoFocus?: boolean;
  error?: string;
  showLabel?: string;
  hideLabel?: string;
}

export function SettingPasswordInput({
  id,
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
  autoFocus,
  error,
  showLabel = "Show passphrase",
  hideLabel = "Hide passphrase",
}: SettingPasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="flex flex-col gap-y-1.5">
      <label htmlFor={id}>
        <Typography variant="xs" weight="medium">
          {label}
        </Typography>
      </label>
      <TextInput
        id={id}
        type={visible ? "text" : "password"}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        error={error}
        className="pr-10"
      >
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
          aria-label={visible ? hideLabel : showLabel}
        >
          {visible ? (
            <EyeOffIcon className="size-4" />
          ) : (
            <EyeIcon className="size-4" />
          )}
        </button>
      </TextInput>
    </div>
  );
}
