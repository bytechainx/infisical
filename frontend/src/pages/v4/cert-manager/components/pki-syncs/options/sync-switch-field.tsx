import type { ReactNode } from "react";
import { FieldError } from "@infisical/cipher/ui/field";
import { Stack } from "@infisical/cipher/ui/layout";
import { Switch } from "@infisical/cipher/ui/switch";

import { type PkiSyncFieldName, useDraftField } from "../fields";

export function SyncSwitchField({
  name,
  label,
  description,
  defaultChecked = false
}: {
  name: PkiSyncFieldName;
  label: string;
  description?: ReactNode;
  defaultChecked?: boolean;
}) {
  const field = useDraftField<boolean | undefined>(name);
  return (
    <Stack gap={4}>
      <Switch
        layout="row"
        label={label}
        description={description}
        checked={field.value ?? defaultChecked}
        onCheckedChange={field.onChange}
      />
      <FieldError errors={[field.error ? { message: field.error } : undefined]} />
    </Stack>
  );
}

export const PreserveArnField = () => (
  <SyncSwitchField
    name="syncOptions.preserveArn"
    label="续期时保留 ARN"
    description="启用时，续期会替换现有证书的内容并保持相同 ARN，从而使负载均衡器等使用方无需手动更新。禁用时，将创建新 ARN 并移除旧证书。"
    defaultChecked
  />
);

export const PreserveItemOnRenewalField = ({
  label,
  description
}: {
  label: string;
  description: ReactNode;
}) => (
  <SyncSwitchField
    name="syncOptions.preserveItemOnRenewal"
    label={label}
    description={description}
    defaultChecked
  />
);
