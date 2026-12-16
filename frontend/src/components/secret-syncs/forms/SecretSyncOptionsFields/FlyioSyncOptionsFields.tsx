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

export const FlyioSyncOptionsFields = () => {
  const { control } = useFormContext<TSecretSyncForm & { destination: SecretSync.Flyio }>();

  return (
    <Controller
      name="syncOptions.autoRedeploy"
      control={control}
      render={({ field: { value, onChange }, fieldState: { error } }) => (
        <Field className="mb-4">
          <Field orientation="horizontal">
            <FieldContent>
              <Label htmlFor="flyio-auto-redeploy">密钥变更时自动重新部署</Label>
              <FieldDescription>
                Infisical 在同步或移除密钥后会重启所有应用机器，使其立即获取新值。Fly.io 未提供将密钥标记为已部署的方式，因此控制台可能仍显示为 Staged — 请通过 Fly.io Machines 视图或应用日志确认部署。
              </FieldDescription>
            </FieldContent>
            <Toggle
              id="flyio-auto-redeploy"
              variant="project"
              checked={value}
              onCheckedChange={onChange}
            />
          </Field>
          <FieldError errors={[error]} />
        </Field>
      )}
    />
  );
};
