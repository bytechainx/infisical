import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input
} from "@app/components/v3";
import { useProject } from "@app/context";
import { agentVaultDescriptionSchema } from "@app/helpers/agentVaultDescription";
import {
  useCreateAgentVaultAccessBundle,
  useUpdateAgentVaultAccessBundle
} from "@app/hooks/api/agentVault";
import { TAgentVaultAccessBundle } from "@app/hooks/api/agentVault/types";
import { slugSchema } from "@app/lib/schemas";

const schema = z.object({
  name: slugSchema({ max: 64, field: "Name" }),
  description: agentVaultDescriptionSchema.optional()
});

type FormData = z.infer<typeof schema>;

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  accessBundle?: TAgentVaultAccessBundle;
  onCreated?: (accessBundle: TAgentVaultAccessBundle) => void;
};

export const AccessBundleFormDialog = ({
  isOpen,
  onOpenChange,
  accessBundle,
  onCreated
}: Props) => {
  const { projectId } = useProject();
  const createAccessBundle = useCreateAgentVaultAccessBundle(projectId);
  const updateAccessBundle = useUpdateAgentVaultAccessBundle(projectId);
  const isUpdate = Boolean(accessBundle);

  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting }
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (isOpen) {
      reset({ name: accessBundle?.name ?? "", description: accessBundle?.description ?? "" });
    }
  }, [isOpen, accessBundle, reset]);

  const onSubmit = async ({ name, description }: FormData) => {
    try {
      let createdAccessBundle: TAgentVaultAccessBundle | undefined;
      if (accessBundle) {
        await updateAccessBundle.mutateAsync({
          accessBundleId: accessBundle.id,
          name,
          description: description || null
        });
      } else {
        createdAccessBundle = await createAccessBundle.mutateAsync({
          name,
          description: description || undefined
        });
      }

      createNotification({
        text: `访问包“${name}”${isUpdate ? "updated" : "created"}`,
        type: "success"
      });
      onOpenChange(false);
      if (createdAccessBundle) onCreated?.(createdAccessBundle);
    } catch {
      // A failed request returns a 4xx that the global request handler surfaces as a toast
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isUpdate ? "编辑访问包" : "创建访问包"}</DialogTitle>
          <DialogDescription>
            访问包将智能体在单次会话中可访问的服务归为一组。
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <Controller
            control={control}
            name="name"
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel>名称</FieldLabel>
                <FieldContent>
                  <Input
                    {...field}
                    placeholder="on-call-infrastructure"
                    isError={Boolean(fieldState.error)}
                  />
                  <FieldDescription>请使用小写字母、数字和连字符。</FieldDescription>
                  <FieldError>{fieldState.error?.message}</FieldError>
                </FieldContent>
              </Field>
            )}
          />
          <Controller
            control={control}
            name="description"
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel>描述</FieldLabel>
                <FieldContent>
                  <Input
                    {...field}
                    placeholder="告警传呼、指标监控、问题追踪"
                    isError={Boolean(fieldState.error)}
                  />
                  <FieldError>{fieldState.error?.message}</FieldError>
                </FieldContent>
              </Field>
            )}
          />

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              取消
            </Button>
            <Button type="submit" variant="av" isPending={isSubmitting}>
              {isUpdate ? "保存" : "创建访问包"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
