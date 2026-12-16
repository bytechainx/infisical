import { Controller, useFormContext } from "react-hook-form";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";

import {
  azureEntraIdCreateFormSchema,
  azureEntraIdEditFormSchema,
  getAzureEntraIdCreateDefaultValues,
  getAzureEntraIdCreatePayload,
  getAzureEntraIdEditDefaultValues,
  getAzureEntraIdEditPayload,
  TAzureEntraIdCreateValues,
  TAzureEntraIdEditValues
} from "@app/components/dynamic-secrets/DynamicSecretProviderForm/providerDefinitions/azureEntraIdContract";
import { DynamicSecretProviders } from "@app/hooks/api/dynamicSecret/types";

import { useV4Adapter } from "../../../../../../data/adapters";
import { fieldError, ProviderGroup } from "../fields";
import { defineFlowProvider, type DynamicSecretRendererProps } from "../types";

const credentialLabels = {
  tenantId: "Tenant ID",
  applicationId: "Application ID",
  clientSecret: "Client Secret"
} as const;

const credentialPlaceholders = {
  tenantId: "00000000-0000-0000-0000-000000000000",
  applicationId: "00000000-0000-0000-0000-000000000000",
  clientSecret: "Enter client secret"
} as const;

const editFields = [
  ["email", "Email", true],
  ["userId", "User ID", true],
  ["tenantId", "Tenant ID", true],
  ["applicationId", "Application ID", false],
  ["clientSecret", "Client Secret", false]
] as const;

function AzureEntraIdEditFields() {
  const { control } = useFormContext<TAzureEntraIdEditValues>();
  return (
    <ProviderGroup id="azure-entra-credentials">
      <div className="grid grid-cols-2 gap-4">
        {editFields.map(([key, label, isReadOnly]) => (
          <Controller
            key={key}
            control={control}
            name={`inputs.${key}`}
            render={({ field, fieldState: { error } }) => (
              <Field wide label={label} error={fieldError(error)}>
                <Input
                  {...field}
                  value={field.value ?? ""}
                  type="password"
                  autoComplete="new-password"
                  readOnly={isReadOnly}
                  invalid={Boolean(error)}
                />
              </Field>
            )}
          />
        ))}
      </div>
    </ProviderGroup>
  );
}

function AzureEntraIdFields({
  mode,
  context
}: Pick<DynamicSecretRendererProps, "mode" | "context">) {
  const { control, watch } = useFormContext<TAzureEntraIdCreateValues>();
  const tenantId = watch("inputs.tenantId");
  const applicationId = watch("inputs.applicationId");
  const clientSecret = watch("inputs.clientSecret");
  const isConfigured = Boolean(tenantId && applicationId && clientSecret);
  const adapter = useV4Adapter("secrets");
  const projectSlug = adapter.useProject(context.projectSlug).data?.slug ?? context.projectSlug;
  const users =
    adapter.useEntraIdUsers({
      projectSlug,
      tenantId,
      applicationId,
      clientSecret,
      enabled: mode !== "edit" && isConfigured
    }).data ?? [];

  if (mode === "edit") return <AzureEntraIdEditFields />;

  return (
    <ProviderGroup id="azure-entra-configuration">
      <Stack gap={16}>
        {(["tenantId", "applicationId", "clientSecret"] as const).map((key) => (
          <Controller
            key={key}
            control={control}
            name={`inputs.${key}`}
            render={({ field, fieldState: { error } }) => (
              <Field wide label={credentialLabels[key]} error={fieldError(error)}>
                <Input
                  {...field}
                  type={key === "clientSecret" ? "password" : "text"}
                  placeholder={credentialPlaceholders[key]}
                  autoComplete={key === "clientSecret" ? "new-password" : "off"}
                  invalid={Boolean(error)}
                />
              </Field>
            )}
          />
        ))}
        <Controller
          control={control}
          name="selectedUsers"
          render={({ field, fieldState: { error } }) => (
            <Field
              wide
              label="用户"
              description="系统会为每个所选用户创建一个唯一的动态密钥。"
              error={fieldError(error)}
            >
              <Combobox
                label="用户"
                multiple
                disabled={!isConfigured}
                invalid={Boolean(error)}
                placeholder="选择用户..."
                options={users.map((user) => ({
                  value: user.id,
                  label: `${user.name} (${user.email})`
                }))}
                value={(field.value ?? []).map((user) => user.id)}
                selectedLabels={Object.fromEntries(
                  (field.value ?? []).map((user) => [user.id, `${user.name} (${user.email})`])
                )}
                onChange={(ids) => field.onChange(users.filter((user) => ids.includes(user.id)))}
              />
            </Field>
          )}
        />
      </Stack>
    </ProviderGroup>
  );
}

export const azureEntraIdFlowProvider = defineFlowProvider({
  provider: DynamicSecretProviders.AzureEntraId,
  label: "Azure Entra ID",
  schema: azureEntraIdCreateFormSchema,
  getDefaultValues: getAzureEntraIdCreateDefaultValues,
  toPayload: getAzureEntraIdCreatePayload,
  Renderer: AzureEntraIdFields,
  commonFields: { name: { label: "密钥前缀" } },
  submitLabel: "Submit",
  edit: {
    schema: azureEntraIdEditFormSchema,
    getDefaultValues: getAzureEntraIdEditDefaultValues,
    toPayload: getAzureEntraIdEditPayload,
    submitLabel: "Submit",
    successMessage: "Successfully updated dynamic secret"
  }
});
