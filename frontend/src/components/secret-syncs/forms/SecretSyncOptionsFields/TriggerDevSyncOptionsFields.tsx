import { Controller, useFormContext } from "react-hook-form";

import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  Label,
  Toggle
} from "@app/components/v3";
import { SecretSync } from "@app/hooks/api/secretSyncs";

import { TSecretSyncForm } from "../schemas";

export const TriggerDevSyncOptionsFields = () => {
  const { control } = useFormContext<TSecretSyncForm & { destination: SecretSync.TriggerDev }>();

  return (
    <Controller
      name="syncOptions.markAsSecret"
      control={control}
      render={({ field: { value, onChange }, fieldState: { error } }) => (
        <Field className="mb-4">
          <Field orientation="horizontal">
            <FieldContent>
              <Label htmlFor="trigger-dev-secret">将变量标记为密钥</Label>
              <FieldDescription>
                启用后，同步的变量将在 Trigger.dev 中标记为敏感（已脱敏）环境变量。
              </FieldDescription>
            </FieldContent>
            <Toggle
              id="trigger-dev-secret"
              variant="project"
              checked={value ?? true}
              onCheckedChange={onChange}
            />
          </Field>
          <FieldError errors={[error]} />
        </Field>
      )}
    />
  );
};
