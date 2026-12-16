import { useState } from "react";
import { useDiscardChangesGuard } from "@infisical/cipher/hooks/use-discard-changes-guard";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  DiscardChangesAlertDialog
} from "@infisical/cipher/ui/alert-dialog";
import { Button } from "@infisical/cipher/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { z } from "zod";

import { agentVaultDescriptionSchema } from "@app/helpers/agentVaultDescription";
import type { TAgentVaultAccessBundle } from "@app/hooks/api/agentVault/types";
import { slugSchema } from "@app/lib/schemas";

import { failed, saved } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";

const nameSchema = slugSchema({ max: 64, field: "Name" });

const issueOf = (schema: z.ZodTypeAny, value: string) => {
  const result = schema.safeParse(value);
  return result.success ? undefined : result.error.issues[0]?.message;
};

type TBundleRef = Pick<TAgentVaultAccessBundle, "id" | "name" | "description">;

export const AccessBundleDialog = ({
  projectId,
  accessBundle,
  onOpenChange,
  onCreated
}: {
  projectId: string;
  accessBundle?: TBundleRef;
  onOpenChange: (open: boolean) => void;
  onCreated?: (accessBundle: TAgentVaultAccessBundle) => void;
}) => {
  const resources = useV4Adapter("agentVaultResources");
  const create = resources.useCreateAccessBundle(projectId);
  const update = resources.useUpdateAccessBundle(projectId);
  const [name, setName] = useState(accessBundle?.name ?? "");
  const [description, setDescription] = useState(accessBundle?.description ?? "");
  const [errors, setErrors] = useState<{ name?: string; description?: string }>({});
  const [pending, setPending] = useState(false);
  const isCreate = !accessBundle;
  const { requestDiscard, discardDialogProps } = useDiscardChangesGuard({
    isDirty:
      name !== (accessBundle?.name ?? "") || description !== (accessBundle?.description ?? ""),
    onDiscard: () => onOpenChange(false)
  });

  return (
    <>
      <Dialog open onOpenChange={(open) => !open && requestDiscard()}>
        <DialogContent pending={pending}>
          <DialogHeader>
            <DialogTitle>{isCreate ? "创建访问包" : "编辑访问包"}</DialogTitle>
          </DialogHeader>
          <form
            id="agent-vault-access-bundle"
            autoComplete="off"
            onSubmit={async (event) => {
              event.preventDefault();
              const next = {
                name: issueOf(nameSchema, name),
                description: issueOf(agentVaultDescriptionSchema, description)
              };
              setErrors(next);
              if (next.name || next.description) return;
              setPending(true);
              try {
                const trimmed = description.trim();
                if (accessBundle) {
                  await update.mutateAsync({
                    accessBundleId: accessBundle.id,
                    name,
                    description: trimmed || null
                  });
                  saved(`Access bundle ${name} updated`);
                  onOpenChange(false);
                } else {
                  const created = await create.mutateAsync({
                    name,
                    description: trimmed || undefined
                  });
                  saved(`Access bundle ${name} created`);
                  onOpenChange(false);
                  onCreated?.(created);
                }
              } catch (error) {
                failed(`Failed to ${isCreate ? "create" : "update"} access bundle`, error);
              } finally {
                setPending(false);
              }
            }}
          >
            <Stack gap={16}>
              <Field
                label="名称"
                error={errors.name}
                description="请使用小写字母、数字和连字符。"
              >
                <Input
                  placeholder="on-call-infrastructure"
                  value={name}
                  maxLength={64}
                  invalid={Boolean(errors.name)}
                  onChange={(event) => setName(event.target.value)}
                />
              </Field>
              <Field label="描述" optional error={errors.description}>
                <Input
                  placeholder="告警传呼、指标监控、问题追踪"
                  value={description}
                  maxLength={256}
                  invalid={Boolean(errors.description)}
                  onChange={(event) => setDescription(event.target.value)}
                />
              </Field>
            </Stack>
          </form>
          <DialogFooter>
            <Button
              variant="ghost"
              disabledReason={pending ? "Wait for the save to finish" : undefined}
              onClick={requestDiscard}
            >
              取消
            </Button>
            <Button
              variant="accent"
              type="submit"
              form="agent-vault-access-bundle"
              loading={pending}
            >
              {isCreate ? "创建" : "保存"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <DiscardChangesAlertDialog {...discardDialogProps} />
    </>
  );
};

export const DeleteAccessBundleDialog = ({
  projectId,
  accessBundle,
  onOpenChange,
  onDeleted
}: {
  projectId: string;
  accessBundle?: Pick<TAgentVaultAccessBundle, "id" | "name">;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}) => {
  const remove = useV4Adapter("agentVaultResources").useDeleteAccessBundle(projectId);
  return (
    <AlertDialog open={Boolean(accessBundle)} onOpenChange={onOpenChange}>
      <AlertDialogContent tone="danger" confirmText="删除">
        <AlertDialogHeader>
          <AlertDialogTitle>{`删除 ${accessBundle?.name ?? ""}？`}</AlertDialogTitle>
          <AlertDialogDescription>
            其访问授权将随之一同删除，其服务仍保留在项目中。使用此包的任何活动会话将在下次代理轮询时失去访问权限。此操作无法撤销。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={async () => {
              if (!accessBundle) return;
              try {
                await remove.mutateAsync(accessBundle.id);
                saved(`Access bundle ${accessBundle.name} deleted`);
                onOpenChange(false);
                onDeleted?.();
              } catch (error) {
                failed("Failed to delete access bundle", error);
              }
            }}
          >
            删除
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
