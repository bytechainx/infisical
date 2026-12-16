import { Controller, FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CircleHelp, Info } from "lucide-react";
import { z } from "zod";

import {
  Field,
  FieldError,
  FieldLabel,
  Input,
  SecretInput,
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
import { TCriblProviderLogStream } from "@app/hooks/api/auditLogStreams/types/providers/cribl-provider";

import { AuditLogStreamFormFooter } from "./AuditLogStreamFormFooter";
import { auditLogStreamFiltersSchema, ProductsField } from "./AuditLogStreamProductsField";
import { PamSessionActivityField } from "./PamSessionActivityField";

type Props = {
  auditLogStream?: TCriblProviderLogStream;
  onSubmit: (formData: FormData) => void;
};

const formSchema = z.object({
  provider: z.literal(LogProvider.Cribl),
  credentials: z.object({
    url: z.string().url().trim().min(1).max(255),
    token: z.string().trim().min(21).max(255)
  }),
  streamMode: z.nativeEnum(StreamMode).optional(),
  ...auditLogStreamFiltersSchema.shape
});

type FormData = z.infer<typeof formSchema>;

export const CriblProviderAuditLogStreamForm = ({ auditLogStream, onSubmit }: Props) => {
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
          provider: LogProvider.Cribl
        }
  });

  const { handleSubmit, control } = form;

  return (
    <FormProvider {...form}>
      <form onSubmit={handleSubmit(onSubmit)}>
        <Controller
          name="credentials.url"
          control={control}
          shouldUnregister
          render={({ field, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel htmlFor="cribl-url">
                Cribl Stream URL
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-sm">
                    获取流式传输 URL 的方法：获取您的 Cribl 主机名（例如 cribl.example.com）、Infisical HTTP 数据源端口（例如 20000）以及 HTTP 事件 API 路径（例如 /infisical）。
                    <br />
                    <br />
                    如果您的 Infisical 数据源启用了 TLS，请使用 https 协议。
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Input
                id="cribl-url"
                {...field}
                placeholder="http://default.main.example.cribl.cloud:20000/infisical/_bulk"
                isError={Boolean(error?.message)}
              />
              <FieldError errors={[error]} />
            </Field>
          )}
        />
        <Controller
          name="credentials.token"
          control={control}
          shouldUnregister
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel htmlFor="cribl-token">Cribl Stream 令牌</FieldLabel>
              <SecretInput
                value={value}
                onChange={(e) => onChange(e.target.value)}
                onFocus={() => {
                  // On edit the field is prefilled with the redacted sentinel; clear it on focus
                  // so the user types a fresh value instead of editing the placeholder.
                  if (
                    auditLogStream?.credentials.token === REDACTED_CREDENTIAL_VALUE &&
                    value === REDACTED_CREDENTIAL_VALUE
                  ) {
                    onChange("");
                  }
                }}
                onBlur={() => {
                  // Left untouched: restore the sentinel so submitting keeps the existing secret.
                  if (
                    auditLogStream?.credentials.token === REDACTED_CREDENTIAL_VALUE &&
                    value === ""
                  ) {
                    onChange(REDACTED_CREDENTIAL_VALUE);
                  }
                }}
              />
              <FieldError errors={[error]} />
            </Field>
          )}
        />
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
                          将事件作为换行分隔的 JSON (NDJSON) 批次发送。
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
                        从单条投递切换为批量投递后无法撤销。请确保您的 Cribl 源支持换行分隔的 JSON (NDJSON) 批次。
                      </p>
                    ) : (
                      <p className="mt-2 text-xs text-muted">
                        此数据流使用旧版单事件投递模式（每次请求一个事件）。启用批量投递可将事件作为换行分隔的 JSON（NDJSON）批次发送。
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
