import { type ComponentProps, useEffect, useState } from "react";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { Switch } from "@infisical/cipher/ui/switch";

import {
  ProjectPermissionSecretRotationActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import { AlertResourceType } from "@app/hooks/api/alerts/types";
import { wasErrorReported } from "@app/hooks/api/reactQuery";
import type { SecretRotation as ApiSecretRotation } from "@app/hooks/api/secretRotationsV2/enums";
import type { TReconcileLocalAccountRotationDTO } from "@app/hooks/api/secretRotationsV2/types";

import { errorMessage } from "../../../../access/toast";
import { useV4Adapter } from "../../../../data/adapters";
import type { Resource } from "../../secrets-model";
import { SecretRotationFlow } from "../flows/secret-rotation-flow";
import { type RotationResource, rotationTypeOf } from "../flows/secret-rotation/model";
import {
  HpIloRotationMethod,
  SecretRotation,
  UnixLinuxLocalAccountRotationMethod,
  WindowsLocalAccountRotationMethod
} from "../flows/secret-rotation/schemas";
import { Gate } from "../flows/shared";
import { ROTATION_FAILURE_ALERT, toSavedFailureAlert } from "../secret-sync/failure-alert";
import { useManagedBlock } from "./permissions";
import { RotationCredentialsDialog } from "./rotation-credentials-dialog";
import type { RowAction, RowActionHostProps } from "./types";

type Action = Extract<RowAction, { kind: "rotation" }>;

function EditRotationFlow(
  props: ComponentProps<typeof SecretRotationFlow> & { rotation: RotationResource }
) {
  const alerts = useV4Adapter("certManagerSettings").useAlerts({
    resourceType: AlertResourceType.SecretRotation,
    resourceId: props.rotation.id,
    projectId: props.project
  });
  if (alerts.isPending) return null;
  return (
    <SecretRotationFlow
      {...props}
      failureAlert={toSavedFailureAlert(alerts.data, ROTATION_FAILURE_ALERT)}
      failureAlertUnavailable={Boolean(alerts.error)}
    />
  );
}

export const canReconcile = (rotation: Extract<Resource, { kind: "rotation" }>) => {
  const type = rotationTypeOf(rotation);
  const method = rotation.parameters?.rotationMethod;
  return (
    (type === SecretRotation.UnixLinuxLocalAccount &&
      method === UnixLinuxLocalAccountRotationMethod.LoginAsTarget) ||
    (type === SecretRotation.WindowsLocalAccount &&
      method === WindowsLocalAccountRotationMethod.LoginAsTarget) ||
    (type === SecretRotation.HpIloLocalAccount && method === HpIloRotationMethod.LoginAsTarget)
  );
};

const reconcileTypeName = (type: SecretRotation) => {
  if (type === SecretRotation.UnixLinuxLocalAccount) return "Unix/Linux Local Account";
  if (type === SecretRotation.WindowsLocalAccount) return "Windows Local Account";
  return "HP iLO Local Account";
};

function RotateDialog({
  open,
  onOpenChange,
  onRotate,
  block
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRotate: () => void;
  block?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>轮换密钥</DialogTitle>
          <DialogDescription>
            生成新凭据并停用当前凭据。
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button disabledReason={block} onClick={onRotate}>
            轮换密钥
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ReconcileDialog({
  open,
  typeName,
  onOpenChange,
  onReconcile,
  block
}: {
  open: boolean;
  typeName: string;
  onOpenChange: (open: boolean) => void;
  onReconcile: () => void;
  block?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>调和 {typeName}</DialogTitle>
          <DialogDescription>
            使 Infisical 中的密码与服务器保持一致。可在轮换失败或在服务器上手动更改密码后使用。
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button disabledReason={block} onClick={onReconcile}>
            调和
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DeleteDialog({
  open,
  name,
  onOpenChange,
  onDelete,
  block
}: {
  open: boolean;
  name: string;
  onOpenChange: (open: boolean) => void;
  onDelete: (options: { revokeGeneratedCredentials: boolean; deleteSecrets: boolean }) => void;
  block?: string;
}) {
  const [revokeGeneratedCredentials, setRevokeGeneratedCredentials] = useState(false);
  const [deleteSecrets, setDeleteSecrets] = useState(false);
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent tone="danger" confirmText="删除">
        <AlertDialogHeader>
          <AlertDialogTitle>确定要删除 {name}?</AlertDialogTitle>
          <AlertDialogDescription>此操作不可撤销。</AlertDialogDescription>
        </AlertDialogHeader>
        <Switch
          layout="row"
          label="撤销凭据"
          description={
            revokeGeneratedCredentials
              ? "已生成的凭据已被吊销。"
              : "已生成的凭据保持有效。"
          }
          checked={revokeGeneratedCredentials}
          onCheckedChange={setRevokeGeneratedCredentials}
        />
        <Switch
          layout="row"
          label="删除密钥"
          description={
            deleteSecrets
              ? "轮换密钥将从项目中移除。"
              : "轮换密钥将保留在项目中。"
          }
          checked={deleteSecrets}
          onCheckedChange={setDeleteSecrets}
        />
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <Gate reason={block}>
            <AlertDialogAction
              variant="destructive"
              disabled={Boolean(block)}
              onClick={() => onDelete({ revokeGeneratedCredentials, deleteSecrets })}
            >
              删除
            </AlertDialogAction>
          </Gate>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function RotationActions({
  action,
  onClose,
  scope,
  resources,
  onApply,
  onToast
}: RowActionHostProps<"rotation">) {
  const adapter = useV4Adapter("secrets");
  const rotateRotation = adapter.useRotateSecretRotation();
  const deleteRotation = adapter.useDeleteSecretRotation();
  const reconcileRotation = adapter.useReconcileSecretRotation();
  const checkCredentials = adapter.useCheckSecretRotationCredentials();
  const blockFor = useManagedBlock(scope.project);
  const rotationBlock = (rotation: RotationResource, permissionAction: string, verb: string) =>
    blockFor(
      ProjectPermissionSub.SecretRotation,
      permissionAction,
      {
        environment: rotation.environment,
        secretPath: rotation.path,
        ...(rotation.connectionId ? { connectionId: rotation.connectionId } : {})
      },
      verb
    );
  const [last, setLast] = useState<Action | undefined>(action);
  const [session, setSession] = useState(0);
  if (action && action !== last) {
    setLast(action);
    setSession(session + 1);
  }
  const failed = (title: string) => (error: unknown) =>
    !wasErrorReported(error) &&
    onToast("bad", {
      title,
      description: errorMessage(error)
    });
  const target = (rotation: RotationResource) => ({
    rotationId: rotation.id,
    type: (rotation.type ?? rotationTypeOf(rotation)) as ApiSecretRotation,
    projectId: scope.project,
    secretPath: rotation.path
  });

  const validating = action?.action === "validate" ? action.entry : undefined;
  useEffect(() => {
    if (!validating) return;
    const block = rotationBlock(
      validating,
      ProjectPermissionSecretRotationActions.Read,
      "validate this rotation's credentials"
    );
    if (block) {
      onToast("bad", { title: "凭据检查失败", description: block });
      onClose();
      return;
    }
    checkCredentials
      .mutateAsync(target(validating))
      .then(
        () => onToast("ok", { title: "凭据有效" }),
        failed("Credentials check failed")
      );
    onClose();
  }, [validating]);

  if (!last) return null;
  const rotation =
    resources.find(
      (resource): resource is RotationResource =>
        resource.kind === "rotation" && resource.id === last.entry.id
    ) ?? last.entry;
  const type = rotationTypeOf(rotation);
  const rotationType = rotation.provider;
  const isOpen = (kind: Action["action"]) => action?.action === kind;
  const onOpenChange = (open: boolean) => {
    if (!open) onClose();
  };

  const rotate = () => {
    rotateRotation
      .mutateAsync(target(rotation))
      .then(
        () => onToast("ok", { title: `已成功轮换 ${rotationType} 个密钥` }),
        failed(`Failed to rotate ${rotationType} secrets`)
      );
    onClose();
  };

  const reconcile = () => {
    reconcileRotation.mutateAsync(target(rotation) as TReconcileLocalAccountRotationDTO).then(
      (result) =>
        onToast(result.reconciled ? "ok" : "neutral", {
          title: result.reconciled
            ? `${reconcileTypeName(type)} 轮换已协调`
            : `${reconcileTypeName(type)} 轮换尚未协调`,
          description: result.message
        }),
      failed(`Failed to reconcile ${reconcileTypeName(type)} rotation`)
    );
    onClose();
  };

  const update = (updated: RotationResource) => {
    onApply(
      (current) => current.map((resource) => (resource.id === rotation.id ? updated : resource)),
      {
        title: `已成功更新 ${rotationType} 轮换`
      }
    );
  };

  const remove = ({
    revokeGeneratedCredentials,
    deleteSecrets
  }: {
    revokeGeneratedCredentials: boolean;
    deleteSecrets: boolean;
  }) => {
    deleteRotation
      .mutateAsync({ ...target(rotation), revokeGeneratedCredentials, deleteSecrets })
      .then(
        () => onToast("ok", { title: `已成功删除 ${rotationType} 轮换` }),
        failed(`Failed to delete ${rotationType} rotation`)
      );
    onClose();
  };

  return (
    <>
      {last.action === "credentials" && (
        <RotationCredentialsDialog
          open={isOpen("credentials")}
          rotation={rotation}
          onOpenChange={onOpenChange}
          block={rotationBlock(
            rotation,
            ProjectPermissionSecretRotationActions.ReadGeneratedCredentials,
            "view this rotation's generated credentials"
          )}
        />
      )}
      {last.action === "rotate" && (
        <RotateDialog
          open={isOpen("rotate")}
          onOpenChange={onOpenChange}
          onRotate={rotate}
          block={rotationBlock(
            rotation,
            ProjectPermissionSecretRotationActions.RotateSecrets,
            "rotate this rotation's secrets"
          )}
        />
      )}
      {last.action === "reconcile" && (
        <ReconcileDialog
          open={isOpen("reconcile")}
          typeName={reconcileTypeName(type)}
          onOpenChange={onOpenChange}
          onReconcile={reconcile}
          block={rotationBlock(
            rotation,
            ProjectPermissionSecretRotationActions.Edit,
            "reconcile this rotation"
          )}
        />
      )}
      {last.action === "edit" && (
        <EditRotationFlow
          key={session}
          open={isOpen("edit")}
          onOpenChange={onOpenChange}
          project={scope.project}
          environments={scope.environments}
          environment={rotation.environment}
          secretPath={rotation.path}
          resources={[...resources]}
          rotation={rotation}
          onUpdate={update}
        />
      )}
      {last.action === "delete" && (
        <DeleteDialog
          key={session}
          open={isOpen("delete")}
          name={rotation.name}
          onOpenChange={onOpenChange}
          onDelete={remove}
          block={rotationBlock(
            rotation,
            ProjectPermissionSecretRotationActions.Delete,
            "delete this rotation"
          )}
        />
      )}
    </>
  );
}
