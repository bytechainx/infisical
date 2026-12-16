import { useState } from "react";
import { Controller, FormProvider, useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CircleHelp, Plus, Trash2 } from "lucide-react";
import { z } from "zod";

import {
  Button,
  Field,
  FieldError,
  FieldLabel,
  IconButton,
  Input,
  Toggle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useScopeVariant } from "@app/hooks";
import {
  LogProvider,
  REDACTED_CREDENTIAL_VALUE,
  StreamMode
} from "@app/hooks/api/auditLogStreams/enums";
import { TCustomProviderLogStream } from "@app/hooks/api/auditLogStreams/types/providers/custom-provider";

import { AuditLogStreamFormFooter } from "./AuditLogStreamFormFooter";
import { auditLogStreamFiltersSchema, ProductsField } from "./AuditLogStreamProductsField";
import { PamSessionActivityField } from "./PamSessionActivityField";

type Props = {
  auditLogStream?: TCustomProviderLogStream;
  onSubmit: (formData: FormData) => void;
};

const formSchema = z.object({
  provider: z.literal(LogProvider.Custom),
  credentials: z.object({
    url: z.string().url().trim().min(1).max(255),
    headers: z
      .object({
        key: z.string().min(1, "必填"),
        value: z.string().min(1, "必填")
      })
      .array()
  }),
  streamMode: z.nativeEnum(StreamMode).optional(),
  ...auditLogStreamFiltersSchema.shape
});

type FormData = z.infer<typeof formSchema>;

export const CustomProviderAuditLogStreamForm = ({ auditLogStream, onSubmit }: Props) => {
  const [showPassword, setShowPassword] = useState(false);

  const isUpdate = Boolean(auditLogStream);
  // Only streams already on "single" (legacy) can change mode — and only to "batch".
  const isSingleStream = auditLogStream?.streamMode === StreamMode.Single;
  const scopeVariant = useScopeVariant();

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: auditLogStream
      ? {
          ...auditLogStream,
          // Any payload missing streamMode (legacy stream, partial cache) resolves to
          // Batch — the system default — so the switch reflects the true mode rather
          // than rendering unchecked.
          streamMode: auditLogStream.streamMode ?? StreamMode.Batch
        }
      : {
          provider: LogProvider.Custom,
          credentials: { headers: [] }
        }
  });

  const { handleSubmit, control } = form;

  const headerFields = useFieldArray({
    control,
    name: "credentials.headers"
  });

  return (
    <FormProvider {...form}>
      <form onSubmit={handleSubmit(onSubmit)}>
        <Controller
          name="credentials.url"
          control={control}
          shouldUnregister
          render={({ field, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel htmlFor="custom-url">端点 URL</FieldLabel>
              <Input
                id="custom-url"
                {...field}
                placeholder="https://example.com"
                isError={Boolean(error?.message)}
              />
              <FieldError errors={[error]} />
            </Field>
          )}
        />

        <FieldLabel className="mb-2">
          请求头 <span className="text-muted">（可选）</span>
        </FieldLabel>
        {headerFields.fields.map(({ id: headerFieldId }, i) => (
          <div key={headerFieldId} className="flex items-start gap-2">
            <Controller
              control={control}
              name={`credentials.headers.${i}.key`}
              render={({ field, fieldState: { error } }) => (
                <Field className="mb-2 w-1/3">
                  <Input {...field} placeholder="授权" isError={Boolean(error?.message)} />
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
            <Controller
              control={control}
              name={`credentials.headers.${i}.value`}
              render={({ field, fieldState: { error } }) => (
                <Field className="mb-2 grow">
                  <Input
                    {...field}
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Bearer <token>"
                    isError={Boolean(error?.message)}
                    onFocus={() => {
                      if (
                        auditLogStream &&
                        auditLogStream.credentials.headers[i] &&
                        auditLogStream.credentials.headers[i].value === REDACTED_CREDENTIAL_VALUE &&
                        field.value === REDACTED_CREDENTIAL_VALUE
                      ) {
                        field.onChange("");
                      }
                      setShowPassword(true);
                    }}
                    onBlur={() => {
                      if (
                        auditLogStream &&
                        auditLogStream.credentials.headers[i] &&
                        auditLogStream.credentials.headers[i].value === REDACTED_CREDENTIAL_VALUE &&
                        field.value === ""
                      ) {
                        field.onChange(REDACTED_CREDENTIAL_VALUE);
                      }
                      setShowPassword(false);
                    }}
                  />
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
            <Tooltip>
              <TooltipTrigger asChild>
                <IconButton
                  aria-label="删除密钥"
                  variant="outline"
                  className="hover:text-danger"
                  onClick={() => headerFields.remove(i)}
                >
                  <Trash2 />
                </IconButton>
              </TooltipTrigger>
              <TooltipContent>移除请求头</TooltipContent>
            </Tooltip>
          </div>
        ))}
        <Button
          variant="outline"
          size="xs"
          className="mb-4"
          onClick={() => headerFields.append({ value: "", key: "" })}
        >
          <Plus />
          添加密钥
        </Button>
        {isUpdate && (
          <Controller
            control={control}
            name="streamMode"
            render={({ field }) => {
              const isBatch = field.value === StreamMode.Batch;
              return (
                <div className="mb-4">
                  <Field orientation="horizontal">
                    <FieldLabel htmlFor="stream-batch-mode" className="text-sm">
                      批量投递
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <CircleHelp />
                        </TooltipTrigger>
                        <TooltipContent className="max-w-md">
                          将事件作为 JSON 数组发送。
                        </TooltipContent>
                      </Tooltip>
                    </FieldLabel>
                    <Toggle
                      id="stream-batch-mode"
                      variant={scopeVariant}
                      checked={isBatch}
                      disabled={!isSingleStream}
                      onCheckedChange={(checked) =>
                        field.onChange(checked ? StreamMode.Batch : StreamMode.Single)
                      }
                    />
                  </Field>
                  {isSingleStream &&
                    (isBatch ? (
                      <p className="mt-2 text-xs text-warning">
                        从单条投递切换为批量投递后无法撤销。请确保您的端点支持接收事件的 JSON 数组。
                      </p>
                    ) : (
                      <p className="mt-2 text-xs text-muted">
                        此数据流使用旧版单事件投递模式（每次请求一个事件）。启用批量投递可将事件作为 JSON 数组发送。
                      </p>
                    ))}
                </div>
              );
            }}
          />
        )}
        <ProductsField />
        <PamSessionActivityField />
        <AuditLogStreamFormFooter submitLabel={isUpdate ? "Update" : "Create Log Stream"} />
      </form>
    </FormProvider>
  );
};
