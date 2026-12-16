import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import z from "zod";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Button,
  Combobox,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  SecretPathInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetClose,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from "@app/components/v3";
import {
  DEFAULT_ENABLED_EVENTS,
  WEBHOOK_EVENT_METADATA,
  WEBHOOK_EVENTS,
  WebhookEvent,
  WebhookType
} from "@app/hooks/api/webhooks/types";

type TWebhookEventOption = {
  value: WebhookEvent;
  label: string;
  description: string;
};

const EVENT_OPTIONS: TWebhookEventOption[] = WEBHOOK_EVENTS.map((event) => ({
  value: event,
  label: WEBHOOK_EVENT_METADATA[event].label,
  description: WEBHOOK_EVENT_METADATA[event].description
}));

const renderEventOption = (option: TWebhookEventOption) => (
  <div className="min-w-0">
    <p className="truncate font-medium">{option.label}</p>
    <p className="truncate text-xs leading-4 text-muted">{option.description}</p>
  </div>
);

const formSchema = z
  .object({
    environment: z.string().trim().describe("Environment"),
    webhookUrl: z.string().url().trim().describe("Webhook URL"),
    webhookSecretKey: z.string().trim().optional().describe("Secret Key"),
    secretPath: z.string().trim().describe("Secret Path"),
    type: z.nativeEnum(WebhookType).describe("Type").default(WebhookType.GENERAL),
    enabledEvents: z.record(z.nativeEnum(WebhookEvent), z.boolean()).default(DEFAULT_ENABLED_EVENTS)
  })
  .superRefine((data, ctx) => {
    if (data.type === WebhookType.SLACK && !data.webhookUrl.includes("hooks.slack.com")) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Incoming Webhook URL is invalid.",
        path: ["webhookUrl"]
      });
    }
  });

export type TFormSchema = z.infer<typeof formSchema>;

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onCreateWebhook: (data: TFormSchema) => void;
  environments?: Array<{ slug: string; name: string }>;
};

