import { useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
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
import { Inline } from "@infisical/cipher/ui/layout";
import { Spinner } from "@infisical/cipher/ui/spinner";

import { PolicyType } from "@app/hooks/api/policies/enums";
import type { Project } from "@app/hooks/api/projects/types";

import { failed, saved } from "../../../access/toast";
import { useV4Adapter } from "../../../data/adapters";
import type { PolicyRecord } from "./policy-sheet";

import styles from "./policies.module.css";

export const RemovePolicyDialog = ({
  policy,
  project,
  onClose
}: {
  policy?: PolicyRecord;
  project: Project;
  onClose: () => void;
}) => {
  const adapter = useV4Adapter("approvalPolicies");
  const deleteChange = adapter.useDeleteChangePolicy();
  const deleteAccess = adapter.useDeleteAccessPolicy();
  const [pending, setPending] = useState(false);
  const isChange = policy?.policyType === PolicyType.ChangePolicy;
  const changeCount = adapter.useOpenChangeRequestCount({
    projectId: project.id,
    policyId: policy?.id ?? "",
    enabled: Boolean(policy) && isChange
  });
  const accessCount = adapter.useOpenAccessRequestCount({
    projectSlug: project.slug,
    policyId: policy?.id ?? "",
    enabled: Boolean(policy) && !isChange
  });
  const { data: openCount, isPending: checking } = isChange ? changeCount : accessCount;
  const hasOpen = (openCount ?? 0) > 0;

  return (
    <AlertDialog open={Boolean(policy)} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent tone="danger" confirmText="移除" pending={pending}>
        <AlertDialogHeader>
          <AlertDialogTitle>移除 {policy?.name || "此策略"}?</AlertDialogTitle>
          <AlertDialogDescription>此操作无法撤销。</AlertDialogDescription>
        </AlertDialogHeader>
        {checking ? (
          <Inline gap={8}>
            <Spinner />
            <span className={styles.secondary}>正在检查未关闭的请求</span>
          </Inline>
        ) : (
          <Alert
            tone={hasOpen ? "warn" : "ok"}
            title={
              hasOpen
                ? `此策略有 ${openCount} 个待处理请求${(openCount ?? 0) > 1 ? "s" : ""}`
                : "此策略没有待处理的请求"
            }
          >
            {hasOpen ? "移除后将关闭所有待处理请求。" : "可以安全移除。"}
          </Alert>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={checking}
            onClick={async (event) => {
              event.preventDefault();
              if (!policy || checking) return;
              setPending(true);
              try {
                if (isChange)
                  await deleteChange.mutateAsync({ projectId: project.id, id: policy.id });
                else await deleteAccess.mutateAsync({ projectSlug: project.slug, id: policy.id });
                saved("Policy removed");
                onClose();
              } catch (error) {
                failed("Couldn't remove policy", error);
              } finally {
                setPending(false);
              }
            }}
          >
            移除策略
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
