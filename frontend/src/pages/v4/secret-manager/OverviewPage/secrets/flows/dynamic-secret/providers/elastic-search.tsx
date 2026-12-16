import { Controller, useFormContext } from "react-hook-form";
import { Button } from "@infisical/cipher/ui/button";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { Select } from "@infisical/cipher/ui/select";

import {
  elasticSearchCreateFormSchema,
  elasticSearchEditFormSchema,
  getElasticSearchCreateDefaultValues,
  getElasticSearchCreatePayload,
  getElasticSearchEditDefaultValues,
  getElasticSearchEditPayload,
  type TElasticSearchFormValues
} from "@app/components/dynamic-secrets/DynamicSecretProviderForm/providerDefinitions/elasticSearchContract";
import type { TDynamicSecretProviderField } from "@app/components/dynamic-secrets/DynamicSecretProviderForm/types";
import { DynamicSecretProviders } from "@app/hooks/api/dynamicSecret/types";

import {
  fieldError,
  ProviderFields,
  ProviderGroup,
  SslRejectUnauthorizedField,
  usernameTemplateFieldDefinition
} from "../fields";
import { defineFlowProvider } from "../types";

const AUTH_TYPE_OPTIONS = [
  { value: "user", label: "Username/Password" },
  { value: "api-key", label: "API 密钥" }
];

const hostPortFields = [
  {
    name: "inputs.host",
    type: "text",
    label: "主机",
    placeholder: "elasticsearch.example.com",
    layout: "half"
  },
  { name: "inputs.port", type: "number", label: "端口", layout: "half" }
] satisfies readonly TDynamicSecretProviderField<TElasticSearchFormValues>[];

const advancedFields = [
  {
    name: "inputs.ca",
    type: "textarea",
    label: "CA (SSL)",
    placeholder: "-----BEGIN CERTIFICATE----- ...",
    isOptional: true,
    rows: 3
  },
  usernameTemplateFieldDefinition
] satisfies readonly TDynamicSecretProviderField<TElasticSearchFormValues>[];

function ElasticSearchFields() {
  const { control, setValue, watch } = useFormContext<TElasticSearchFormValues>();
  const authType = watch("inputs.auth.type");
  const roles = watch("inputs.roles") ?? [];
  const isUser = authType === "user";

  const setAuthType = (type: string) => {
    if (!type || type === authType) return;
    setValue(
      "inputs.auth",
      type === "user"
        ? { type, username: "", password: "" }
        : { type: "api-key", apiKey: "", apiKeyId: "" },
      { shouldDirty: true }
    );
  };

  return (
    <>
      <ProviderGroup id="elasticsearch-connection" presentation="panel">
        <ProviderFields fields={hostPortFields} />
        <div className="grid grid-cols-3 items-start gap-3">
          <Controller
            control={control}
            name="inputs.auth.type"
            render={({ field, fieldState: { error } }) => (
              <Field wide label="认证方式" error={fieldError(error)}>
                <Select
                  value={field.value}
                  invalid={Boolean(error)}
                  options={AUTH_TYPE_OPTIONS}
                  onValueChange={setAuthType}
                />
              </Field>
            )}
          />
          <Controller
            key={`identity-${authType}`}
            control={control}
            name={isUser ? "inputs.auth.username" : "inputs.auth.apiKeyId"}
            render={({ field, fieldState: { error } }) => (
              <Field wide label={isUser ? "用户名" : "API 密钥 ID"} error={fieldError(error)}>
                <Input
                  {...field}
                  value={field.value ?? ""}
                  placeholder={isUser ? "elastic" : "输入 API 密钥 ID"}
                  autoComplete="off"
                  invalid={Boolean(error)}
                />
              </Field>
            )}
          />
          <Controller
            key={`secret-${authType}`}
            control={control}
            name={isUser ? "inputs.auth.password" : "inputs.auth.apiKey"}
            render={({ field, fieldState: { error } }) => (
              <Field wide label={isUser ? "密码" : "API 密钥"} error={fieldError(error)}>
                <Input
                  {...field}
                  value={field.value ?? ""}
                  type="password"
                  placeholder={isUser ? "输入密码" : "输入 API 密钥"}
                  autoComplete="new-password"
                  invalid={Boolean(error)}
                />
              </Field>
            )}
          />
        </div>
      </ProviderGroup>

      <ProviderGroup
        id="elasticsearch-roles"
        presentation="panel"
        surface
        title="角色"
        description="内置角色（如 superuser 或 kibana_admin）或自定义角色。"
      >
        <Stack gap={12} align="start">
          {roles.map((_, index) => (
            <Controller
              // eslint-disable-next-line react/no-array-index-key -- roles are ordered scalars, so their identity is their index
              key={`elasticsearch-role-${index}`}
              control={control}
              name={`inputs.roles.${index}`}
              render={({ field, fieldState: { error } }) => (
                <Field wide label="角色" error={fieldError(error)}>
                  <Inline gap={8} align="start" wrap={false}>
                    <div className="min-w-0 flex-1">
                      <Input {...field} placeholder="超级用户" invalid={Boolean(error)} />
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      icon="trash"
                      iconOnly
                      aria-label={`移除角色 ${index + 1}`}
                      disabledReason={
                        roles.length === 1 ? "At least one role is required" : undefined
                      }
                      onClick={() =>
                        setValue(
                          "inputs.roles",
                          roles.filter((__, itemIndex) => itemIndex !== index),
                          { shouldDirty: true }
                        )
                      }
                    />
                  </Inline>
                </Field>
              )}
            />
          ))}
          <Button
            variant="outline"
            type="button"
            size="sm"
            icon="plus"
            onClick={() => setValue("inputs.roles", [...roles, ""], { shouldDirty: true })}
          >
            添加角色
          </Button>
        </Stack>
      </ProviderGroup>

      <ProviderGroup id="elasticsearch-advanced" presentation="collapse" title="高级">
        <ProviderFields fields={advancedFields} />
        <SslRejectUnauthorizedField<TElasticSearchFormValues> />
      </ProviderGroup>
    </>
  );
}

export const elasticSearchFlowProvider = defineFlowProvider({
  provider: DynamicSecretProviders.ElasticSearch,
  label: "Elasticsearch",
  schema: elasticSearchCreateFormSchema,
  getDefaultValues: getElasticSearchCreateDefaultValues,
  toPayload: getElasticSearchCreatePayload,
  Renderer: ElasticSearchFields,
  submitLabel: "Submit",
  edit: {
    schema: elasticSearchEditFormSchema,
    getDefaultValues: getElasticSearchEditDefaultValues,
    toPayload: getElasticSearchEditPayload,
    submitLabel: "Save",
    successMessage: "Successfully updated dynamic secret"
  }
});
