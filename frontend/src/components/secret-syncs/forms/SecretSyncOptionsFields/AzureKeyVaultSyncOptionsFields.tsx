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

export const AzureKeyVaultSyncOptionsFields = () => {
  const { control } = useFormContext<TSecretSyncForm & { destination: SecretSync.AzureKeyVault }>();

  return (
    <Controller
      control={control}
      name="syncOptions.disableCertificateImport"
      render={({ field: { value, onChange }, fieldState: { error } }) => (
        <Field className="mb-4">
          <Field orientation="horizontal">
            <FieldContent>
              <Label htmlFor="disable-certificate-import">禁用证书导入</Label>
              <FieldDescription>
                启用后，Infisical 在同步密钥时不会从 Azure Key Vault 导入证书对象。使用此选项可避免 Azure Key Vault 通过密钥 API 暴露的证书对象进入您的密钥项目。
              </FieldDescription>
            </FieldContent>
            <Toggle
              id="disable-certificate-import"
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
