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
  FieldLabel,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Toggle
} from "@app/components/v3";
import { CLOUDFLARE_WORKERS_VARIABLE_TYPE_LABELS } from "@app/helpers/secretSyncs";
import { SecretSync } from "@app/hooks/api/secretSyncs";
import { CloudflareWorkersVariableType } from "@app/hooks/api/secretSyncs/types/cloudflare-workers-sync";

import { TSecretSyncForm } from "../schemas";

export const CloudflareWorkersSyncOptionsFields = () => {
  const { control, watch } = useFormContext<
    TSecretSyncForm & { destination: SecretSync.CloudflareWorkers }
  >();

  const disableSecretDeletion = watch("syncOptions.disableSecretDeletion");
  const syncNonSecretBindings = watch("syncOptions.syncNonSecretBindings");
  const variableType = watch(
    "destinationConfig.variableType",
    CloudflareWorkersVariableType.Secret
  );

  return (
    <>
      <Controller
        name="destinationConfig.variableType"
        control={control}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field className="mb-4">
            <FieldLabel htmlFor="cloudflare-workers-variable-type">变量类型</FieldLabel>
            <FieldContent>
              {/* A sync without a type predates the option and skips same-name plaintext and JSON
                  variables, so a type is only saved once someone picks one. The backend gives new syncs
                  Secret. */}
              <Select
                value={value ?? CloudflareWorkersVariableType.Secret}
                onValueChange={onChange}
              >
                <SelectTrigger
                  id="cloudflare-workers-variable-type"
                  className="w-full"
                  isError={Boolean(error)}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  {Object.entries(CLOUDFLARE_WORKERS_VARIABLE_TYPE_LABELS).map(([type, label]) => (
                    <SelectItem value={type} key={type}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldDescription>
                密钥在 Cloudflare 中加密，而文本和 JSON 变量保持可读。
              </FieldDescription>
              <FieldError errors={[error]} />
            </FieldContent>
          </Field>
        )}
      />
      {variableType === CloudflareWorkersVariableType.Secret && (
        <>
          <Controller
            name="syncOptions.syncNonSecretBindings"
            control={control}
            render={({ field: { value, onChange }, fieldState: { error } }) => (
              <Field className="mb-4">
                <Field orientation="horizontal">
                  <FieldContent>
                    <Label htmlFor="sync-non-secret-bindings">
                      同步纯文本和 JSON 变量
                    </Label>
                    <FieldDescription>
                      按原样更新现有的纯文本和 JSON 变量，而非因此导致同步失败。
                    </FieldDescription>
                  </FieldContent>
                  <Toggle
                    id="sync-non-secret-bindings"
                    variant="project"
                    checked={value}
                    onCheckedChange={onChange}
                  />
                </Field>
                <FieldError errors={[error]} />
              </Field>
            )}
          />
          {syncNonSecretBindings && !disableSecretDeletion && (
            <Alert variant="warning" className="mb-4">
              <TriangleAlert />
              <AlertTitle>明文和 JSON 变量可能会被删除</AlertTitle>
              <AlertDescription>
                关闭“防止删除密钥”并开启非密钥绑定同步后，Cloudflare Workers 中不存在于 Infisical 的任何纯文本或 JSON 变量都会在同步期间被移除。开启上方的“防止删除密钥”可保留这些变量。
              </AlertDescription>
            </Alert>
          )}
        </>
      )}
    </>
  );
};