export const AddWebhookForm = ({
  isOpen,
  onOpenChange,
  onCreateWebhook,
  environments = []
}: Props) => {
  const {
    control,
    handleSubmit,
    register,
    reset,
    watch,
    formState: { errors, isSubmitting }
  } = useForm<TFormSchema>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      type: WebhookType.GENERAL,
      enabledEvents: DEFAULT_ENABLED_EVENTS
    }
  });

  const selectedWebhookType = watch("type");
  const selectedEnvironment = watch("environment");

  const generalFormFields = (
    <>
      <Field>
        <FieldLabel htmlFor="webhook-secret-key">密钥</FieldLabel>
        <Input
          id="webhook-secret-key"
          placeholder="在 Webhook 设置期间提供"
          isError={Boolean(errors?.webhookSecretKey)}
          {...register("webhookSecretKey")}
        />
        <FieldError>{errors?.webhookSecretKey?.message}</FieldError>
        <FieldDescription>用于生成 Webhook 签名以进行验证</FieldDescription>
      </Field>
      <Field>
        <FieldLabel htmlFor="webhook-url">Webhook 地址</FieldLabel>
        <Input id="webhook-url" isError={Boolean(errors?.webhookUrl)} {...register("webhookUrl")} />
        <FieldError>{errors?.webhookUrl?.message}</FieldError>
      </Field>
    </>
  );

  const slackFormFields = (
    <Field>
      <FieldLabel htmlFor="webhook-url">传入 Webhook URL</FieldLabel>
      <Input
        id="webhook-url"
        placeholder="https://hooks.slack.com/services/..."
        isError={Boolean(errors?.webhookUrl)}
        {...register("webhookUrl")}
      />
      <FieldError>{errors?.webhookUrl?.message}</FieldError>
    </Field>
  );

  const microsoftTeamsFormFields = (
    <Field>
      <FieldLabel htmlFor="webhook-url">传入 Webhook URL</FieldLabel>
      <Input
        id="webhook-url"
        placeholder="https://<tenant>.webhook.office.com/webhookb2/..."
        isError={Boolean(errors?.webhookUrl)}
        {...register("webhookUrl")}
      />
      <FieldError>{errors?.webhookUrl?.message}</FieldError>
    </Field>
  );

  const renderFormFields = () => {
    switch (selectedWebhookType) {
      case WebhookType.SLACK:
        return slackFormFields;
      case WebhookType.MICROSOFT_TEAMS:
        return microsoftTeamsFormFields;
      default:
        return generalFormFields;
    }
  };

  useEffect(() => {
    if (!isOpen) {
      reset({
        type: WebhookType.GENERAL,
        enabledEvents: DEFAULT_ENABLED_EVENTS,
        environment: environments?.[0]?.slug,
        secretPath: ""
      });
    }
  }, [isOpen]);

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-lg">
        <div className="flex h-full min-h-0 flex-col">
          <form onSubmit={handleSubmit(onCreateWebhook)} className="flex h-full min-h-0 flex-col">
            <SheetHeader>
              <SheetTitle>创建新的 Webhook</SheetTitle>
            </SheetHeader>
            <div className="flex thin-scrollbar flex-1 flex-col gap-4 overflow-y-auto p-4">
              <Controller
                control={control}
                name="type"
                render={({ field: { onChange, value }, fieldState: { error } }) => (
                  <Field>
                    <FieldLabel htmlFor="webhook-type">类型</FieldLabel>
                    <Select value={value} onValueChange={onChange}>
                      <SelectTrigger
                        id="webhook-type"
                        className="w-full"
                        aria-invalid={Boolean(error)}
                      >
                        <SelectValue placeholder="选择类型" />
                      </SelectTrigger>
                      <SelectContent position="popper">
                        <SelectItem value={WebhookType.GENERAL}>常规</SelectItem>
                        <SelectItem value={WebhookType.SLACK}>Slack</SelectItem>
                        <SelectItem value={WebhookType.MICROSOFT_TEAMS}>Microsoft Teams</SelectItem>
                      </SelectContent>
                    </Select>
                    <FieldError>{error?.message}</FieldError>
                  </Field>
                )}
              />
              <Controller
                control={control}
                name="environment"
                defaultValue={environments?.[0]?.slug}
                render={({ field: { onChange, value }, fieldState: { error } }) => (
                  <Field>
                    <FieldLabel htmlFor="webhook-environment">环境</FieldLabel>
                    <Select value={value} onValueChange={onChange}>
                      <SelectTrigger
                        id="webhook-environment"
                        className="w-full"
                        aria-invalid={Boolean(error)}
                      >
                        <SelectValue placeholder="选择环境" />
                      </SelectTrigger>
                      <SelectContent position="popper">
                        {environments.map(({ name, slug }) => (
                          <SelectItem value={slug} key={slug}>
                            {name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FieldError>{error?.message}</FieldError>
                  </Field>
                )}
              />
              <Controller
                control={control}
                defaultValue=""
                name="secretPath"
                render={({ field, fieldState: { error } }) => (
                  <Field>
                    <FieldLabel htmlFor="webhook-secret-path">密钥路径</FieldLabel>
                    <SecretPathInput
                      {...field}
                      id="webhook-secret-path"
                      environment={selectedEnvironment}
                      placeholder="/"
                      isError={Boolean(error)}
                    />
                    <FieldError>{error?.message}</FieldError>
                    <FieldDescription>
                      输入 `/` 以匹配所选环境中的所有密钥路径。
                    </FieldDescription>
                  </Field>
                )}
              />
              {renderFormFields()}
              <Accordion type="single" collapsible variant="ghost" className="w-full">
                <AccordionItem value="advanced-settings">
                  <AccordionTrigger>高级设置</AccordionTrigger>
                  <AccordionContent>
                    <Controller
                      control={control}
                      name="enabledEvents"
                      render={({ field: { value, onChange } }) => {
                        const selectedOptions = EVENT_OPTIONS.filter(
                          (option) => value?.[option.value]
                        );
                        const hasSelection = selectedOptions.length > 0;

                        const handleChange = (selected: readonly TWebhookEventOption[]) => {
                          const next = WEBHOOK_EVENTS.reduce<Record<WebhookEvent, boolean>>(
                            (acc, event) => {
                              acc[event] = false;
                              return acc;
                            },
                            {} as Record<WebhookEvent, boolean>
                          );
                          selected.forEach((option) => {
                            next[option.value] = true;
                          });
                          onChange(next);
                        };

                        return (
                          <Field>
                            <FieldLabel htmlFor="webhook-events">事件</FieldLabel>
                            <Combobox
                              multiple
                              id="webhook-events"
                              options={EVENT_OPTIONS}
                              value={selectedOptions}
                              onValueChange={handleChange}
                              getOptionValue={(option) => option.value}
                              getOptionKeywords={(option) => [option.value]}
                              getOptionLabel={(option) => option.label}
                              placeholder="选择事件..."
                              renderOption={renderEventOption}
                            />
                            <FieldDescription>
                              {!hasSelection
                                ? "未选择事件。Webhook 将在所有事件发生时触发。"
                                : "选择将触发此 Webhook 的事件。"}
                            </FieldDescription>
                          </Field>
                        );
                      }}
                    />
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </div>
            <SheetFooter className="justify-end border-t">
              <SheetClose asChild>
                <Button type="button" variant="ghost">
                  取消
                </Button>
              </SheetClose>
              <Button
                type="submit"
                variant="project"
                isPending={isSubmitting}
                isDisabled={isSubmitting}
              >
                创建 Webhook
              </Button>
            </SheetFooter>
          </form>
        </div>
      </SheetContent>
    </Sheet>
  );
};
