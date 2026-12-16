import { Controller, useFieldArray, useFormContext } from "react-hook-form";
import { Button } from "@infisical/cipher/ui/button";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";

import {
  getOAuth2CreateDefaultValues,
  getOAuth2CreatePayload,
  getOAuth2EditDefaultValues,
  getOAuth2EditPayload,
  OAUTH2_MAX_EXTRA_PARAMS,
  oauth2CreateFormSchema,
  oauth2EditFormSchema,
  TOAuth2CreateFormValues
} from "@app/components/dynamic-secrets/DynamicSecretProviderForm/providerDefinitions/oauth2Contract";
import type { TDynamicSecretProviderField } from "@app/components/dynamic-secrets/DynamicSecretProviderForm/types";
import { DynamicSecretProviders, OAuth2ClientAuthMethod } from "@app/hooks/api/dynamicSecret/types";

import { fieldError, ProviderFields, ProviderGroup } from "../fields";
import { defineFlowProvider, type DynamicSecretRendererProps } from "../types";

const connectionFields = [
  {
    name: "inputs.tokenUrl",
    type: "text",
    label: "令牌 URL",
    placeholder: "https://auth.example.com/oauth2/token"
  },
  {
    name: "inputs.revocationUrl",
    type: "text",
    label: "吊销 URL",
    placeholder: "https://auth.example.com/oauth2/revoke",
    description: "租约结束时调用以吊销每个租约令牌的 RFC 7009 端点。"
  },
  {
    name: "inputs.clientAuth.method",
    type: "select",
    label: "客户端身份验证",
    options: [
      { label: "HTTP Basic 请求头", value: OAuth2ClientAuthMethod.ClientSecretBasic },
      { label: "请求正文", value: OAuth2ClientAuthMethod.ClientSecretPost }
    ]
  },
  {
    name: "inputs.clientId",
    type: "text",
    label: "客户端 ID",
    placeholder: "输入 OAuth 2.0 客户端 ID",
    layout: "half"
  },
  {
    name: "inputs.clientAuth.clientSecret",
    type: "secret",
    label: "客户端密钥",
    placeholder: "输入 OAuth 2.0 客户端密钥",
    autoComplete: "new-password",
    layout: "half"
  },
  {
    name: "inputs.scope",
    type: "text",
    label: "范围",
    placeholder: "read:orders write:orders",
    isOptional: true,
    description: "以空格分隔。留空则使用客户端的默认作用域。"
  }
] satisfies readonly TDynamicSecretProviderField<TOAuth2CreateFormValues>[];

const editConnectionFields = connectionFields.map((field) =>
  field.name === "inputs.clientAuth.clientSecret"
    ? {
        ...field,
        placeholder: "••••••••",
        isOptional: true,
        description: "留空以保留当前客户端密钥。"
      }
    : field
);

function OAuth2Fields({ mode }: Pick<DynamicSecretRendererProps, "mode">) {
  const { control } = useFormContext<TOAuth2CreateFormValues>();
  const extraParams = useFieldArray({ control, name: "inputs.extraParams" });

  return (
    <>
      <ProviderGroup id="oauth2-configuration">
        <ProviderFields fields={mode === "edit" ? editConnectionFields : connectionFields} />
      </ProviderGroup>

      <ProviderGroup
        id="oauth2-extra-params"
        surface
        title="额外参数"
        description="随令牌请求一同发送，例如受众或资源。"
      >
        <Stack gap={12} align="start">
          {extraParams.fields.map(({ id }, index) => (
            <div key={id} className="flex w-full items-end gap-3">
              <div className="grid flex-1 grid-cols-2 gap-3">
                {(["key", "value"] as const).map((part) => (
                  <Controller
                    key={part}
                    control={control}
                    name={`inputs.extraParams.${index}.${part}`}
                    render={({ field, fieldState: { error } }) => (
                      <Field
                        wide
                        label={part === "key" ? "名称" : "值"}
                        error={fieldError(error)}
                      >
                        <Input
                          {...field}
                          placeholder={part === "key" ? "受众" : "https://api.example.com"}
                          invalid={Boolean(error)}
                        />
                      </Field>
                    )}
                  />
                ))}
              </div>
              <Button
                type="button"
                variant="outline"
                icon="trash"
                iconOnly
                aria-label={`移除参数 ${index + 1}`}
                onClick={() => extraParams.remove(index)}
              >
                移除参数 {index + 1}
              </Button>
            </div>
          ))}
          <Button
            variant="outline"
            type="button"
            size="sm"
            icon="plus"
            disabledReason={
              extraParams.fields.length >= OAUTH2_MAX_EXTRA_PARAMS
                ? `You can add up to ${OAUTH2_MAX_EXTRA_PARAMS} parameters`
                : undefined
            }
            onClick={() => extraParams.append({ key: "", value: "" })}
          >
            添加参数
          </Button>
        </Stack>
      </ProviderGroup>
    </>
  );
}

const commonFields = {
  ttlDescription:
    "TTLs must fit within the token lifetime the authorization server reports, if any."
};

export const oauth2FlowProvider = defineFlowProvider({
  provider: DynamicSecretProviders.OAuth2,
  label: "OAuth 2.0",
  schema: oauth2CreateFormSchema,
  getDefaultValues: getOAuth2CreateDefaultValues,
  toPayload: getOAuth2CreatePayload,
  Renderer: OAuth2Fields,
  commonFields,
  submitLabel: "Submit",
  edit: {
    schema: oauth2EditFormSchema,
    getDefaultValues: getOAuth2EditDefaultValues,
    toPayload: getOAuth2EditPayload,
    commonFields,
    submitLabel: "Submit",
    successMessage: "Successfully updated dynamic secret"
  }
});
