import { Controller, useFieldArray, useFormContext } from "react-hook-form";
import { Button } from "@infisical/cipher/ui/button";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { useParams } from "@tanstack/react-router";

import {
  gcpIamCreateFormSchema,
  gcpIamEditFormSchema,
  getGcpIamCreateDefaultValues,
  getGcpIamCreatePayload,
  getGcpIamEditDefaultValues,
  getGcpIamEditPayload,
  TGcpIamFormValues
} from "@app/components/dynamic-secrets/DynamicSecretProviderForm/providerDefinitions/gcpIamContract";
import { DynamicSecretProviders } from "@app/hooks/api/dynamicSecret/types";

import { fieldError, ProviderGroup } from "../fields";
import { defineFlowProvider } from "../types";

function GcpIamFields() {
  const { orgId } = useParams({ from: "/v4/organizations/$orgId" });
  const suffix = orgId.split("-").slice(0, 2).join("-");
  const { control } = useFormContext<TGcpIamFormValues>();
  const scopes = useFieldArray({ control, name: "inputs.tokenScopes" });

  return (
    <ProviderGroup id="gcp-iam-configuration">
      <Controller
        control={control}
        name="inputs.serviceAccountEmail"
        render={({ field, fieldState: { error } }) => (
          <Field
            wide
            label="服务账户邮箱"
            description={`服务账户 ID（“@”前面的部分）必须以组织 ID 的前两段结尾：“${suffix}”。示例：my-service-account-${suffix}@my-project.iam.gserviceaccount.com`}
            error={fieldError(error)}
          >
            <Input
              {...field}
              placeholder="example@project.iam.gserviceaccount.com"
              invalid={Boolean(error)}
            />
          </Field>
        )}
      />
      <Field wide label="令牌作用域" group>
        <Stack gap={12} align="start">
          {scopes.fields.map(({ id }, index) => (
            <Controller
              key={id}
              control={control}
              name={`inputs.tokenScopes.${index}.value`}
              render={({ field, fieldState: { error } }) => (
                <div className="flex w-full items-end gap-3">
                  <Field wide className="flex-1" label="令牌作用域" error={fieldError(error)}>
                    <Input
                      {...field}
                      placeholder="https://www.googleapis.com/auth/cloud-platform"
                      invalid={Boolean(error)}
                    />
                  </Field>
                  <Button
                    type="button"
                    variant="outline"
                    icon="trash"
                    iconOnly
                    aria-label={`移除作用域 ${index + 1}`}
                    onClick={() => scopes.remove(index)}
                  >
                    移除范围 {index + 1}
                  </Button>
                </div>
              )}
            />
          ))}
          <Button
            variant="outline"
            type="button"
            size="sm"
            icon="plus"
            onClick={() => scopes.append({ value: "" })}
          >
            添加作用域
          </Button>
        </Stack>
      </Field>
    </ProviderGroup>
  );
}

export const gcpIamFlowProvider = defineFlowProvider({
  provider: DynamicSecretProviders.GcpIam,
  label: "GCP IAM",
  schema: gcpIamCreateFormSchema,
  getDefaultValues: getGcpIamCreateDefaultValues,
  toPayload: getGcpIamCreatePayload,
  Renderer: GcpIamFields,
  submitLabel: "Submit",
  edit: {
    schema: gcpIamEditFormSchema,
    getDefaultValues: getGcpIamEditDefaultValues,
    toPayload: getGcpIamEditPayload,
    submitLabel: "Submit",
    successMessage: "Successfully updated dynamic secret"
  }
});
