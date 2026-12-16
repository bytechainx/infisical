import { Controller, useFormContext } from "react-hook-form";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { Field } from "@infisical/cipher/ui/field";

import {
  getIbmApiConnectCreateDefaultValues,
  getIbmApiConnectCreatePayload,
  getIbmApiConnectEditDefaultValues,
  getIbmApiConnectEditPayload,
  ibmApiConnectCreateFormSchema,
  ibmApiConnectEditFormSchema,
  normalizeIbmApiConnectGatewayValueForMode,
  type TIbmApiConnectFormValues
} from "@app/components/dynamic-secrets/DynamicSecretProviderForm/providerDefinitions/ibmApiConnectContract";
import type { TDynamicSecretProviderField } from "@app/components/dynamic-secrets/DynamicSecretProviderForm/types";
import { DynamicSecretProviders } from "@app/hooks/api/dynamicSecret/types";

import { useV4Adapter } from "../../../../../../data/adapters";
import type { IbmApiConnectOption } from "../../../../../../data/secrets/contract-options";
import { GatewayPicker } from "../../../../../../networking/gateway-picker";
import { fieldError, ProviderFields, ProviderGroup } from "../fields";
import { defineFlowProvider, type DynamicSecretRendererProps } from "../types";

const toComboboxOptions = (options: readonly IbmApiConnectOption[]) =>
  options.map((option) => ({ value: option.id, label: option.title || option.name }));

const credentialFields = [
  {
    name: "inputs.instanceUrl",
    type: "text",
    label: "实例地址",
    placeholder: "https://api-manager.example.com"
  },
  {
    name: "inputs.apiKey",
    type: "secret",
    label: "API 密钥",
    placeholder: "输入 API 密钥",
    autoComplete: "new-password"
  },
  {
    name: "inputs.clientId",
    type: "text",
    label: "客户端 ID",
    placeholder: "输入客户端 ID",
    layout: "half"
  },
  {
    name: "inputs.clientSecret",
    type: "secret",
    label: "客户端密钥",
    placeholder: "输入客户端密钥",
    autoComplete: "new-password",
    layout: "half"
  }
] satisfies readonly TDynamicSecretProviderField<TIbmApiConnectFormValues>[];

function IbmApiConnectFields({
  mode,
  context
}: Pick<DynamicSecretRendererProps, "mode" | "context">) {
  const { control, setValue, watch } = useFormContext<TIbmApiConnectFormValues>();
  const instanceUrl = watch("inputs.instanceUrl");
  const apiKey = watch("inputs.apiKey");
  const clientId = watch("inputs.clientId");
  const clientSecret = watch("inputs.clientSecret");
  const orgId = watch("inputs.orgId");
  const catalogId = watch("inputs.catalogId");
  const gatewayId = watch("inputs.gatewayId");
  const gatewayPoolId = watch("inputs.gatewayPoolId");
  const credentialsComplete = Boolean(instanceUrl && apiKey && clientId && clientSecret);
  const orgSelected = credentialsComplete && Boolean(orgId);
  const catalogSelected = orgSelected && Boolean(catalogId);

  const adapter = useV4Adapter("secrets");
  const credentials = {
    projectSlug: adapter.useProject(context.projectSlug).data?.slug ?? context.projectSlug,
    instanceUrl,
    apiKey,
    clientId,
    clientSecret
  };
  const organizations =
    adapter.useIbmApiConnectOrgs({ ...credentials, enabled: credentialsComplete }).data ?? [];
  const catalogs =
    adapter.useIbmApiConnectCatalogs({ ...credentials, orgId, enabled: orgSelected }).data ?? [];
  const applications =
    adapter.useIbmApiConnectApps({ ...credentials, orgId, catalogId, enabled: catalogSelected })
      .data ?? [];

  return (
    <>
      <ProviderGroup id="ibm-api-connect-connection">
        <Field wide label="网关">
          <GatewayPicker
            label="网关"
            value={{ gatewayId: gatewayId ?? null, gatewayPoolId: gatewayPoolId ?? null }}
            onChange={({ gatewayId: nextId, gatewayPoolId: nextPoolId }) => {
              setValue(
                "inputs.gatewayId",
                normalizeIbmApiConnectGatewayValueForMode(mode, nextId),
                { shouldDirty: true }
              );
              setValue(
                "inputs.gatewayPoolId",
                normalizeIbmApiConnectGatewayValueForMode(mode, nextPoolId),
                { shouldDirty: true }
              );
            }}
          />
        </Field>
        <ProviderFields fields={credentialFields} />
      </ProviderGroup>

      <ProviderGroup
        id="ibm-api-connect-remote"
        surface
        title="组织、目录与应用"
      >
        <Controller
          control={control}
          name="inputs.orgId"
          render={({ field, fieldState: { error } }) => (
            <Field
              wide
              label="组织"
              description={credentialsComplete ? undefined : "请先填写上方的所有凭据。"}
              error={fieldError(error)}
            >
              <Combobox
                label="组织"
                disabled={!credentialsComplete}
                invalid={Boolean(error)}
                options={toComboboxOptions(organizations)}
                value={organizations.find((option) => option.id === field.value)?.id ?? ""}
                onChange={(next) => {
                  field.onChange(next);
                  setValue("inputs.catalogId", "");
                  setValue("inputs.consumerOrgId", "");
                  setValue("inputs.appId", "");
                }}
                placeholder="选择组织..."
              />
            </Field>
          )}
        />
        <Controller
          control={control}
          name="inputs.catalogId"
          render={({ field, fieldState: { error } }) => (
            <Field
              wide
              label="目录"
              description={orgSelected ? undefined : "请先选择组织。"}
              error={fieldError(error)}
            >
              <Combobox
                label="目录"
                disabled={!orgSelected}
                invalid={Boolean(error)}
                options={toComboboxOptions(catalogs)}
                value={catalogs.find((option) => option.id === field.value)?.id ?? ""}
                onChange={(next) => {
                  field.onChange(next);
                  setValue("inputs.consumerOrgId", "");
                  setValue("inputs.appId", "");
                }}
                placeholder="选择目录..."
              />
            </Field>
          )}
        />
        <Controller
          control={control}
          name="inputs.appId"
          render={({ field, fieldState: { error } }) => (
            <Field
              wide
              label="应用"
              description={catalogSelected ? undefined : "请先选择一个目录。"}
              error={fieldError(error)}
            >
              <Combobox
                label="应用"
                disabled={!catalogSelected}
                invalid={Boolean(error)}
                options={toComboboxOptions(applications)}
                value={applications.find((option) => option.id === field.value)?.id ?? ""}
                onChange={(next) => {
                  field.onChange(next);
                  setValue(
                    "inputs.consumerOrgId",
                    applications.find((option) => option.id === next)?.consumerOrgId ?? ""
                  );
                }}
                placeholder="选择一个应用..."
              />
            </Field>
          )}
        />
      </ProviderGroup>
    </>
  );
}

export const ibmApiConnectFlowProvider = defineFlowProvider({
  provider: DynamicSecretProviders.IbmApiConnect,
  label: "IBM API Connect",
  schema: ibmApiConnectCreateFormSchema,
  getDefaultValues: getIbmApiConnectCreateDefaultValues,
  toPayload: getIbmApiConnectCreatePayload,
  Renderer: IbmApiConnectFields,
  submitLabel: "Submit",
  edit: {
    schema: ibmApiConnectEditFormSchema,
    getDefaultValues: getIbmApiConnectEditDefaultValues,
    toPayload: getIbmApiConnectEditPayload,
    submitLabel: "Save",
    successMessage: "Successfully updated dynamic secret"
  }
});
