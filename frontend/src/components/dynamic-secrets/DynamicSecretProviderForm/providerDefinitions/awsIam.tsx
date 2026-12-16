import { Controller, useFieldArray, useFormContext } from "react-hook-form";
import { PlusIcon, Trash2Icon } from "lucide-react";

import { Button, Field, FieldError, FieldLabel, IconButton, Input } from "@app/components/v3";
import { useGetServerConfig } from "@app/hooks/api/admin";
import {
  DynamicSecretAwsIamAuth,
  DynamicSecretAwsIamCredentialType,
  DynamicSecretProviders
} from "@app/hooks/api/dynamicSecret/types";

import { DynamicSecretProviderFields } from "../DynamicSecretProviderFields";
import { DynamicSecretProviderGroup } from "../DynamicSecretProviderGroup";
import { DEFAULT_DYNAMIC_SECRET_USERNAME_TEMPLATE } from "../schemas";
import { defineDynamicSecretProvider, TDynamicSecretProviderField } from "../types";
import {
  AWS_IAM_CUSTOM_RENDERER_REASONS,
  awsIamCreateFormSchema,
  awsIamEditFormSchema,
  getAwsIamCreateDefaultValues,
  getAwsIamCreatePayload,
  getAwsIamEditDefaultValues,
  getAwsIamEditPayload,
  TAwsIamFormValues
} from "./awsIamContract";

const AwsIamFields = () => {
  const { data: serverConfig } = useGetServerConfig();
  const { control, watch } = useFormContext<TAwsIamFormValues>();
  const tags = useFieldArray({ control, name: "inputs.tags" });
  const method = watch("inputs.method");
  const credentialType = watch("inputs.credentialType");
  const isIamUser = credentialType !== DynamicSecretAwsIamCredentialType.TemporaryCredentials;
  const sessionSupported = !isIamUser && method === DynamicSecretAwsIamAuth.AssumeRole;
  const methodOptions = [
    { label: "代入角色", value: DynamicSecretAwsIamAuth.AssumeRole },
    { label: "访问密钥", value: DynamicSecretAwsIamAuth.AccessKey },
    ...(serverConfig?.kubernetesAutoFetchServiceAccountToken
      ? [{ label: "IRSA", value: DynamicSecretAwsIamAuth.IRSA }]
      : [])
  ];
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
    ...(!isIamUser
      ? []
      : [
          {
            name: "inputs.awsPath",
            type: "text",
            label: "AWS 路径",
            placeholder: "/service-accounts/",
            isOptional: true
          } as const
        ]),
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
      <DynamicSecretProviderGroup id="aws-iam-configuration" presentation="panel">
        <DynamicSecretProviderFields fields={fields} />
      </DynamicSecretProviderGroup>
      {isIamUser && (
        <DynamicSecretProviderGroup id="aws-iam-tags" presentation="panel" surface title="标签">
          <div className="flex flex-col gap-3">
            {tags.fields.map(({ id }, index) => (
              <div
                key={id}
                className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
              >
                <Controller
                  control={control}
                  name={`inputs.tags.${index}.key`}
                  render={({ field, fieldState: { error } }) => (
                    <Field data-invalid={Boolean(error)}>
                      <FieldLabel htmlFor={`aws-tag-key-${index}`} className="sr-only">
                        标签键 {index + 1}
                      </FieldLabel>
                      <Input
                        {...field}
                        id={`aws-tag-key-${index}`}
                        placeholder="密钥"
                        isError={Boolean(error)}
                      />
                      <FieldError>{error?.message}</FieldError>
                    </Field>
                  )}
                />
                <Controller
                  control={control}
                  name={`inputs.tags.${index}.value`}
                  render={({ field, fieldState: { error } }) => (
                    <Field data-invalid={Boolean(error)}>
                      <FieldLabel htmlFor={`aws-tag-value-${index}`} className="sr-only">
                        标签值 {index + 1}
                      </FieldLabel>
                      <Input
                        {...field}
                        id={`aws-tag-value-${index}`}
                        placeholder="值"
                        isError={Boolean(error)}
                      />
                      <FieldError>{error?.message}</FieldError>
                    </Field>
                  )}
                />
                <div className="flex flex-col gap-2">
                  <FieldLabel className="pointer-events-none invisible select-none" aria-hidden>
                    &nbsp;
                  </FieldLabel>
                  <IconButton
                    type="button"
                    variant="outline"
                    aria-label={`移除标签 ${index + 1}`}
                    onClick={() => tags.remove(index)}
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
              onClick={() => tags.append({ key: "", value: "" })}
            >
              <PlusIcon />
              添加标签
            </Button>
          </div>
        </DynamicSecretProviderGroup>
      )}
    </>
  );
};

export const awsIamDynamicSecretProvider = defineDynamicSecretProvider({
  provider: DynamicSecretProviders.AwsIam,
  label: "AWS IAM",
  customRenderer: {
    reasons: AWS_IAM_CUSTOM_RENDERER_REASONS,
    Component: AwsIamFields
  },
  create: {
    schema: awsIamCreateFormSchema,
    getDefaultValues: getAwsIamCreateDefaultValues,
    toPayload: getAwsIamCreatePayload,
    submitLabel: "Submit"
  },
  edit: {
    schema: awsIamEditFormSchema,
    getDefaultValues: getAwsIamEditDefaultValues,
    toPayload: getAwsIamEditPayload,
    submitLabel: "Submit",
    successMessage: "Successfully updated dynamic secret"
  }
});
