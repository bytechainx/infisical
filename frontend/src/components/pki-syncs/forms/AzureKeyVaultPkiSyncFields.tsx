import { Controller, useFormContext } from "react-hook-form";
import { Info } from "lucide-react";

import {
  Field,
  FieldError,
  FieldLabel,
  Input,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { PkiSync } from "@app/hooks/api/pkiSyncs";

import { PkiSyncConnectionField } from "./PkiSyncConnectionField";
import { TPkiSyncForm } from "./schemas/pki-sync-schema";

export const AzureKeyVaultPkiSyncFields = () => {
  const { control, setValue } = useFormContext<
    TPkiSyncForm & { destination: PkiSync.AzureKeyVault }
  >();

  return (
    <>
      <PkiSyncConnectionField
        onChange={() => {
          setValue("destinationConfig.vaultBaseUrl", "");
        }}
      />
      <Controller
        name="destinationConfig.vaultBaseUrl"
        control={control}
        render={({ field: { value, onChange, ...field }, fieldState: { error } }) => (
          <Field className="mb-4">
            <FieldLabel>
              Vault 基础 URL
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info />
                </TooltipTrigger>
                <TooltipContent className="max-w-sm">
                  输入您的 Azure Key Vault URL。这是您 Azure Key Vault 的基础 URL，例如 https://example.vault.azure.net。
                </TooltipContent>
              </Tooltip>
            </FieldLabel>
            <Input
              {...field}
              value={value ?? ""}
              onChange={onChange}
              placeholder="https://example.vault.azure.net"
              isError={Boolean(error)}
            />
            <FieldError errors={[error]} />
          </Field>
        )}
      />
    </>
  );
};
