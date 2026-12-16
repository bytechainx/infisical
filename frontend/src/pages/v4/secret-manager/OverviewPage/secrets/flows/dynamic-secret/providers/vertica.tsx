import { Controller, useFormContext } from "react-hook-form";
import { Field } from "@infisical/cipher/ui/field";

import {
  getVerticaCreateDefaultValues,
  getVerticaCreatePayload,
  getVerticaEditDefaultValues,
  getVerticaEditPayload,
  type TVerticaCreateFormValues,
  type TVerticaEditFormValues,
  verticaCreateFormSchema,
  verticaEditFormSchema
} from "@app/components/dynamic-secrets/DynamicSecretProviderForm/providerDefinitions/verticaContract";
import { normalizeDynamicSecretGatewayValueForMode } from "@app/components/dynamic-secrets/DynamicSecretProviderForm/schemas";
import type { TDynamicSecretProviderField } from "@app/components/dynamic-secrets/DynamicSecretProviderForm/types";
import { DynamicSecretProviders } from "@app/hooks/api/dynamicSecret/types";

import { GatewayPicker } from "../../../../../../networking/gateway-picker";
import { fieldError, ProviderFields, ProviderGroup } from "../fields";
import { defineFlowProvider, type DynamicSecretRendererProps } from "../types";

const connectionFields = [
  {
    name: "inputs.host",
    type: "text",
    label: "主机",
    placeholder: "vertica.example.com",
    layout: "half"
  },
  { name: "inputs.port", type: "number", label: "端口", layout: "half" },
  {
    name: "inputs.database",
    type: "text",
    label: "数据库",
    placeholder: "VMart",
    layout: "half"
  },
  {
    name: "inputs.username",
    type: "text",
    label: "用户",
    placeholder: "dbadmin",
    autoComplete: "off",
    layout: "half"
  },
  {
    name: "inputs.password",
    type: "secret",
    label: "密码",
    placeholder: "输入数据库密码",
    autoComplete: "new-password",
    layout: "half"
  }
] satisfies readonly TDynamicSecretProviderField<TVerticaCreateFormValues>[];

const statementFields = [
  {
    name: "usernameTemplate",
    type: "text",
    label: "用户名模板",
    placeholder: "{{randomUsername}}"
  },
  { name: "inputs.creationStatement", type: "textarea", label: "创建语句", rows: 3 },
  {
    name: "inputs.revocationStatement",
    type: "textarea",
    label: "撤销语句",
    rows: 3
  }
] satisfies readonly TDynamicSecretProviderField<TVerticaCreateFormValues>[];

const passwordRequirementFields = [
  {
    name: "inputs.passwordRequirements.length",
    type: "number",
    label: "密码长度"
  },
  {
    name: "inputs.passwordRequirements.required.lowercase",
    type: "number",
    label: "小写字母数量",
    layout: "half"
  },
  {
    name: "inputs.passwordRequirements.required.uppercase",
    type: "number",
    label: "大写字母数量",
    layout: "half"
  },
  {
    name: "inputs.passwordRequirements.required.digits",
    type: "number",
    label: "数字位数",
    layout: "half"
  },
  {
    name: "inputs.passwordRequirements.required.symbols",
    type: "number",
    label: "符号数量",
    layout: "half"
  },
  {
    name: "inputs.passwordRequirements.allowedSymbols",
    type: "text",
    label: "允许的符号",
    isOptional: true
  }
] satisfies readonly TDynamicSecretProviderField<TVerticaCreateFormValues>[];

function VerticaFields({ mode }: Pick<DynamicSecretRendererProps, "mode">) {
  const { control, setValue, watch } = useFormContext<
    TVerticaCreateFormValues | TVerticaEditFormValues
  >();
  const gatewayId = watch("inputs.gatewayId");
  const gatewayPoolId = watch("inputs.gatewayPoolId");

  return (
    <>
      <ProviderGroup id="vertica-connection">
        <Controller
          control={control}
          name="inputs.gatewayId"
          render={({ fieldState: { error } }) => (
            <Field wide label="网关" error={fieldError(error)}>
              <GatewayPicker
                label="网关"
                invalid={Boolean(error)}
                value={{ gatewayId: gatewayId ?? null, gatewayPoolId: gatewayPoolId ?? null }}
                onChange={({ gatewayId: nextGatewayId, gatewayPoolId: nextGatewayPoolId }) => {
                  setValue(
                    "inputs.gatewayId",
                    normalizeDynamicSecretGatewayValueForMode(mode, nextGatewayId),
                    { shouldDirty: true }
                  );
                  setValue(
                    "inputs.gatewayPoolId",
                    normalizeDynamicSecretGatewayValueForMode(mode, nextGatewayPoolId),
                    { shouldDirty: true }
                  );
                }}
              />
            </Field>
          )}
        />
        <ProviderFields fields={connectionFields} />
      </ProviderGroup>

      <ProviderGroup id="vertica-statements" presentation="collapse" title="修改 SQL 语句">
        <ProviderFields fields={statementFields} />
      </ProviderGroup>

      <ProviderGroup
        id="vertica-password"
        presentation="collapse"
        title="密码配置（可选）"
      >
        <ProviderFields fields={passwordRequirementFields} />
      </ProviderGroup>
    </>
  );
}

export const verticaFlowProvider = defineFlowProvider({
  provider: DynamicSecretProviders.Vertica,
  label: "Vertica",
  schema: verticaCreateFormSchema,
  getDefaultValues: getVerticaCreateDefaultValues,
  toPayload: getVerticaCreatePayload,
  Renderer: VerticaFields,
  submitLabel: "Submit",
  edit: {
    schema: verticaEditFormSchema,
    getDefaultValues: getVerticaEditDefaultValues,
    toPayload: getVerticaEditPayload,
    submitLabel: "Save",
    successMessage: "Successfully updated dynamic secret"
  }
});
