import { Controller, useFieldArray, useFormContext } from "react-hook-form";
import { PlusIcon, Trash2Icon } from "lucide-react";

import { Button, Field, FieldError, FieldLabel, IconButton, Input } from "@app/components/v3";
import { DynamicSecretProviders, OAuth2ClientAuthMethod } from "@app/hooks/api/dynamicSecret/types";

import { DynamicSecretProviderFields } from "../DynamicSecretProviderFields";
import { DynamicSecretProviderGroup } from "../DynamicSecretProviderGroup";
import {
  defineDynamicSecretProvider,
  TDynamicSecretProviderCommonFields,
  TDynamicSecretProviderField,
  TDynamicSecretProviderRendererProps
} from "../types";
import {
  getOAuth2CreateDefaultValues,
  getOAuth2CreatePayload,
  getOAuth2EditDefaultValues,
  getOAuth2EditPayload,
  OAUTH2_CUSTOM_RENDERER_REASONS,
  OAUTH2_MAX_EXTRA_PARAMS,
  oauth2CreateFormSchema,
  oauth2EditFormSchema,
  TOAuth2EditFormValues
} from "./oauth2Contract";

const getConnectionFields = (mode: TDynamicSecretProviderRendererProps["mode"]) =>
  [
    {
      name: "inputs.tokenUrl",
      type: "text",
      label: "令牌 URL",
      placeholder: "https://auth.example.com/oauth2/token",
      description: "授权服务器的 OAuth 2.0 令牌端点。"
    },
    {
      name: "inputs.revocationUrl",
      type: "text",
      label: "吊销 URL",
      placeholder: "https://auth.example.com/oauth2/revoke",
      description:
        "租约结束时，Infisical 调用以吊销每个租约访问令牌的 RFC 7009 端点。"
    },
    {
      name: "inputs.clientAuth.method",
      type: "select",
      label: "客户端身份验证",
      description:
        "Infisical 向令牌端点和撤销端点发送客户端凭据的方式。",
      options: [
        {
          label: "HTTP Basic 请求头",
          value: OAuth2ClientAuthMethod.ClientSecretBasic
        },
        {
          label: "请求正文",
          value: OAuth2ClientAuthMethod.ClientSecretPost
        }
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
      placeholder: mode === "edit" ? "••••••••" : "输入 OAuth 2.0 客户端密钥",
      autoComplete: "new-password",
      layout: "half",
      ...(mode === "edit"
        ? { isOptional: true, description: "留空以保留当前客户端密钥。" }
        : {})
    },
    {
      name: "inputs.scope",
      type: "text",
      label: "范围",
      placeholder: "read:orders write:orders",
      isOptional: true,
      description: "以空格分隔的作用域。留空则使用客户端的默认作用域。"
    }
  ] satisfies readonly TDynamicSecretProviderField<TOAuth2EditFormValues>[];

const OAuth2Fields = ({ mode }: TDynamicSecretProviderRendererProps) => {
  const { control } = useFormContext<TOAuth2EditFormValues>();
  const extraParams = useFieldArray({ control, name: "inputs.extraParams" });

  return (
    <>
      <DynamicSecretProviderGroup id="oauth2-configuration" presentation="panel">
        <DynamicSecretProviderFields<TOAuth2EditFormValues> fields={getConnectionFields(mode)} />
      </DynamicSecretProviderGroup>

      <DynamicSecretProviderGroup
        id="oauth2-extra-params"
        presentation="panel"
        surface
        title="额外参数"
        description="随令牌请求一同发送的附加表单参数，例如 audience 或 resource。"
      >
        <div className="flex flex-col gap-3">
          {extraParams.fields.map(({ id }, index) => (
            <div
              key={id}
              className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
            >
              {(["key", "value"] as const).map((part) => (
                <Controller
                  key={part}
                  control={control}
                  name={`inputs.extraParams.${index}.${part}`}
                  render={({ field, fieldState: { error } }) => {
                    const inputId = `oauth2-extra-param-${index}-${part}`;
                    const errorId = `${inputId}-error`;

                    return (
                      <Field data-invalid={Boolean(error)}>
                        <FieldLabel htmlFor={inputId}>
                          {part === "key" ? "名称" : "值"}
                        </FieldLabel>
                        <Input
                          {...field}
                          id={inputId}
                          placeholder={part === "key" ? "受众" : "https://api.example.com"}
                          isError={Boolean(error)}
                          aria-describedby={error ? errorId : undefined}
                        />
                        {error?.message && <FieldError id={errorId}>{error.message}</FieldError>}
                      </Field>
                    );
                  }}
                />
              ))}
              <div className="flex flex-col gap-2">
                <FieldLabel className="pointer-events-none invisible select-none" aria-hidden>
                  &nbsp;
                </FieldLabel>
                <IconButton
                  type="button"
                  variant="outline"
                  aria-label={`移除参数 ${index + 1}`}
                  onClick={() => extraParams.remove(index)}
                >
                  <Trash2Icon />
                </IconButton>
              </div>
            </div>
          ))}
          <Button
            type="button"
            size="sm"
            className="self-start"
            isDisabled={extraParams.fields.length >= OAUTH2_MAX_EXTRA_PARAMS}
            onClick={() => extraParams.append({ key: "", value: "" })}
          >
            <PlusIcon />
            添加参数
          </Button>
        </div>
      </DynamicSecretProviderGroup>
    </>
  );
};

const oauth2CommonFields: TDynamicSecretProviderCommonFields = {
  ttlDescription:
    "TTLs must fit within the token lifetime the authorization server sets. They aren't checked if the server doesn't report a lifetime."
};

export const oauth2DynamicSecretProvider = defineDynamicSecretProvider({
  provider: DynamicSecretProviders.OAuth2,
  label: "OAuth 2.0",
  customRenderer: {
    reasons: OAUTH2_CUSTOM_RENDERER_REASONS,
    Component: OAuth2Fields
  },
  create: {
    schema: oauth2CreateFormSchema,
    getDefaultValues: getOAuth2CreateDefaultValues,
    toPayload: getOAuth2CreatePayload,
    commonFields: oauth2CommonFields,
    submitLabel: "Submit"
  },
  edit: {
    schema: oauth2EditFormSchema,
    getDefaultValues: getOAuth2EditDefaultValues,
    toPayload: getOAuth2EditPayload,
    commonFields: oauth2CommonFields,
    submitLabel: "Submit",
    successMessage: "Successfully updated dynamic secret"
  }
});
