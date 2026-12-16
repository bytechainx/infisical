import { useState } from "react";
import { Button } from "@infisical/cipher/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";

import { failed, toast } from "../../../access/toast";
import { useV4Adapter } from "../../../data/adapters";
import type { ChangeRequest } from "./parts";

const MIN_REASON = 10;

export const MergeButtons = ({
  request,
  projectId,
  closeBlocked,
  mergeBlocked,
  bypass
}: {
  request: ChangeRequest;
  projectId: string;
  closeBlocked?: string;
  mergeBlocked?: string;
  bypass: boolean;
}) => {
  const secrets = useV4Adapter("secrets");
  const merge = secrets.useMergeApprovalRequest();
  const updateStatus = secrets.useUpdateApprovalRequestStatus();
  const [closing, setClosing] = useState(false);
  const [merging, setMerging] = useState(false);
  const [bypassOpen, setBypassOpen] = useState(false);
  const [reason, setReason] = useState("");

  const close = async () => {
    setClosing(true);
    try {
      await updateStatus.mutateAsync({ id: request.id, projectId, status: "close" });
      toast({ tone: "ok", title: "变更请求已关闭" });
    } catch (error) {
      failed("The change request could not be closed", error);
    } finally {
      setClosing(false);
    }
  };

  const run = async (bypassReason?: string) => {
    setMerging(true);
    try {
      await merge.mutateAsync({
        id: request.id,
        projectId,
        environment: request.environment,
        secretPath: request.secretPath,
        bypassReason
      });
      setBypassOpen(false);
      setReason("");
      toast({ tone: "ok", title: "变更请求已合并" });
    } catch (error) {
      failed("The change request could not be merged", error);
    } finally {
      setMerging(false);
    }
  };

  return (
    <>
      <Button variant="outline" loading={closing} disabledReason={closeBlocked} onClick={close}>
        关闭请求
      </Button>
      <Button
        variant="success"
        loading={merging && !bypassOpen}
        disabledReason={mergeBlocked}
        onClick={() => (bypass ? setBypassOpen(true) : run())}
      >
        {bypass ? "无需审批直接合并" : "合并"}
      </Button>
      <Dialog
        open={bypassOpen}
        onOpenChange={(next) => {
          setBypassOpen(next);
          if (!next) setReason("");
        }}
      >
        <DialogContent pending={merging}>
          <DialogHeader>
            <DialogTitle>无需审批直接合并</DialogTitle>
            <DialogDescription>
              此操作将绕过密钥变更策略。原因将记录在该请求中。
            </DialogDescription>
          </DialogHeader>
          <Field label="绕过原因" description={`至少 ${MIN_REASON} 个字符。`}>
            <Input value={reason} onChange={(event) => setReason(event.target.value)} />
          </Field>
          <DialogFooter>
            <Button
              variant="outline"
              disabledReason={merging ? "Wait for the merge to finish" : undefined}
              onClick={() => setBypassOpen(false)}
            >
              取消
            </Button>
            <Button
              variant="accent"
              loading={merging}
              disabledReason={
                reason.trim().length < MIN_REASON
                  ? `Enter a reason of at least ${MIN_REASON} characters`
                  : undefined
              }
              onClick={() => run(reason)}
            >
              合并
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export const ReopenButton = ({
  request,
  projectId
}: {
  request: ChangeRequest;
  projectId: string;
}) => {
  const updateStatus = useV4Adapter("secrets").useUpdateApprovalRequestStatus();
  const [reopening, setReopening] = useState(false);
  return (
    <Button
      variant="outline"
      loading={reopening}
      onClick={async () => {
        setReopening(true);
        try {
          await updateStatus.mutateAsync({ id: request.id, projectId, status: "open" });
          toast({ tone: "ok", title: "变更请求已重新打开" });
        } catch (error) {
          failed("The change request could not be reopened", error);
        } finally {
          setReopening(false);
        }
      }}
    >
      重新打开请求
    </Button>
  );
};
