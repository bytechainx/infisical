import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@app/components/v3";
import { useScopeVariant } from "@app/hooks";
import { useUpdateKmipServer } from "@app/hooks/api/kmipServers";
import { TKmipServerAuthMethodView } from "@app/hooks/api/kmipServers/types";

const METHOD_OPTIONS: { value: SettableMethod; label: string }[] = [
  { value: "token", label: "令牌认证" },
  { value: "aws", label: "AWS 认证" }
];

const schema = z
  .object({
    method: z.enum(["aws", "token"]),
    allowedPrincipalArns: z
      .string()
      .max(4096, "允许的主体 ARN 最多只能包含 4096 个字符"),
    allowedAccountIds: z.string().max(2048, "允许的账户 ID 最多只能包含 2048 个字符")
  })
  .superRefine((data, ctx) => {
    if (data.method === "aws") {
      const hasArns = data.allowedPrincipalArns.trim().length > 0;
      const hasAccountIds = data.allowedAccountIds.trim().length > 0;
      if (!hasArns && !hasAccountIds) {
        const message = "At least one of allowed principal ARNs or allowed account IDs must be set";
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["allowedPrincipalArns"],
          message
        });
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["allowedAccountIds"],
          message
        });
      }
    }
  });

const toFormDefaults = (currentMethod: TKmipServerAuthMethodView): FormData => {
  const aws = currentMethod.method === "aws" ? currentMethod.config : null;
  return {
    method: currentMethod.method === "aws" ? "aws" : "token",
    allowedPrincipalArns: aws?.allowedPrincipalArns ?? "",
    allowedAccountIds: aws?.allowedAccountIds ?? ""
  };
};

export const KmipServerAuthMethodModal = ({
  isOpen,
  onOpenChange,
  kmipServerId,
  currentMethod
}: Props) => {
  const { mutateAsync: updateKmipServer, isPending } = useUpdateKmipServer();
  const scopeVariant = useScopeVariant();

  const {
    control,
    handleSubmit,
    watch,
    reset,
    formState: { isSubmitting, isDirty }
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: toFormDefaults(currentMethod)
  });

  useEffect(() => {
    if (isOpen) reset(toFormDefaults(currentMethod));
  }, [isOpen]);

  const method = watch("method");

  const onSubmit = async (form: FormData) => {
    try {
      if (form.method === "aws") {
        await updateKmipServer({
          kmipServerId,
          authMethod: {
            method: "aws",
            allowedPrincipalArns: form.allowedPrincipalArns,
            allowedAccountIds: form.allowedAccountIds
          }
        });
      } else {
        await updateKmipServer({ kmipServerId, authMethod: { method: "token" } });
      }
      createNotification({ type: "success", text: "身份验证方式已更新" });
      onOpenChange(false);
    } catch {
      // MutationCache.onError already surfaces the API error.
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>编辑身份验证方式</DialogTitle>
          <DialogDescription>
            切换 KMIP 服务器的认证方式或更新当前方式的配置。
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <Controller
            control={control}
            name="method"
            render={({ field: { onChange, value }, fieldState: { error } }) => (
              <Field data-invalid={Boolean(error)}>
                <FieldLabel htmlFor="kmip-server-auth-method">方式</FieldLabel>
                <Select value={value} onValueChange={onChange}>
                  <SelectTrigger
                    id="kmip-server-auth-method"
                    isError={Boolean(error)}
                    className="w-full"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {METHOD_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldError>{error?.message}</FieldError>
              </Field>
            )}
          />

          {method === "aws" && (
            <>
              <Controller
                control={control}
                name="allowedPrincipalArns"
                render={({ field, fieldState: { error } }) => (
                  <Field data-invalid={Boolean(error)}>
                    <FieldLabel htmlFor="kmip-server-allowed-principal-arns">
                      允许的主体 ARN
                    </FieldLabel>
                    <Input
                      {...field}
                      id="kmip-server-allowed-principal-arns"
                      isError={Boolean(error)}
                      placeholder="arn:aws:iam::123456789012:role/MyRoleName, arn:aws:iam::123456789012:user/MyUserName"
                    />
                    <FieldDescription>
                      以英文逗号分隔。请至少设置允许的主体 ARN 或允许的账户 ID 之一。
                    </FieldDescription>
                    <FieldError>{error?.message}</FieldError>
                  </Field>
                )}
              />
              <Controller
                control={control}
                name="allowedAccountIds"
                render={({ field, fieldState: { error } }) => (
                  <Field data-invalid={Boolean(error)}>
                    <FieldLabel htmlFor="kmip-server-allowed-account-ids">
                      允许的账户 ID
                    </FieldLabel>
                    <Input
                      {...field}
                      id="kmip-server-allowed-account-ids"
                      isError={Boolean(error)}
                      placeholder="123456789012, 210987654321"
                    />
                    <FieldError>{error?.message}</FieldError>
                  </Field>
                )}
              />
            </>
          )}

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                取消
              </Button>
            </DialogClose>
            <Button
              type="submit"
              variant={scopeVariant}
              isPending={isSubmitting || isPending}
              isDisabled={isSubmitting || isPending || !isDirty}
            >
              更新认证方式
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

type SettableMethod = "aws" | "token";

type FormData = z.infer<typeof schema>;

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  kmipServerId: string;
  currentMethod: TKmipServerAuthMethodView;
};
