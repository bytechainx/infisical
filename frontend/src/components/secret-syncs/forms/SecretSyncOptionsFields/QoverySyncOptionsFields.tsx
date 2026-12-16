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
import { QoveryVariableType } from "@app/hooks/api/secretSyncs/types/qovery-sync";

import { TSecretSyncForm } from "../schemas";

export const QoverySyncOptionsFields = () => {
  const { control } = useFormContext<TSecretSyncForm & { destination: SecretSync.Qovery }>();

  return (
    <Controller
      name="destinationConfig.variableType"
      control={control}
      render={({ field: { value, onChange }, fieldState: { error } }) => (
        <Field className="mb-4">
          <Field orientation="horizontal">
            <FieldContent>
              <Label htmlFor="qovery-variable-type">同步为环境变量</Label>
              <FieldDescription>
                启用后，值将写入为 Qovery 环境变量（在 Qovery 中可读）。禁用时，值将写入为环境密钥（其值将被隐藏）。
              </FieldDescription>
            </FieldContent>
            <Toggle
              id="qovery-variable-type"
              variant="project"
              checked={value === QoveryVariableType.Variable}
              onCheckedChange={(checked) =>
                onChange(checked ? QoveryVariableType.Variable : QoveryVariableType.Secret)
              }
            />
          </Field>
          <FieldError errors={[error]} />
        </Field>
      )}
    />
  );
};
