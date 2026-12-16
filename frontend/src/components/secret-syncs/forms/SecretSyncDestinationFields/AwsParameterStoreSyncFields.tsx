import { Controller, useFormContext } from "react-hook-form";
import { Info } from "lucide-react";

import { SecretSyncConnectionField } from "@app/components/secret-syncs/forms/SecretSyncConnectionField";
import {
  Code,
  Field,
  FieldContent,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { SecretSync } from "@app/hooks/api/secretSyncs";

import { TSecretSyncForm } from "../schemas";
import { SecretSyncPreserveFolderStructureField } from "./SecretSyncPreserveFolderStructureField";
import { AwsRegionSelect } from "./shared";

export const AwsParameterStoreSyncFields = () => {
  const { control, setValue, watch } = useFormContext<
    TSecretSyncForm & { destination: SecretSync.AWSParameterStore }
  >();

  const path = watch("destinationConfig.path");

  return (
    <FieldGroup>
      <SecretSyncConnectionField
        onChange={() => {
          setValue("syncOptions.keyId", undefined);
        }}
      />
      <Controller
        control={control}
        name="destinationConfig.region"
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <FieldLabel
              id="secret-sync-aws-parameter-store-region-label"
              htmlFor="secret-sync-aws-parameter-store-region"
            >
              区域
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info />
                </TooltipTrigger>
                <TooltipContent className="max-w-md">
                  如果使用的应用连接配置了自定义 STS 端点，所选区域必须与该应用连接上配置的 STS 区域匹配。
                </TooltipContent>
              </Tooltip>
            </FieldLabel>
            <FieldContent>
              <AwsRegionSelect
                id="secret-sync-aws-parameter-store-region"
                value={value}
                onChange={onChange}
                isError={Boolean(error)}
                aria-labelledby="secret-sync-aws-parameter-store-region-label"
                aria-describedby={
                  error ? "secret-sync-aws-parameter-store-region-error" : undefined
                }
              />
              <FieldError id="secret-sync-aws-parameter-store-region-error" errors={[error]} />
            </FieldContent>
          </Field>
        )}
      />
      <Controller
        control={control}
        name="destinationConfig.path"
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <FieldLabel>
              路径
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info />
                </TooltipTrigger>
                <TooltipContent className="max-w-lg">
                  路径为必填项，并将作为前缀添加到密钥架构中。例如，如果您的路径为{" "}
                  <Code className="bg-surface-active px-0.5 py-px text-sm text-label">
                    /demo/path/
                  </Code>{" "}
                  且密钥模式为{" "}
                  <Code className="bg-surface-active px-0.5 py-px text-sm text-label">
                    INFISICAL_{"{{secretKey}}"}
                  </Code>
                  ，则结果将为{" "}
                  <Code className="bg-surface-active px-0.5 py-px text-sm text-label">
                    /demo/path/INFISICAL_{"{{secretKey}}"}
                  </Code>
                </TooltipContent>
              </Tooltip>
            </FieldLabel>
            <FieldContent>
              <Input
                value={value}
                onChange={onChange}
                placeholder="Path..."
                isError={Boolean(error)}
              />
              <FieldError errors={[error]} />
            </FieldContent>
          </Field>
        )}
      />
      <SecretSyncPreserveFolderStructureField destinationPrefix={path || "/"} />
    </FieldGroup>
  );
};
