import { type KeyboardEvent, useState } from "react";
import { Controller, useFormContext } from "react-hook-form";
import { Button } from "@infisical/cipher/ui/button";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { Select } from "@infisical/cipher/ui/select";

import {
  getSshCreateDefaultValues,
  getSshCreatePayload,
  getSshEditDefaultValues,
  getSshEditPayload,
  sshCreateFormSchema,
  sshEditFormSchema,
  TSshFormValues
} from "@app/components/dynamic-secrets/DynamicSecretProviderForm/providerDefinitions/sshContract";
import { sshCertKeyAlgorithms } from "@app/hooks/api/dynamicSecret/constants";
import { DynamicSecretProviders } from "@app/hooks/api/dynamicSecret/types";

import { fieldError, ProviderGroup } from "../fields";
import { defineFlowProvider, type DynamicSecretRendererProps } from "../types";

function SshFields({ mode }: Pick<DynamicSecretRendererProps, "mode">) {
  const { control, setValue, watch } = useFormContext<TSshFormValues>();
  const [principal, setPrincipal] = useState("");
  const principals = watch("inputs.principals");
  const addPrincipal = () => {
    const value = principal.trim();
    if (value && !principals.includes(value)) {
      setValue("inputs.principals", [...principals, value], {
        shouldValidate: true,
        shouldDirty: true
      });
    }
    setPrincipal("");
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      addPrincipal();
    }
  };

  return (
    <ProviderGroup id="ssh-configuration">
      <Controller
        control={control}
        name="inputs.principals"
        render={({ fieldState: { error } }) => (
          <Stack gap={8}>
            <Field
              wide
              label="允许的主体"
              description="可为其签发证书的用户名。"
              error={fieldError(error)}
            >
              <Inline gap={8}>
                <div className="flex-1">
                  <Input
                    value={principal}
                    onChange={(event) => setPrincipal(event.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="输入主体名称..."
                    invalid={Boolean(error)}
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  icon="plus"
                  onClick={addPrincipal}
                  disabledReason={principal.trim() ? undefined : "Enter a principal first"}
                >
                  添加
                </Button>
              </Inline>
            </Field>
            {principals.map((value, index) => (
              <Inline key={value} gap={8}>
                <div className="flex-1">
                  <Input value={value} readOnly aria-label={`主体 ${value}`} />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  icon="trash"
                  iconOnly
                  aria-label={`移除主体 ${value}`}
                  onClick={() =>
                    setValue(
                      "inputs.principals",
                      principals.filter((_, itemIndex) => itemIndex !== index),
                      { shouldValidate: true, shouldDirty: true }
                    )
                  }
                >
                  移除主体 {value}
                </Button>
              </Inline>
            ))}
          </Stack>
        )}
      />
      {(
        [
          {
            name: "inputs.keyAlgorithm",
            label: "密钥算法"
          },
          {
            name: "inputs.caKeyAlgorithm",
            label: "CA 密钥算法",
            description: "更改此项需要重新配置主机。"
          }
        ] as const
      ).map((definition) => (
        <Controller
          key={definition.name}
          control={control}
          name={definition.name}
          render={({ field, fieldState: { error } }) => (
            <Field
              wide
              label={definition.label}
              description={"description" in definition ? definition.description : undefined}
              error={fieldError(error)}
            >
              <Select
                value={field.value}
                invalid={Boolean(error)}
                options={sshCertKeyAlgorithms}
                onValueChange={(value) => {
                  if (!value || value === field.value) return;
                  field.onChange(value);
                }}
              />
            </Field>
          )}
        />
      ))}
      {mode === "edit" && (
        <ProviderGroup
          id="ssh-setup"
          presentation="collapse"
          title="基于证书的认证"
        >
          <Field
            wide
            label="配置命令"
            description="此本地预览中不存在证书颁发机构，因此没有可复制的安装命令。"
          >
            <Input value="" readOnly disabled />
          </Field>
          <Field
            wide
            label="CA 公钥"
            description="此本地预览中不存在证书颁发机构，因此没有可复制的公钥。"
          >
            <Input type="password" value="" readOnly disabled />
          </Field>
        </ProviderGroup>
      )}
    </ProviderGroup>
  );
}

export const sshFlowProvider = defineFlowProvider({
  provider: DynamicSecretProviders.Ssh,
  label: "SSH",
  schema: sshCreateFormSchema,
  getDefaultValues: getSshCreateDefaultValues,
  toPayload: getSshCreatePayload,
  Renderer: SshFields,
  submitLabel: "Submit",
  edit: {
    schema: sshEditFormSchema,
    getDefaultValues: getSshEditDefaultValues,
    toPayload: getSshEditPayload,
    submitLabel: "Submit",
    successMessage: "Successfully updated dynamic secret"
  }
});
