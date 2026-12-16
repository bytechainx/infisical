import { useEffect } from "react";
import { Controller, FormProvider, useForm } from "react-hook-form";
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
import { useUpdateAgentVaultSession } from "@app/hooks/api/agentVault";
import { TAgentVaultSession } from "@app/hooks/api/agentVault/types";

import { sessionLabelSchema } from "./sessionLabelSchema";
import { SessionMetadataFields } from "./SessionMetadataFields";
import {
  isSameSessionMetadata,
  metadataRecordToRows,
  metadataRowsToRecord,
  sessionMetadataRowsSchema
} from "./sessionMetadataSchema";

const schema = z.object({ label: sessionLabelSchema, metadata: sessionMetadataRowsSchema });

type FormData = z.infer<typeof schema>;

type Props = {
  session: TAgentVaultSession | null;
  onOpenChange: (isOpen: boolean) => void;
};

export const EditSessionDialog = ({ session, onOpenChange }: Props) => {
  const { projectId } = useProject();
  const updateSession = useUpdateAgentVaultSession(projectId);

  const formMethods = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { label: "", metadata: [] }
  });
  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting }
  } = formMethods;

  useEffect(() => {
    if (session) {
      reset({ label: session.label ?? "", metadata: metadataRecordToRows(session.metadata) });
    }
  }, [session, reset]);

  const onSubmit = async ({ label, metadata }: FormData) => {
    if (!session) return;

    // Only what the user changed is sent, so saving a label doesn't put back metadata a script changed since the
    // dialog opened.
    const nextLabel = label || null;
    const nextMetadata = metadataRowsToRecord(metadata);
    const labelChanged = nextLabel !== (session.label ?? null);
    const metadataChanged = !isSameSessionMetadata(nextMetadata, session.metadata);
    if (!labelChanged && !metadataChanged) {
      onOpenChange(false);
      return;
    }

    try {
      await updateSession.mutateAsync({
        sessionId: session.id,
        label: labelChanged ? nextLabel : undefined,
        metadata: metadataChanged ? nextMetadata : undefined
      });
      createNotification({ text: "会话已更新", type: "success" });
      onOpenChange(false);
    } catch {
      // A failed request returns a 4xx that the global request handler surfaces as a toast
    }
  };

  return (
    <Dialog open={Boolean(session)} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>编辑会话</DialogTitle>
          <DialogDescription>
            用于说明此会话用途的标签和元数据。
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <Controller
            control={control}
            name="label"
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel htmlFor="agent-vault-session-label-edit">标签</FieldLabel>
                <FieldContent>
                  <Input
                    {...field}
                    id="agent-vault-session-label-edit"
                    placeholder="夜间部署"
                    isError={Boolean(fieldState.error)}
                  />
                  <FieldDescription>留空以移除标签。</FieldDescription>
                  <FieldError>{fieldState.error?.message}</FieldError>
                </FieldContent>
              </Field>
            )}
          />

          <FormProvider {...formMethods}>
            <SessionMetadataFields idPrefix="agent-vault-session-edit" />
          </FormProvider>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              取消
            </Button>
            <Button type="submit" variant="av" isPending={isSubmitting}>
              保存
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
