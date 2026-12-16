import { Controller, useFormContext, useWatch } from "react-hook-form";

import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  Label,
  Toggle
} from "@app/components/v3";
import {
  doesDataSourceSupportDiscovery,
  RESOURCE_DESCRIPTION_HELPER,
  SECRET_SCANNING_DATA_SOURCE_MAP
} from "@app/helpers/secretScanningV2";
import { SecretScanningDataSource } from "@app/hooks/api/secretScanningV2";

import { TSecretScanningDataSourceForm } from "../schemas";
import { BitbucketDataSourceConnectionFields } from "./BitbucketDataSourceConfigFields";
import { GitHubDataSourceConnectionFields } from "./GitHubDataSourceConfigFields";
import { GitLabDataSourceConnectionFields } from "./GitLabDataSourceConfigFields";

const CONNECTION_COMPONENT_MAP: Record<SecretScanningDataSource, React.FC> = {
  [SecretScanningDataSource.GitHub]: GitHubDataSourceConnectionFields,
  [SecretScanningDataSource.Bitbucket]: BitbucketDataSourceConnectionFields,
  [SecretScanningDataSource.GitLab]: GitLabDataSourceConnectionFields
};

export const SecretScanningDataSourceConnectionFields = () => {
  const { control } = useFormContext<TSecretScanningDataSourceForm>();
  const type = useWatch({ control, name: "type" });

  const Component = CONNECTION_COMPONENT_MAP[type];

  return (
    <FieldGroup>
      <Component />
    </FieldGroup>
  );
};

type TScanToggleName =
  | "isHistoricalScanEnabled"
  | "isScanNewCommitsEnabled"
  | "config.isScanMergeCommitsEnabled"
  | "isDiscoveryEnabled";

const ScanToggleField = ({
  name,
  label,
  description,
  isDisabled
}: {
  name: TScanToggleName;
  label: string;
  description: string;
  isDisabled?: boolean;
}) => {
  const { control } = useFormContext<TSecretScanningDataSourceForm>();

  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { value, onChange, onBlur, ref }, fieldState: { error } }) => (
        <Field data-invalid={Boolean(error)} data-disabled={isDisabled}>
          <Field orientation="horizontal">
            <FieldContent>
              <Label htmlFor={name}>{label}</Label>
              <FieldDescription id={`${name}-help`}>{description}</FieldDescription>
            </FieldContent>
            <Toggle
              ref={ref}
              name={name}
              id={name}
              variant="ss"
              checked={value && !isDisabled}
              onCheckedChange={onChange}
              onBlur={onBlur}
              disabled={isDisabled}
              aria-describedby={`${name}-help`}
            />
          </Field>
          <FieldError errors={[error]} />
        </Field>
      )}
    />
  );
};

export const SecretScanningDataSourceScanFields = () => {
  const { control } = useFormContext<TSecretScanningDataSourceForm>();
  const type = useWatch({ control, name: "type" });
  const config = useWatch({ control, name: "config" });
  const isScanNewCommitsEnabled = useWatch({ control, name: "isScanNewCommitsEnabled" });

  const { name: platform } = SECRET_SCANNING_DATA_SOURCE_MAP[type];
  const { singularNoun, pluralNoun, pluralTitle } = RESOURCE_DESCRIPTION_HELPER[type];
  const supportsDiscovery = doesDataSourceSupportDiscovery({ type, config });

  return (
    <FieldGroup>
      <ScanToggleField
        name="isHistoricalScanEnabled"
        label="触发历史扫描"
        description={`启用后立即扫描最近添加的 ${pluralNoun} 以查找现有密钥。`}
      />
      <ScanToggleField
        name="isScanNewCommitsEnabled"
        label="扫描新提交"
        description={`在每次新提交时，对新增和现有的 ${pluralNoun} 触发差异扫描。`}
      />
      <ScanToggleField
        name="config.isScanMergeCommitsEnabled"
        label="扫描合并提交"
        isDisabled={!isScanNewCommitsEnabled}
        description="扫描合并提交引入的变更。若关闭此选项，解决合并冲突时所做的变更将不会被扫描。"
      />
      <ScanToggleField
        name="isDiscoveryEnabled"
        label={`发现新 ${pluralTitle}`}
        isDisabled={!supportsDiscovery}
        description={
          supportsDiscovery
            ? `将该连接可访问的所有 ${singularNoun} 以及后续在 ${platform} 中创建的同类项添加到此数据源。`
            : "在上一步中选择一个用户组以启用此功能。GitLab 仅通过组 Webhook 报告新项目。"
        }
      />
    </FieldGroup>
  );
};

export const SecretScanningDataSourceConfigFields = () => (
  <FieldGroup>
    <SecretScanningDataSourceConnectionFields />
    <SecretScanningDataSourceScanFields />
  </FieldGroup>
);
