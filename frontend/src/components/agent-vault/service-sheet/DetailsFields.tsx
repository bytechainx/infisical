import { Controller, useFormContext } from "react-hook-form";
import { InfoIcon } from "lucide-react";

import {
  Checkbox,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  TagsInput,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { hostError } from "@app/helpers/agentVaultHostPattern";
import { pathPrefixError } from "@app/helpers/agentVaultPathPrefix";

import { DescriptionField } from "./DescriptionField";
import { HTTP_METHODS, isAllMethods, TServiceForm } from "./serviceSchema";

export const DetailsFields = () => {
  const { control, trigger, clearErrors } = useFormContext<TServiceForm>();

  return (
    <div className="flex flex-col gap-5">
      <Controller
        control={control}
        name="name"
        render={({ field, fieldState }) => (
          <Field>
            <FieldLabel>名称</FieldLabel>
            <FieldContent>
              <Input {...field} placeholder="datadog-us5" isError={Boolean(fieldState.error)} />
              <FieldDescription>请使用小写字母、数字和连字符。</FieldDescription>
              <FieldError>{fieldState.error?.message}</FieldError>
            </FieldContent>
          </Field>
        )}
      />

      <DescriptionField placeholder="查询 US5 站点的指标和日志" />

      <Controller
        control={control}
        name="hosts"
        render={({ field, fieldState }) => (
          <Field>
            <FieldLabel>主机</FieldLabel>
            <FieldContent>
              <Controller
                control={control}
                name="hostDraft"
                render={({ field: draft }) => (
                  <TagsInput
                    value={field.value}
                    onValueChange={field.onChange}
                    inputValue={draft.value}
                    onInputValueChange={(next) => {
                      draft.onChange(next);
                      if (fieldState.error) clearErrors("hosts");
                    }}
                    validateTag={hostError}
                    onValidationError={(reason) =>
                      reason ? trigger("hosts") : clearErrors("hosts")
                    }
                    isError={Boolean(fieldState.error)}
                    aria-label="主机"
                    placeholder="api.datadoghq.com"
                  />
                )}
              />
              <FieldDescription>
                该凭据仅发送至这些主机。允许使用诸如 *.example.com 的通配符。
              </FieldDescription>
              <FieldError
                errors={Array.isArray(fieldState.error) ? fieldState.error : [fieldState.error]}
              />
            </FieldContent>
          </Field>
        )}
      />

      <Controller
        control={control}
        name="methods"
        render={({ field, fieldState }) => (
          <Field>
            <FieldLabel>方式</FieldLabel>
            <FieldContent>
              <Field orientation="horizontal">
                <Checkbox
                  id="all-methods"
                  isChecked={isAllMethods(field.value)}
                  onCheckedChange={(checked) =>
                    field.onChange(checked === true ? [...HTTP_METHODS] : [])
                  }
                />
                <FieldLabel htmlFor="all-methods">所有方式</FieldLabel>
              </Field>

              <div
                role="group"
                aria-label="方式"
                className="mt-2 ml-6 grid w-fit grid-cols-4 gap-x-8 gap-y-2"
              >
                {HTTP_METHODS.map((method) => (
                  <Field key={method} orientation="horizontal" className="w-auto">
                    <Checkbox
                      id={`method-${method}`}
                      isChecked={field.value.includes(method)}
                      onCheckedChange={(checked) =>
                        // Rebuilt from the canonical list so a rechecked method lands back in its
                        // old slot rather than at the end.
                        field.onChange(
                          HTTP_METHODS.filter((candidate) =>
                            candidate === method
                              ? checked === true
                              : field.value.includes(candidate)
                          )
                        )
                      }
                    />
                    <FieldLabel htmlFor={`method-${method}`}>{method}</FieldLabel>
                  </Field>
                ))}
              </div>
              <FieldError>{fieldState.error?.message}</FieldError>
            </FieldContent>
          </Field>
        )}
      />

      <Controller
        control={control}
        name="pathPrefixes"
        render={({ field, fieldState }) => (
          <Field>
            <FieldLabel>
              路径
              <Tooltip>
                <TooltipTrigger asChild>
                  <InfoIcon />
                </TooltipTrigger>
                <TooltipContent className="max-w-xs">
                  此服务在其主机上允许的路由。前缀按完整路径段匹配，因此 /api/v1 涵盖 /api/v1/users，但不涵盖 /api/v10。
                </TooltipContent>
              </Tooltip>
            </FieldLabel>
            <FieldContent>
              <Controller
                control={control}
                name="pathDraft"
                render={({ field: draft }) => (
                  <TagsInput
                    value={field.value}
                    onValueChange={field.onChange}
                    inputValue={draft.value}
                    onInputValueChange={(next) => {
                      draft.onChange(next);
                      if (fieldState.error) clearErrors("pathPrefixes");
                    }}
                    validateTag={pathPrefixError}
                    onValidationError={(reason) =>
                      reason ? trigger("pathPrefixes") : clearErrors("pathPrefixes")
                    }
                    isError={Boolean(fieldState.error)}
                    aria-label="路径前缀"
                    placeholder="/api/v1"
                  />
                )}
              />
              <FieldDescription>留空表示允许所有路径。</FieldDescription>
              <FieldError
                errors={Array.isArray(fieldState.error) ? fieldState.error : [fieldState.error]}
              />
            </FieldContent>
          </Field>
        )}
      />
    </div>
  );
};
