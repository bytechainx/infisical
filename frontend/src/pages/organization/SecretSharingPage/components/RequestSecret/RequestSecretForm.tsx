import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSearch } from "@tanstack/react-router";
import { format } from "date-fns";
import { CheckCircle2, Info, ReplyIcon } from "lucide-react";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Button,
  CopyButton,
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { copyToClipboard } from "@app/helpers/clipboard";
import { SecretSharingAccessType, useCreateSecretRequest } from "@app/hooks/api/secretSharing";
import { ms } from "@app/lib/fn/time";

const schema = z.object({
  name: z.string().optional(),
  accessType: z
    .nativeEnum(SecretSharingAccessType)
    .default(SecretSharingAccessType.Anyone)
    .optional(),
  expiresIn: z.string()
});

const expiresInOptions = [
  { label: "5 分钟", value: "5m" },
  { label: "30 分钟", value: "30m" },
  { label: "1 小时", value: "1h" },
  { label: "1 天", value: "1d" },
  { label: "7 天", value: "7d" },
  { label: "14 天", value: "14d" },
  { label: "30 天", value: "30d" }
];

const formatExpiry = (expiresIn: string) => {
  try {
    return format(new Date(Date.now() + ms(expiresIn)), "MMM d, yyyy 'at' h:mm a");
  } catch {
    return null;
  }
};

export type FormData = z.infer<typeof schema>;

export const RequestSecretForm = () => {
  const [secretLink, setSecretLink] = useState("");
  const [linkExpiresAt, setLinkExpiresAt] = useState<string | null>(null);
  const subOrganization = useSearch({
    strict: false,
    select: (el) => el?.subOrganization
  });

  const { mutateAsync: createSecretRequest } = useCreateSecretRequest();

  const {
    control,
    reset,
    handleSubmit,
    formState: { isSubmitting },
    watch
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      expiresIn: "7d"
    }
  });

  const resolvedExpiry = formatExpiry(watch("expiresIn"));

  const onFormSubmit = async ({ name, accessType, expiresIn }: FormData) => {
    const { id } = await createSecretRequest({
      name,
      accessType,
      expiresIn
    });

    const link = new URL(`${window.location.origin}/secret-request/secret/${id}`);
    if (subOrganization) {
      link.searchParams.set("subOrganization", subOrganization);
    }

    setSecretLink(link.toString());
    setLinkExpiresAt(formatExpiry(expiresIn));
    reset();

    try {
      await copyToClipboard(link.toString());
      createNotification({
        text: "密钥请求链接已复制到剪贴板。",
        type: "success"
      });
    } catch {
      createNotification({
        text: "请求链接已创建。由于浏览器阻止了剪贴板访问，请在下方复制。",
        type: "info"
      });
    }
  };

  if (secretLink) {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex items-start gap-2.5">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
          <div>
            <p className="text-sm font-medium text-foreground">已创建请求链接</p>
            <p className="mt-0.5 text-xs text-accent">
              将此链接发送给持有密钥的人员。其提交的值经过加密，仅对您的组织可见。
            </p>
          </div>
        </div>

        <div className="rounded-md border border-border bg-container">
          <div className="flex items-start justify-between gap-2 p-3">
            <p className="min-w-0 font-mono text-xs break-all text-label">{secretLink}</p>
            <CopyButton value={secretLink} ariaLabel="Copy request link" size="sm" />
          </div>
          {linkExpiresAt && (
            <div className="border-t border-border px-3 py-2 text-2xs text-muted">
              接受密钥截止至 {linkExpiresAt}
            </div>
          )}
        </div>

        <Button
          variant="project"
          size="lg"
          isFullWidth
          onClick={() => {
            setSecretLink("");
            setLinkExpiresAt(null);
          }}
        >
          请求另一个密钥
          <ReplyIcon />
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onFormSubmit)}>
      <FieldGroup>
        <Controller
          control={control}
          name="name"
          render={({ field, fieldState: { error } }) => (
            <Field>
              <FieldLabel htmlFor="request-secret-name">
                名称 <span className="text-xs text-muted italic">- 可选</span>
              </FieldLabel>
              <Input
                {...field}
                id="request-secret-name"
                name="secret-request-name"
                autoComplete="off"
                placeholder="API 密钥"
                type="text"
                isError={Boolean(error)}
              />
              <FieldDescription>
                仅对您的组织可见，对发送方不可见。
              </FieldDescription>
              {error && <FieldError>{error.message}</FieldError>}
            </Field>
          )}
        />

        <Controller
          control={control}
          name="expiresIn"
          render={({ field: { onChange, ...field }, fieldState: { error } }) => (
            <Field>
              <FieldLabel htmlFor="request-secret-expires-in">
                有效期
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info className="size-3 cursor-help text-muted" />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-xs">
                    链接过期后，任何人都无法再通过该链接提交密钥。在此之前提交的密钥仍可供您查看。
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Select value={field.value} onValueChange={(e) => onChange(e)}>
                <SelectTrigger className="w-full" id="request-secret-expires-in">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {expiresInOptions.map(({ label, value: expiresInValue }) => (
                    <SelectItem value={String(expiresInValue || "")} key={label}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {resolvedExpiry && (
                <FieldDescription>
                  此链接将在以下时间停止接收密钥： {resolvedExpiry}.
                </FieldDescription>
              )}
              {error && <FieldError>{error.message}</FieldError>}
            </Field>
          )}
        />

        <Controller
          control={control}
          name="accessType"
          defaultValue={SecretSharingAccessType.Organization}
          render={({ field: { onChange, ...field }, fieldState: { error } }) => (
            <Field>
              <FieldLabel htmlFor="request-secret-access-type">谁可以响应</FieldLabel>
              <Select value={field.value} onValueChange={(e) => onChange(e)}>
                <SelectTrigger className="w-full" id="request-secret-access-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SecretSharingAccessType.Anyone}>任何人</SelectItem>
                  <SelectItem value={SecretSharingAccessType.Organization}>
                    您组织内的人员
                  </SelectItem>
                </SelectContent>
              </Select>
              <FieldDescription>
                限制仅限您的组织访问时，发送者必须登录 Infisical。
              </FieldDescription>
              {error && <FieldError>{error.message}</FieldError>}
            </Field>
          )}
        />

        <div className="flex w-full justify-end">
          <Button
            variant="project"
            type="submit"
            isPending={isSubmitting}
            isDisabled={isSubmitting}
          >
            创建请求链接
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
};
