import { Controller, useFormContext } from "react-hook-form";
import { TriangleAlert } from "lucide-react";

import {
  Alert,
  AlertDescription,
  AlertTitle,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  Label,
  Toggle
} from "@app/components/v3";
import { SecretSync } from "@app/hooks/api/secretSyncs";

import { TSecretSyncForm } from "../schemas";

export const SpaceliftSyncOptionsFields = () => {
  const { control, watch } = useFormContext<
    TSecretSyncForm & { destination: SecretSync.Spacelift }
  >();

  const writeOnly = watch("syncOptions.writeOnly");
  const disableSecretDeletion = watch("syncOptions.disableSecretDeletion");

  return (
    <>
      <Controller
        name="syncOptions.writeOnly"
        control={control}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field className="mb-4">
            <Field orientation="horizontal">
              <FieldContent>
                <Label htmlFor="spacelift-write-only">标记为密钥</Label>
                <FieldDescription>
                  密钥值仅提供给运行和任务使用，无法在 Web GUI 或通过 API 访问。
                </FieldDescription>
              </FieldContent>
              <Toggle
                id="spacelift-write-only"
                variant="project"
                checked={value}
                onCheckedChange={onChange}
              />
            </Field>
            <FieldError errors={[error]} />
          </Field>
        )}
      />
      {writeOnly && !disableSecretDeletion && (
        <Alert variant="warning">
          <TriangleAlert />
          <AlertTitle>无法回读密钥值</AlertTitle>
          <AlertDescription>
            Infisical 无法读取 Spacelift 上下文中的现有密钥值。同步期间，任何未在 Infisical 中出现的密钥值都将被删除。开启上方的“防止删除密钥”以保留它们。
          </AlertDescription>
        </Alert>
      )}
    </>
  );
};
