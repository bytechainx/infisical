import { useEffect, useState } from "react";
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
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Checkbox } from "@infisical/cipher/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { Stack } from "@infisical/cipher/ui/layout";
import { StatusText } from "@infisical/cipher/ui/text";
import { Tooltip } from "@infisical/cipher/ui/tooltip";

import { NATIVE_INTEGRATION_DEPRECATION_DATE } from "@app/const/nativeIntegrationDeprecation";
import type { TIntegration } from "@app/hooks/api/integrations/types";
import { ProjectType } from "@app/hooks/api/projects/types";
import { analytics, AnalyticsEvent } from "@app/lib/analytics";

import { formatDateTime } from "../../access/roles";
import { failed, saved } from "../../access/toast";
import { useV4Adapter, useV4Mode } from "../../data/adapters";
import { useGo } from "../../links";
import {
  failureMessageOf,
  integrationsHref,
  MIGRATION_DOCS,
  SECRET_SYNCS_TAB,
  SYNC_STATE_LABEL,
  syncStateOf
} from "./native-model";

const STATUS = {
  pending: { tone: "neutral", badgeTone: "outline", icon: "clock" },
  synced: { tone: "ok", badgeTone: "ok", icon: "check-c" },
  failed: { tone: "bad", badgeTone: "bad", icon: "alert" }
} as const;

export const SyncStatus = ({
  integration,
  size
}: {
  integration: TIntegration;
  size?: "md" | "control-sm";
}) => {
  const state = syncStateOf(integration);
  const failure = failureMessageOf(integration);
  const status = size ? (
    <Badge
      tone={STATUS[state].badgeTone}
      icon={STATUS[state].icon}
      size={size}
      collapse={size === "control-sm"}
      tabIndex={0}
    >
      {SYNC_STATE_LABEL[state]}
    </Badge>
  ) : (
    <StatusText tone={STATUS[state].tone} icon={STATUS[state].icon} tabIndex={0}>
      {SYNC_STATE_LABEL[state]}
    </StatusText>
  );
  if (!integration.lastUsed && !failure) return status;
  return (
    <Tooltip
      side="left"
      content={
        <Stack gap={8}>
          {integration.lastUsed && <span>上次同步 {formatDateTime(integration.lastUsed)}</span>}
          {failure && <span style={{ whiteSpace: "pre-wrap" }}>{failure}</span>}
        </Stack>
      }
    >
      {status}
    </Tooltip>
  );
};

export const useSyncNow = (projectId: string, name: (integration: TIntegration) => string) => {
  const sync = useV4Adapter("projectIntegrations").useSyncNativeIntegration();
  return async (integration: TIntegration) => {
    try {
      await sync.mutateAsync({ id: integration.id, projectId });
    } catch (error) {
      failed(`Couldn't start a sync for ${name(integration)}`, error);
      return;
    }
    saved(`Sync started for ${name(integration)}`);
  };
};

export const DeleteNativeIntegrationDialog = ({
  integration,
  name,
  projectId,
  onClose,
  onDeleted
}: {
  integration: TIntegration;
  name: string;
  projectId: string;
  onClose: () => void;
  onDeleted?: () => void;
}) => {
  const remove = useV4Adapter("projectIntegrations").useDeleteNativeIntegration();
  const [deleteSecrets, setDeleteSecrets] = useState(false);
  const [step, setStep] = useState<"integration" | "secrets">("integration");
  const [pending, setPending] = useState(false);
  const target = integration.app || "this project";

  const run = async (shouldDeleteIntegrationSecrets: boolean) => {
    setPending(true);
    try {
      await remove.mutateAsync({ id: integration.id, projectId, shouldDeleteIntegrationSecrets });
    } catch (error) {
      failed(`Couldn't delete the ${name} integration`, error);
      setPending(false);
      return;
    }
    saved(`Deleted the ${name} integration`);
    onClose();
    onDeleted?.();
  };

  if (step === "secrets")
    return (
      <AlertDialog open onOpenChange={(open) => !open && onClose()}>
        <AlertDialogContent tone="danger" confirmText="删除" pending={pending}>
          <AlertDialogHeader>
            <AlertDialogTitle>{`是否同时删除 ${name} 中已同步的密钥？`}</AlertDialogTitle>
            <AlertDialogDescription>
              此集成管理的所有密钥都将从目标位置移除。此操作无法撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              loading={pending}
              onClick={(event) => {
                event.preventDefault();
                run(true);
              }}
            >
              删除集成及密钥
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    );

  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent tone="danger" confirmText="删除" pending={pending}>
        <AlertDialogHeader>
          <AlertDialogTitle>{`删除 ${target} 的 ${name} 集成？`}</AlertDialogTitle>
          <AlertDialogDescription>
            密钥将停止同步到此目标位置。此操作无法撤销。
          </AlertDialogDescription>
        </AlertDialogHeader>
        {integration.integration === "github" && (
          <Checkbox
            label="从目标位置删除先前同步的密钥"
            checked={deleteSecrets}
            onChange={setDeleteSecrets}
          />
        )}
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            loading={pending}
            onClick={(event) => {
              event.preventDefault();
              if (deleteSecrets) {
                setStep("secrets");
                return;
              }
              run(false);
            }}
          >
            删除集成
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export const CreationBlockedDialog = ({
  orgId,
  projectId,
  onClose
}: {
  orgId: string;
  projectId: string;
  onClose: () => void;
}) => {
  const go = useGo();
  const mode = useV4Mode();
  useEffect(() => {
    if (mode !== "live") return;
    analytics.captureForOrganization(
      AnalyticsEvent.NativeIntegrationCreationBlockedModalViewed,
      orgId,
      { projectId, projectType: ProjectType.SecretManager }
    );
  }, []);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle
            badges={
              <DocumentationLink
                href={MIGRATION_DOCS}
                subject="migrating native integrations to secret syncs"
              />
            }
          >
            请改用密钥同步
          </DialogTitle>
          <DialogDescription>
            原生集成将于以下日期停用 {NATIVE_INTEGRATION_DEPRECATION_DATE}，且无法再创建新的集成。您现有的集成在此之前将继续同步。
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            取消
          </Button>
          <Button
            onClick={() => {
              onClose();
              go(integrationsHref(orgId, projectId, SECRET_SYNCS_TAB));
            }}
          >
            前往密钥同步
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
