import { ReactNode } from "react";
import { Controller, useFieldArray, useFormContext } from "react-hook-form";
import { InfoIcon, PlusIcon, TrashIcon } from "lucide-react";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Button,
  Checkbox,
  CopyButton,
  Field,
  FieldContent,
  FieldError,
  FieldLabel,
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
  IconButton,
  Input,
  InputGroup,
  InputGroupAddon,
  InputGroupInput
} from "@app/components/v3";
import { AgentVaultSubstitutionSurface } from "@app/hooks/api/agentVault";

import { SecretInput } from "./CredentialFields";
import {
  MAX_CUSTOM_HEADERS,
  MAX_SUBSTITUTIONS,
  SURFACE_LABELS,
  TServiceForm,
  UNCHANGED_SECRET
} from "./serviceSchema";
import { useServiceVariables } from "./ServiceVariablesContext";
import { SubstitutionExample } from "./SubstitutionExample";

export const ADVANCED_ITEM = "advanced-options";

const SURFACES = Object.values(AgentVaultSubstitutionSurface);

const RemoveRowButton = ({
  ariaLabel,
  hasLabelRow,
  onClick
}: {
  ariaLabel: string;
  hasLabelRow: boolean;
  onClick: () => void;
}) => (
  <div className="flex flex-col gap-0.5">
    {hasLabelRow && (
      <FieldLabel className="pointer-events-none invisible text-xs select-none" aria-hidden>
        &nbsp;
      </FieldLabel>
    )}
    <div className="flex h-9 items-center">
      <IconButton
        aria-label={ariaLabel}
        variant="ghost"
        size="xs"
        className="hover:text-danger"
        onClick={onClick}
      >
        <TrashIcon className="size-4" />
      </IconButton>
    </div>
  </div>
);

