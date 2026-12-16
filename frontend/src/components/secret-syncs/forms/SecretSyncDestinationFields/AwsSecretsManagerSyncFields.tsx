import { Controller, useFormContext } from "react-hook-form";
import { Info } from "lucide-react";

import { SecretSyncConnectionField } from "@app/components/secret-syncs/forms/SecretSyncConnectionField";
import {
  Field,
  FieldContent,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { SecretSync } from "@app/hooks/api/secretSyncs";
import { AwsSecretsManagerSyncMappingBehavior } from "@app/hooks/api/secretSyncs/types/aws-secrets-manager-sync";

import { TSecretSyncForm } from "../schemas";
import { SecretSyncPreserveFolderStructureField } from "./SecretSyncPreserveFolderStructureField";
import { AwsRegionSelect } from "./shared";

export const AwsSecretsManagerSyncFields = () => {
  const { control, watch, setValue } = useFormContext<
    TSecretSyncForm & { destination: SecretSync.AWSSecretsManager }
  >();

  const mappingBehavior = watch("destinationConfig.mappingBehavior");

  return (
    <FieldGroup>
      <SecretSyncConnectionField />
      <Controller
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <FieldLabel
              id="secret-sync-aws-secrets-manager-region-label"
              htmlFor="secret-sync-aws-secrets-manager-region"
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
                id="secret-sync-aws-secrets-manager-region"
                value={value}
                onChange={onChange}
                isError={Boolean(error)}
                aria-labelledby="secret-sync-aws-secrets-manager-region-label"
                aria-describedby={
                  error ? "secret-sync-aws-secrets-manager-region-error" : undefined
                }
              />
              <FieldError id="secret-sync-aws-secrets-manager-region-error" errors={[error]} />
            </FieldContent>
          </Field>
        )}
        control={control}
        name="destinationConfig.region"
      />
      <Controller
        name="destinationConfig.mappingBehavior"
        control={control}
        defaultValue={AwsSecretsManagerSyncMappingBehavior.OneToOne}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <FieldLabel>
              映射行为
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info />
                </TooltipTrigger>
                <TooltipContent className="max-w-lg">
                  <div className="flex flex-col gap-3">
                    <p>指定 Infisical 应如何将密钥映射到 AWS Secrets Manager：</p>
                    <ul className="flex list-disc flex-col gap-3 pl-4">
                      <li>
                        <p className="text-label">
                          <span className="font-medium text-foreground-soft">一对一</span>：每个 Infisical 密钥将分别映射到独立的 AWS Secrets Manager 密钥。
                        </p>
                      </li>
                      <li>
                        <p className="text-label">
                          <span className="font-medium text-foreground-soft">多对一</span>：所有 Infisical 密钥将映射到单个 AWS Secrets Manager 密钥。
                        </p>
                      </li>
                    </ul>
                  </div>
                </TooltipContent>
              </Tooltip>
            </FieldLabel>
            <FieldContent>
              <Select
                value={value}
                onValueChange={(val) => {
                  onChange(val);
                  setValue("syncOptions.syncSecretMetadataAsTags", false);
                  if (val === AwsSecretsManagerSyncMappingBehavior.ManyToOne) {
                    setValue("syncOptions.preserveFolderStructure", false);
                  }
                }}
              >
                <SelectTrigger className="w-full capitalize" isError={Boolean(error)}>
                  <SelectValue placeholder="选择一个选项..." />
                </SelectTrigger>
                <SelectContent position="popper">
                  {Object.values(AwsSecretsManagerSyncMappingBehavior).map((behavior) => (
                    <SelectItem className="capitalize" value={behavior} key={behavior}>
                      {behavior}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError errors={[error]} />
            </FieldContent>
          </Field>
        )}
      />
      {mappingBehavior === AwsSecretsManagerSyncMappingBehavior.ManyToOne && (
        <Controller
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field>
              <FieldLabel>AWS Secrets Manager 密钥名称</FieldLabel>
              <FieldContent>
                <Input
                  value={value}
                  onChange={onChange}
                  placeholder="密钥名称..."
                  isError={Boolean(error)}
                />
                <FieldError errors={[error]} />
              </FieldContent>
            </Field>
          )}
          control={control}
          name="destinationConfig.secretName"
        />
      )}
      <SecretSyncPreserveFolderStructureField
        canPreserve={mappingBehavior !== AwsSecretsManagerSyncMappingBehavior.ManyToOne}
      />
    </FieldGroup>
  );
};
