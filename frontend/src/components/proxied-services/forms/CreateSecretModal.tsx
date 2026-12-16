import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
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
  FieldError,
  FieldLabel,
  Input,
  SecretInput
} from "@app/components/v3";
import { useCreateSecretV3 } from "@app/hooks/api";
import { invalidateProjectSecrets } from "@app/hooks/api/secrets/queries";
import { SecretType } from "@app/hooks/api/types";

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  projectId: string;
  environment: string;
  secretPath: string;
  onComplete: (secretKey: string) => void;
  suggestedKey?: string;
};

// value is required here, unlike the dashboard: this secret exists to be brokered as a credential,
// so an empty one would only fail later as a 401 from the upstream service
const schema = z.object({
  key: z.string().trim().min(1, { message: "密钥为必填项" }),
  value: z.string().min(1, { message: "密钥值为必填项" })
});

type TFormSchema = z.infer<typeof schema>;

export const CreateSecretModal = ({
  isOpen,
  onOpenChange,
  projectId,
  environment,
  secretPath,
  onComplete,
  suggestedKey
}: Props) => {
  const queryClient = useQueryClient();
  const { mutateAsync, isPending } = useCreateSecretV3();

  const {
    control,
    handleSubmit,
    reset,
    setFocus,
    formState: { isSubmitting }
  } = useForm<TFormSchema>({
    resolver: zodResolver(schema),
    defaultValues: { key: "", value: "" }
  });

  // the modal stays mounted, so seed the key each time it opens rather than once at mount
  useEffect(() => {
    if (isOpen) reset({ key: suggestedKey?.trim() ?? "", value: "" });
  }, [isOpen, suggestedKey, reset]);

  const onFormSubmit = async ({ key, value }: TFormSchema) => {
    const res = await mutateAsync({
      projectId,
      environment,
      secretPath,
      secretKey: key,
      secretValue: value,
      secretComment: "",
      type: SecretType.Shared
    });

    await invalidateProjectSecrets(queryClient, {
      projectId,
      environment,
      secretPath,
      viewSecretValue: true
    });

    // an approval policy on this path turns the create into a change request, so there is nothing
    // to select yet
    if ("approval" in res) {
      createNotification({
        type: "info",
        text: "变更请求已提交审核。审批通过后即可使用此密钥。"
      });
    } else {
      createNotification({ text: "成功创建密钥", type: "success" });
      onComplete(key);
    }

    onOpenChange(false);
    reset();
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        onOpenChange(open);
        if (!open) reset();
      }}
    >
      <DialogContent
        className="sm:max-w-md"
        onOpenAutoFocus={(e) => {
          // land on the field that still needs typing
          e.preventDefault();
          setFocus(suggestedKey?.trim() ? "value" : "key");
        }}
      >
        <DialogHeader>
          <DialogTitle>创建密钥</DialogTitle>
          <DialogDescription>
            密钥将在当前密钥路径下创建。
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onFormSubmit)} className="flex flex-col gap-6">
          <Controller
            control={control}
            name="key"
            render={({ field, fieldState: { error } }) => (
              <Field>
                <FieldLabel htmlFor="key">密钥</FieldLabel>
                <Input
                  id="key"
                  autoComplete="off"
                  placeholder="API_KEY"
                  className="font-mono"
                  isError={Boolean(error)}
                  {...field}
                />
                <FieldError>{error?.message}</FieldError>
              </Field>
            )}
          />
          <Controller
            control={control}
            name="value"
            render={({ field, fieldState: { error } }) => (
              <Field>
                <FieldLabel htmlFor="value">值</FieldLabel>
                <SecretInput id="value" {...field} />
                <FieldError>{error?.message}</FieldError>
              </Field>
            )}
          />
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost" type="button">
                取消
              </Button>
            </DialogClose>
            <Button
              type="submit"
              variant="project"
              isPending={isPending || isSubmitting}
              isDisabled={isPending || isSubmitting}
            >
              创建和使用
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