export const TransformationsFields = ({
  openItem,
  onOpenChange,
  hasSubstitutions = true,
  children
}: {
  openItem: string;
  onOpenChange: (item: string) => void;
  hasSubstitutions?: boolean;
  children?: ReactNode;
}) => {
  const { control, getValues } = useFormContext<TServiceForm>();
  const { storedKeys } = useServiceVariables();
  const customHeaders = useFieldArray({ control, name: "customHeaders" });
  const substitutions = useFieldArray({ control, name: "substitutions" });

  return (
    <Accordion
      type="single"
      collapsible
      variant="ghost"
      value={openItem}
      onValueChange={onOpenChange}
    >
      <AccordionItem value={ADVANCED_ITEM}>
        <AccordionTrigger>高级选项</AccordionTrigger>
        <AccordionContent>
          <div className="flex flex-col gap-5">
            {children}
            <div className="flex flex-col gap-3">
              <div>
                <p className="text-sm font-medium">自定义请求头</p>
                <p className="mt-1 text-xs text-muted">
                  除凭据外，还会附加到发往此服务的每个请求中。
                </p>
              </div>
              {customHeaders.fields.length > 0 && (
                <div className="flex flex-col gap-3 rounded-md border border-border bg-container/50 p-4">
                  {customHeaders.fields.map((row, index) => (
                    <div key={row.id} className="flex items-start gap-3">
                      <Controller
                        control={control}
                        name={`customHeaders.${index}.name`}
                        render={({ field, fieldState }) => (
                          <Field className="flex-1">
                            <FieldContent>
                              {index === 0 && <FieldLabel className="text-xs">名称</FieldLabel>}
                              <Input
                                {...field}
                                aria-label="请求头名称"
                                placeholder="X-Org-Id"
                                isError={Boolean(fieldState.error)}
                              />
                              <FieldError>{fieldState.error?.message}</FieldError>
                            </FieldContent>
                          </Field>
                        )}
                      />
                      <Controller
                        control={control}
                        name={`customHeaders.${index}.prefix`}
                        render={({ field, fieldState }) => (
                          <Field className="w-28">
                            <FieldContent>
                              {index === 0 && <FieldLabel className="text-xs">前缀</FieldLabel>}
                              <Input
                                {...field}
                                aria-label="请求头前缀"
                                placeholder="令牌"
                                isError={Boolean(fieldState.error)}
                              />
                              <FieldError>{fieldState.error?.message}</FieldError>
                            </FieldContent>
                          </Field>
                        )}
                      />
                      <Controller
                        control={control}
                        name={`customHeaders.${index}.value`}
                        render={({ field, fieldState }) => (
                          <Field className="flex-1">
                            <FieldContent>
                              {index === 0 && <FieldLabel className="text-xs">值</FieldLabel>}
                              <SecretInput
                                field={field}
                                label="请求头值"
                                ariaLabel="Header value"
                                placeholder="输入值"
                                isError={Boolean(fieldState.error)}
                                isUntouched={field.value === UNCHANGED_SECRET}
                                hasStoredSecret={Boolean(getValues(`customHeaders.${index}.id`))}
                                canBeCleared={false}
                                storedKeys={
                                  storedKeys.customHeaders[
                                    getValues(`customHeaders.${index}.id`) ?? ""
                                  ]
                                }
                              />
                              <FieldError>{fieldState.error?.message}</FieldError>
                            </FieldContent>
                          </Field>
                        )}
                      />
                      <RemoveRowButton
                        ariaLabel={`Remove header ${index + 1}`}
                        hasLabelRow={index === 0}
                        onClick={() => customHeaders.remove(index)}
                      />
                    </div>
                  ))}
                </div>
              )}

              {customHeaders.fields.length < MAX_CUSTOM_HEADERS && (
                <Button
                  variant="ghost"
                  size="xs"
                  className="self-start"
                  onClick={() => customHeaders.append({ name: "", prefix: "", value: "" })}
                >
                  <PlusIcon className="mr-1 size-4" />
                  添加自定义请求头
                </Button>
              )}

              <Controller
                control={control}
                name="customHeaders"
                render={({ fieldState }) => <FieldError>{fieldState.error?.message}</FieldError>}
              />
            </div>

            {hasSubstitutions && (
              <div className="flex flex-col gap-3">
                <div>
                  <p className="text-sm font-medium">替换</p>
                  <p className="mt-1 text-xs text-muted">
                    您的智能体发送占位符。代理在转发前会将其替换为真实值。
                  </p>
                </div>
                <div className="flex flex-col gap-3">
                  {substitutions.fields.map((row, index) => (
                    <div
                      key={row.id}
                      className="flex flex-col gap-3 rounded-md border border-border bg-container/50 p-4"
                    >
                      <div className="flex items-start gap-2">
                        <Controller
                          control={control}
                          name={`substitutions.${index}.placeholder`}
                          render={({ field, fieldState }) => (
                            <Field className="flex-1">
                              <FieldContent>
                                <FieldLabel className="text-xs">替换</FieldLabel>
                                <InputGroup>
                                  <InputGroupInput
                                    {...field}
                                    aria-label="占位符"
                                    placeholder="__API_TOKEN__"
                                    isError={Boolean(fieldState.error)}
                                  />
                                  {Boolean(field.value) && (
                                    <InputGroupAddon align="inline-end">
                                      <CopyButton
                                        value={field.value}
                                        ariaLabel="Copy placeholder"
                                        size="xs"
                                      />
                                    </InputGroupAddon>
                                  )}
                                </InputGroup>
                                <FieldError>{fieldState.error?.message}</FieldError>
                              </FieldContent>
                            </Field>
                          )}
                        />
                        <Controller
                          control={control}
                          name={`substitutions.${index}.value`}
                          render={({ field, fieldState }) => (
                            <Field className="flex-1">
                              <FieldContent>
                                <FieldLabel className="text-xs">与</FieldLabel>
                                <SecretInput
                                  field={field}
                                  label="替换值"
                                  ariaLabel="Substitution value"
                                  placeholder="输入真实值"
                                  isError={Boolean(fieldState.error)}
                                  isUntouched={field.value === UNCHANGED_SECRET}
                                  hasStoredSecret={Boolean(getValues(`substitutions.${index}.id`))}
                                  canBeCleared={false}
                                  storedKeys={
                                    storedKeys.substitutions[
                                      getValues(`substitutions.${index}.id`) ?? ""
                                    ]
                                  }
                                />
                                <FieldError>{fieldState.error?.message}</FieldError>
                              </FieldContent>
                            </Field>
                          )}
                        />
                        <RemoveRowButton
                          ariaLabel={`Remove substitution ${index + 1}`}
                          hasLabelRow
                          onClick={() => substitutions.remove(index)}
                        />
                      </div>

                      <Controller
                        control={control}
                        name={`substitutions.${index}.surfaces`}
                        render={({ field, fieldState }) => (
                          <Field>
                            <FieldContent>
                              <FieldLabel className="text-xs">
                                替换位置
                                <HoverCard openDelay={200} closeDelay={150}>
                                  <HoverCardTrigger asChild>
                                    <InfoIcon />
                                  </HoverCardTrigger>
                                  <HoverCardContent className="w-96" side="top" align="start">
                                    <SubstitutionExample />
                                  </HoverCardContent>
                                </HoverCard>
                              </FieldLabel>
                              <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
                                {SURFACES.map((surface) => (
                                  <Field key={surface} orientation="horizontal" className="w-auto">
                                    <Checkbox
                                      id={`surface-${index}-${surface}`}
                                      isChecked={field.value.includes(surface)}
                                      onCheckedChange={(checked) =>
                                        field.onChange(
                                          checked === true
                                            ? [...field.value, surface]
                                            : field.value.filter((value) => value !== surface)
                                        )
                                      }
                                    />
                                    <FieldLabel htmlFor={`surface-${index}-${surface}`}>
                                      {SURFACE_LABELS[surface]}
                                    </FieldLabel>
                                  </Field>
                                ))}
                              </div>
                              <FieldError>{fieldState.error?.message}</FieldError>
                            </FieldContent>
                          </Field>
                        )}
                      />
                    </div>
                  ))}

                  {substitutions.fields.length < MAX_SUBSTITUTIONS && (
                    <Button
                      variant="ghost"
                      size="xs"
                      className="self-start"
                      onClick={() =>
                        substitutions.append({
                          placeholder: "",
                          value: "",
                          surfaces: [AgentVaultSubstitutionSurface.Header]
                        })
                      }
                    >
                      <PlusIcon className="mr-1 size-4" />
                      添加替换项
                    </Button>
                  )}

                  <Controller
                    control={control}
                    name="substitutions"
                    render={({ fieldState }) => (
                      <FieldError>{fieldState.error?.message}</FieldError>
                    )}
                  />
                </div>
              </div>
            )}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
};
