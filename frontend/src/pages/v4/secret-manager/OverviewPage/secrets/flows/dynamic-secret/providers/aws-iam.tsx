import { Controller, useFieldArray, useFormContext } from "react-hook-form";
import { Button } from "@infisical/cipher/ui/button";
import { FieldError } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";

import {
  awsIamCreateFormSchema,
  awsIamEditFormSchema,
  getAwsIamCreateDefaultValues,
  getAwsIamCreatePayload,
  getAwsIamEditDefaultValues,
  getAwsIamEditPayload,
  TAwsIamFormValues
} from "@app/components/dynamic-secrets/DynamicSecretProviderForm/providerDefinitions/awsIamContract";
import { DEFAULT_DYNAMIC_SECRET_USERNAME_TEMPLATE } from "@app/components/dynamic-secrets/DynamicSecretProviderForm/schemas";
import type { TDynamicSecretProviderField } from "@app/components/dynamic-secrets/DynamicSecretProviderForm/types";
import {
  DynamicSecretAwsIamAuth,
  DynamicSecretAwsIamCredentialType,
  DynamicSecretProviders
} from "@app/hooks/api/dynamicSecret/types";

import { fieldError, ProviderFields, ProviderGroup } from "../fields";
import { defineFlowProvider } from "../types";

const methodOptions = [
  { label: "代入角色", value: DynamicSecretAwsIamAuth.AssumeRole },
  { label: "访问密钥", value: DynamicSecretAwsIamAuth.AccessKey }
];

function AwsIamFields() {
  const { control, watch } = useFormContext<TAwsIamFormValues>();
  const tags = useFieldArray({ control, name: "inputs.tags" });
  const method = watch("inputs.method");
  const credentialType = watch("inputs.credentialType");
  const isIamUser = credentialType !== DynamicSecretAwsIamCredentialType.TemporaryCredentials;
  const sessionSupported = !isIamUser && method === DynamicSecretAwsIamAuth.AssumeRole;
  const fields: TDynamicSecretProviderField<TAwsIamFormValues>[] = [
    {
      name: "inputs.method",
      type: "select",
      label: "认证方式",
      options: methodOptions
    },
    {
      name: "inputs.credentialType",
      type: "select",
      label: "凭据类型",
      options: [
        { label: "IAM 用户", value: DynamicSecretAwsIamCredentialType.IamUser },
        {
          label: "临时凭证",
          value: DynamicSecretAwsIamCredentialType.TemporaryCredentials
        }
      ]
    },
    ...(method === DynamicSecretAwsIamAuth.AccessKey
      ? [
          {
            name: "inputs.accessKey",
            type: "text",
            label: "访问密钥",
            placeholder: "AKIA...",
            layout: "half"
          } as const,
          {
            name: "inputs.secretAccessKey",
            type: "secret",
            label: "密钥访问密钥",
            placeholder: "输入私有访问密钥",
            layout: "half",
            autoComplete: "new-password"
          } as const
        ]
      : []),
    ...(method === DynamicSecretAwsIamAuth.AssumeRole
      ? [
          {
            name: "inputs.roleArn",
            type: "text",
            label: "角色 ARN",
            placeholder: "arn:aws:iam::123456789012:role/example-role"
          } as const
        ]
      : []),
    ...(isIamUser
      ? [
          {
            name: "inputs.awsPath",
            type: "text",
            label: "AWS 路径",
            placeholder: "/service-accounts/",
            isOptional: true
          } as const
        ]
      : []),
    { name: "inputs.region", type: "text", label: "区域", placeholder: "us-east-1" },
    {
      name: "inputs.permissionBoundaryPolicyArn",
      type: "text",
      label: "权限边界策略 ARN",
      placeholder: "arn:aws:iam::123456789012:policy/example-policy",
      isOptional: true
    },
    ...(isIamUser
      ? ([
          {
            name: "inputs.userGroups",
            type: "text",
            label: "AWS IAM 用户组",
            placeholder: "developers,operators",
            isOptional: true
          },
          {
            name: "inputs.policyArns",
            type: "textarea",
            label: "AWS 策略 ARN",
            isOptional: true
          },
          {
            name: "inputs.policyDocument",
            type: "textarea",
            label: "AWS IAM 策略文档",
            isOptional: true
          }
        ] as const)
      : []),
    ...(sessionSupported
      ? ([
          {
            name: "inputs.sessionPolicyArns",
            type: "textarea",
            label: "AWS 会话策略 ARN",
            isOptional: true
          },
          {
            name: "inputs.sessionPolicyDocument",
            type: "textarea",
            label: "AWS 会话策略文档",
            isOptional: true
          }
        ] as const)
      : []),
    ...(isIamUser
      ? ([
          {
            name: "usernameTemplate",
            type: "text",
            label: "用户名模板",
            placeholder: DEFAULT_DYNAMIC_SECRET_USERNAME_TEMPLATE
          }
        ] as const)
      : [])
  ];
  return (
    <>
      <ProviderGroup id="aws-iam-configuration">
        <ProviderFields fields={fields} />
      </ProviderGroup>
      {isIamUser && (
        <ProviderGroup id="aws-iam-tags" surface title="标签">
          <Stack gap={12} align="start">
            {tags.fields.map(({ id }, index) => (
              <div key={id} className="flex w-full items-start gap-3">
                <div className="grid flex-1 grid-cols-2 gap-3">
                  {(["key", "value"] as const).map((part) => (
                    <Controller
                      key={part}
                      control={control}
                      name={`inputs.tags.${index}.${part}`}
                      render={({ field, fieldState: { error } }) => (
                        <Stack gap={4}>
                          <Input
                            {...field}
                            aria-label={`标签 ${part} ${index + 1}`}
                            placeholder={part === "key" ? "密钥" : "值"}
                            invalid={Boolean(error)}
                          />
                          {fieldError(error) && <FieldError>{fieldError(error)}</FieldError>}
                        </Stack>
                      )}
                    />
                  ))}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  icon="trash"
                  iconOnly
                  aria-label={`移除标签 ${index + 1}`}
                  onClick={() => tags.remove(index)}
                >
                  移除标签 {index + 1}
                </Button>
              </div>
            ))}
            <Button
              variant="outline"
              type="button"
              size="sm"
              icon="plus"
              onClick={() => tags.append({ key: "", value: "" })}
            >
              添加标签
            </Button>
          </Stack>
        </ProviderGroup>
      )}
    </>
  );
}

export const awsIamFlowProvider = defineFlowProvider({
  provider: DynamicSecretProviders.AwsIam,
  label: "AWS IAM",
  schema: awsIamCreateFormSchema,
  getDefaultValues: getAwsIamCreateDefaultValues,
  toPayload: getAwsIamCreatePayload,
  Renderer: AwsIamFields,
  submitLabel: "Submit",
  edit: {
    schema: awsIamEditFormSchema,
    getDefaultValues: getAwsIamEditDefaultValues,
    toPayload: getAwsIamEditPayload,
    submitLabel: "Submit",
    successMessage: "Successfully updated dynamic secret"
  }
});
