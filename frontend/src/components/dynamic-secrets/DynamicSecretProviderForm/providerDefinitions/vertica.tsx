import { Controller, useFormContext } from "react-hook-form";

import { OrgPermissionCan } from "@app/components/permissions";
import { Field, FieldDescription, FieldFeedback, FieldTitle } from "@app/components/v3";
import { GatewayPicker } from "@app/components/v3/platform/GatewayPicker";
import { OrgPermissionSubjects } from "@app/context";
import { OrgGatewayPermissionActions } from "@app/context/OrgPermissionContext/types";
import { DynamicSecretProviders } from "@app/hooks/api/dynamicSecret/types";

import { DynamicSecretProviderFields } from "../DynamicSecretProviderFields";
import { DynamicSecretProviderGroup } from "../DynamicSecretProviderGroup";
import { normalizeDynamicSecretGatewayValueForMode } from "../schemas";
import { defineDynamicSecretProvider, TDynamicSecretProviderRendererProps } from "../types";
import {
  getVerticaCreateDefaultValues,
  getVerticaCreatePayload,
  getVerticaEditDefaultValues,
  getVerticaEditPayload,
  TVerticaCreateFormValues,
  TVerticaEditFormValues,
  VERTICA_CUSTOM_RENDERER_REASONS,
  verticaCreateFormSchema,
  verticaEditFormSchema
} from "./verticaContract";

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
] as const;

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
] as const;

const passwordRequirementFields = [
  {
    name: "inputs.passwordRequirements.length",
    type: "number",
    label: "密码长度",
    description: "生成的密码总长度。"
  },
  {
    name: "inputs.passwordRequirements.required.lowercase",
    type: "number",
    label: "小写字母数量",
    description: "最少小写字母数量。",
    layout: "half"
  },
  {
    name: "inputs.passwordRequirements.required.uppercase",
    type: "number",
    label: "大写字母数量",
    description: "最少大写字母数量。",
    layout: "half"
  },
  {
    name: "inputs.passwordRequirements.required.digits",
    type: "number",
    label: "数字位数",
    description: "最少数字数量。",
    layout: "half"
  },
  {
    name: "inputs.passwordRequirements.required.symbols",
    type: "number",
    label: "符号数量",
    description: "最少符号数量。",
    layout: "half"
  },
  {
    name: "inputs.passwordRequirements.allowedSymbols",
    type: "text",
    label: "允许的符号",
    description: "密码生成器可用的符号。",
    isOptional: true
  }
] as const;

const VerticaFields = ({ mode }: TDynamicSecretProviderRendererProps) => {
  const { control, setValue, watch } = useFormContext<
    TVerticaCreateFormValues | TVerticaEditFormValues
  >();
  const gatewayId = watch("inputs.gatewayId");
  const gatewayPoolId = watch("inputs.gatewayPoolId");

  return (
    <>
      <DynamicSecretProviderGroup id="vertica-connection" presentation="panel">
        <OrgPermissionCan
          I={OrgGatewayPermissionActions.AttachGateways}
          a={OrgPermissionSubjects.Gateway}
        >
          {(isAllowed) => (
            <Controller
              control={control}
              name="inputs.gatewayId"
              render={({ fieldState: { error } }) => {
                const description = !isAllowed
                  ? "You don't have permission to attach gateways to resources."
                  : undefined;
                const hasFeedback = Boolean(description || error?.message);

                return (
                  <Field data-invalid={Boolean(error)} data-disabled={!isAllowed}>
                    <FieldTitle>网关</FieldTitle>
                    <GatewayPicker
                      isDisabled={!isAllowed}
                      isError={Boolean(error)}
                      value={{ gatewayId: gatewayId ?? null, gatewayPoolId: gatewayPoolId ?? null }}
                      onChange={({
                        gatewayId: nextGatewayId,
                        gatewayPoolId: nextGatewayPoolId
                      }) => {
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
                    {hasFeedback && (
                      <FieldFeedback
                        id="vertica-gateway-feedback"
                        description={description}
                        error={error?.message}
                      />
                    )}
                  </Field>
                );
              }}
            />
          )}
        </OrgPermissionCan>

        <DynamicSecretProviderFields fields={connectionFields} />
      </DynamicSecretProviderGroup>

      <DynamicSecretProviderGroup
        id="vertica-statements"
        presentation="collapse"
        title="修改 SQL 语句"
      >
        <DynamicSecretProviderFields fields={statementFields} />
      </DynamicSecretProviderGroup>

      <DynamicSecretProviderGroup
        id="vertica-password"
        presentation="collapse"
        title="密码配置（可选）"
      >
        <FieldDescription>对生成的数据库密码设置约束条件。</FieldDescription>
        <DynamicSecretProviderFields fields={passwordRequirementFields} />
      </DynamicSecretProviderGroup>
    </>
  );
};

export const verticaDynamicSecretProvider = defineDynamicSecretProvider({
  provider: DynamicSecretProviders.Vertica,
  label: "Vertica",
  customRenderer: {
    reasons: VERTICA_CUSTOM_RENDERER_REASONS,
    Component: VerticaFields
  },
  create: {
    schema: verticaCreateFormSchema,
    getDefaultValues: getVerticaCreateDefaultValues,
    toPayload: getVerticaCreatePayload,
    submitLabel: "Submit"
  },
  edit: {
    schema: verticaEditFormSchema,
    getDefaultValues: getVerticaEditDefaultValues,
    toPayload: getVerticaEditPayload,
    submitLabel: "Save",
    successMessage: "Successfully updated dynamic secret"
  }
});
