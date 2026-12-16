import { useState } from "react";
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

import { getDynamicSecretProviderRuntimeMetadata } from "@app/components/dynamic-secrets/DynamicSecretProviderForm/runtimeMetadata";
import {
  ProjectPermissionDynamicSecretActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import { DynamicSecretProviders } from "@app/hooks/api/dynamicSecret/types";
import { DynamicSecretLeaseStatus } from "@app/hooks/api/dynamicSecretLease/types";
import { wasErrorReported } from "@app/hooks/api/reactQuery";

import { errorMessage } from "../../../../access/toast";
import { useV4Adapter } from "../../../../data/adapters";
import {
  dynamicSecretDefinitionFor,
  DynamicSecretEditSheet,
  type DynamicSecretResource
} from "../flows/dynamic-secret-flow";
import { environmentLabel, Gate } from "../flows/shared";
import { useLastDefined } from "../use-last-defined";
import type { LeaseRequest } from "./dynamic-secret-lease-provision";
import type { DynamicSecretLease } from "./dynamic-secret-leases";
import { DynamicSecretLeasesSheet } from "./dynamic-secret-leases-sheet";
import { useManagedBlock } from "./permissions";
import type { RowActionHostProps } from "./types";

const providerOf = (entry: DynamicSecretResource) =>
  dynamicSecretDefinitionFor(entry)?.provider ?? DynamicSecretProviders.SqlDatabase;

export function DynamicSecretActions({
  action,
  onClose,
  scope,
  resources,
  onApply,
  onToast
}: RowActionHostProps<"dynamic">) {
  const adapter = useV4Adapter("secrets");
  const [session, setSession] = useState(0);
  const [previousAction, setPreviousAction] = useState(action);
  if (action !== previousAction) {
    setPreviousAction(action);
    if (action) setSession((value) => value + 1);
  }

  const listed =
    action &&
    (resources.find(
      (resource): resource is DynamicSecretResource =>
        resource.kind === "dynamic" && resource.id === action.entry.id
    ) ??
      action.entry);
  const kind = action?.action;
  const projectSlug = adapter.useProject(scope.project).data?.slug ?? scope.project;
  const target = (item?: DynamicSecretResource) => ({
    projectSlug,
    environmentSlug: item?.environment ?? "",
    path: item?.path ?? "",
    name: item?.name ?? ""
  });
  const details = adapter.useDynamicSecretDetails(
    target(kind === "edit" && !listed?.config ? listed : undefined)
  ).data;
  const entry: DynamicSecretResource | undefined =
    listed && kind === "edit" && !listed.config && details
      ? {
          ...listed,
          config: {
            type: details.type,
            inputs: details.inputs,
            usernameTemplate: details.usernameTemplate,
            metadata: details.metadata
          }
        }
      : listed;
  const deleted = useLastDefined(
    entry && (kind === "delete" || kind === "force-delete")
      ? { entry, isForced: kind === "force-delete" }
      : undefined
  );

  const blockFor = useManagedBlock(scope.project);
  const dynamicBlock = (
    item: DynamicSecretResource | undefined,
    permissionAction: string,
    verb: string
  ) =>
    item
      ? blockFor(
          ProjectPermissionSub.DynamicSecrets,
          permissionAction,
          { environment: item.environment, secretPath: item.path },
          verb
        )
      : undefined;
  const leaseBlock = dynamicBlock(
    kind === "leases" ? entry : undefined,
    ProjectPermissionDynamicSecretActions.Lease,
    "lease this dynamic secret"
  );
  const { name: dynamicSecretName, ...leaseScope } = target(entry);
  const leaseQuery = adapter.useDynamicSecretLeases({
    ...leaseScope,
    dynamicSecretName,
    enabled: kind === "leases" && !leaseBlock
  });
  const leases: DynamicSecretLease[] = (leaseQuery.data ?? []).map((lease) => ({
    id: lease.id,
    expireAt: lease.expireAt,
    ...(lease.status === DynamicSecretLeaseStatus.FailedDeletion
      ? { status: "failed-deletion" as const, statusDetails: lease.statusDetails }
      : {})
  }));
  const createLease = adapter.useCreateDynamicSecretLease();
  const renewLease = adapter.useRenewDynamicSecretLease();
  const revokeLease = adapter.useRevokeDynamicSecretLease();
  const deleteDynamicSecret = adapter.useDeleteDynamicSecret();
  const failed = (title: string) => (error: unknown) =>
    !wasErrorReported(error) &&
    onToast("bad", {
      title,
      description: errorMessage(error)
    });

  const leaseTarget = kind === "leases" ? entry : undefined;
  const lastLeaseTarget = useLastDefined(leaseTarget);
  const leaseProvider = lastLeaseTarget
    ? providerOf(lastLeaseTarget)
    : DynamicSecretProviders.SqlDatabase;

  const provision = async (request: LeaseRequest) => {
    const item = lastLeaseTarget;
    if (!item) return undefined;
    const { fixedTtl } = getDynamicSecretProviderRuntimeMetadata(leaseProvider).leaseCapabilities;
    const { name, ...rest } = target(item);
    try {
      const result = await createLease.mutateAsync({
        ...rest,
        dynamicSecretName: name,
        provider: leaseProvider,
        ttl: fixedTtl ?? request.ttl,
        config: request.config
      });
      onToast("ok", { title: "已成功租用动态密钥" });
      return {
        expireAt: result.lease.expireAt,
        data: (result.data ?? {}) as Record<string, unknown>
      };
    } catch (error) {
      failed("Failed to lease dynamic secret")(error);
      return undefined;
    }
  };

  const deleteBlock = dynamicBlock(
    deleted?.entry,
    ProjectPermissionDynamicSecretActions.DeleteRootCredential,
    "delete this dynamic secret"
  );

  return (
    <>
      <DynamicSecretLeasesSheet
        key={session}
        entry={leaseTarget}
        provider={leaseProvider}
        leases={leases}
        loading={leaseQuery.isPending}
        onClose={onClose}
        onProvision={provision}
        onRenew={(leaseId, ttl) => {
          if (!entry) return;
          const { name, ...rest } = target(entry);
          renewLease
            .mutateAsync({ ...rest, dynamicSecretName: name, leaseId, ttl })
            .then(
              () => onToast("ok", { title: "成功续订租约" }),
              failed("Failed to renew lease")
            );
        }}
        leaseBlock={leaseBlock}
        onRevoke={(leaseId, isForced) => {
          if (!entry) return;
          const { name, ...rest } = target(entry);
          revokeLease
            .mutateAsync({ ...rest, dynamicSecretName: name, leaseId, isForced })
            .then(
              () => onToast("ok", { title: isForced ? "租约已删除" : "租约已吊销" }),
              failed(isForced ? "Failed to delete lease" : "Failed to revoke lease")
            );
        }}
      />
      <DynamicSecretEditSheet
        entry={kind === "edit" ? entry : undefined}
        onClose={onClose}
        onSave={(updated, successMessage) => {
          const duplicate = resources.some(
            (resource) =>
              resource.kind === "dynamic" &&
              resource.id !== updated.id &&
              resource.project === updated.project &&
              resource.environment === updated.environment &&
              resource.path === updated.path &&
              resource.name === updated.name
          );
          if (duplicate) {
            onToast("bad", {
              title: "未能更新动态密钥",
              description: `${environmentLabel(updated.environment)} 的 ${updated.path} 中已存在名为 ${updated.name} 的动态密钥。`
            });
            return false;
          }
          onApply(
            (current) =>
              current.map((resource) => (resource.id === updated.id ? updated : resource)),
            { title: successMessage }
          );
          return true;
        }}
      />
      <AlertDialog
        open={kind === "delete" || kind === "force-delete"}
        onOpenChange={(next) => !next && onClose()}
      >
        <AlertDialogContent tone="danger" confirmText={deleted?.isForced ? "确认" : "删除"}>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {deleted?.isForced
                ? `强制删除 ${deleted.entry.name}？`
                : `删除 ${deleted?.entry.name ?? "dynamic secret"}？`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deleted?.isForced
                ? "从 Infisical 中移除该项目及其租约，但不会在提供商处将其吊销。此操作无法撤销。"
                : "将删除该配置并吊销其有效租约。此操作无法撤销。"}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <Gate reason={deleteBlock}>
              <AlertDialogAction
                variant="destructive"
                disabled={Boolean(deleteBlock)}
                onClick={() => {
                  if (!deleted) return;
                  deleteDynamicSecret
                    .mutateAsync({ ...target(deleted.entry), isForced: deleted.isForced })
                    .then(
                      () => onToast("ok", { title: "动态密钥已删除" }),
                      failed("Failed to delete dynamic secret")
                    );
                }}
              >
                {deleted?.isForced ? "强制删除" : "删除"}
              </AlertDialogAction>
            </Gate>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
