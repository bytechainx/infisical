import { type ReactNode, useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@infisical/cipher/ui/alert-dialog";
import { Button } from "@infisical/cipher/ui/button";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { SheetBody, SheetFooter } from "@infisical/cipher/ui/sheet";

import { failed, saved } from "../../access/toast";
import {
  type EnrollmentBodyProps,
  type EnrollmentMethod,
  METHOD_LABELS,
  methodTitle
} from "./enrollment-model";

export const EnrollmentBody = ({
  children,
  ...panel
}: EnrollmentBodyProps & { children: ReactNode }) => (
  <SheetBody {...panel}>
    <Stack gap={16}>{children}</Stack>
  </SheetBody>
);

type MethodMutation = {
  mutateAsync: (input: { applicationId: string; profileId: string }) => Promise<unknown>;
};

const DisableMethodButton = ({
  method,
  applicationId,
  profileId,
  clear,
  consequence,
  disabledReason
}: {
  method: EnrollmentMethod;
  applicationId: string;
  profileId: string;
  clear: MethodMutation;
  consequence?: string;
  disabledReason?: string;
}) => {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const label = METHOD_LABELS[method];
  const title = methodTitle(method);
  const confirm = async () => {
    setPending(true);
    try {
      await clear.mutateAsync({ applicationId, profileId });
      saved(`${title} disabled`);
      setOpen(false);
    } catch (error) {
      failed(`Couldn't disable ${title}`, error);
    } finally {
      setPending(false);
    }
  };
  return (
    <>
      <Button variant="danger-ghost" disabledReason={disabledReason} onClick={() => setOpen(true)}>
        禁用 {label}
      </Button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent tone="danger" icon="alert" pending={pending}>
          <AlertDialogHeader>
            <AlertDialogTitle>禁用 {title}?</AlertDialogTitle>
            <AlertDialogDescription>
              使用以下项的客户端 {label} 将无法再通过此应用使用该配置文件申请证书。已签发的证书仍然有效。
              {consequence && ` ${consequence}`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction variant="destructive" loading={pending} onClick={confirm}>
              禁用
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export const EnrollmentFooter = ({
  method,
  configured,
  formId,
  dirty,
  pending,
  busy,
  onCancel,
  applicationId,
  profileId,
  clear,
  consequence
}: {
  method: EnrollmentMethod;
  configured: boolean;
  formId?: string;
  dirty: boolean;
  pending: boolean;
  busy: boolean;
  onCancel: () => void;
  applicationId: string;
  profileId: string;
  clear: MethodMutation;
  consequence?: string;
}) => (
  <SheetFooter>
    <Inline justify="between">
      <Inline gap={8}>
        {formId && (
          <Button
            variant="accent"
            type="submit"
            form={formId}
            loading={pending}
            disabledReason={configured && !dirty ? "No changes to save" : undefined}
          >
            {configured ? "保存更改" : `启用 ${METHOD_LABELS[method]}`}
          </Button>
        )}
        <Button
          variant="outline"
          disabledReason={busy ? "Wait for the save to finish" : undefined}
          onClick={onCancel}
        >
          {formId ? "取消" : "关闭"}
        </Button>
      </Inline>
      {configured && (
        <DisableMethodButton
          method={method}
          applicationId={applicationId}
          profileId={profileId}
          clear={clear}
          consequence={consequence}
          disabledReason={busy ? "Wait for the save to finish" : undefined}
        />
      )}
    </Inline>
  </SheetFooter>
);
