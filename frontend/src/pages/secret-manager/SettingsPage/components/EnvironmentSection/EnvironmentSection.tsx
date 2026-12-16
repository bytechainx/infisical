import { useState } from "react";
import { addDays, format } from "date-fns";
import { PlusIcon, TriangleAlertIcon } from "lucide-react";

import {
  EnvironmentLimitUpgradeIntent,
  hasEnvironmentCapacity,
  useUpgradeGate
} from "@app/components/license/UpgradeGate";
import { createNotification } from "@app/components/notifications";
import { PermissionDeniedBanner, ProjectPermissionCan } from "@app/components/permissions";
import {
  Alert,
  AlertDescription,
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogConfirmationField,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from "@app/components/v3";
import {
  ProjectPermissionActions,
  ProjectPermissionSub,
  useProject,
  useProjectPermission,
  useSubscription
} from "@app/context";
import { useDeleteWsEnvironment, useRestoreEnvironment } from "@app/hooks/api";
import { usePopUp } from "@app/hooks/usePopUp";

import { AddEnvironmentModal } from "./AddEnvironmentModal";
import { EnvironmentTable } from "./EnvironmentTable";
import { UpdateEnvironmentModal } from "./UpdateEnvironmentModal";

export const EnvironmentSection = () => {
  const { subscription } = useSubscription();
  const { currentProject } = useProject();
  const { permission } = useProjectPermission();
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();

  const deleteWsEnvironment = useDeleteWsEnvironment();
  const restoreEnvironment = useRestoreEnvironment();
  const [isTableMutationPending, setIsTableMutationPending] = useState(false);
  const [isDeleteSubmitting, setIsDeleteSubmitting] = useState(false);
  const [isRestoreSubmitting, setIsRestoreSubmitting] = useState(false);

  const isDeletePending = deleteWsEnvironment.isPending || isDeleteSubmitting;
  const isRestorePending = restoreEnvironment.isPending || isRestoreSubmitting;
  const isExternalMutationPending = isDeletePending || isRestorePending;

  const isMoreEnvironmentsAllowed = hasEnvironmentCapacity(
    subscription?.environmentLimit,
    currentProject?.environments?.length ?? 0
  );

  const { popUp, handlePopUpOpen, handlePopUpClose, handlePopUpToggle } = usePopUp([
    "createEnv",
    "updateEnv",
    "deleteEnv",
    "restoreEnv",
    "hardDeleteEnv"
  ] as const);

  const getEnvironmentUpgradeRequest = () => ({
    intent: EnvironmentLimitUpgradeIntent,
    paywallKey: "secret-manager.environment"
  });

  const deleteEnvData = popUp?.deleteEnv?.data as
    | { name: string; slug: string; id: string }
    | undefined;

  const hardDeleteEnvData = popUp?.hardDeleteEnv?.data as
    | { name: string; slug: string; id: string; deleteAfter?: string }
    | undefined;

  const restoreEnvData = popUp?.restoreEnv?.data as
    | { name: string; slug: string; id: string }
    | undefined;

  const onEnvDeleteSubmit = async () => {
    if (!currentProject?.id || !deleteEnvData?.id || isDeletePending) return;

    setIsDeleteSubmitting(true);

    try {
      await deleteWsEnvironment.mutateAsync({
        projectId: currentProject.id,
        id: deleteEnvData.id
      });

      createNotification({
        text: "环境已计划删除",
        type: "success"
      });

      handlePopUpClose("deleteEnv");
    } finally {
      setIsDeleteSubmitting(false);
    }
  };

  const onSwitchToHardDelete = () => {
    if (!deleteEnvData || isDeletePending) return;
    handlePopUpClose("deleteEnv");
    handlePopUpOpen("hardDeleteEnv", deleteEnvData);
  };

  const onEnvRestoreSubmit = async () => {
    if (!currentProject?.id || !restoreEnvData?.id || isRestorePending) return;

    setIsRestoreSubmitting(true);

    try {
      await restoreEnvironment.mutateAsync({
        projectId: currentProject.id,
        id: restoreEnvData.id
      });

      createNotification({
        text: "环境恢复成功",
        type: "success"
      });

      handlePopUpClose("restoreEnv");
    } finally {
      setIsRestoreSubmitting(false);
    }
  };

  const onEnvHardDeleteSubmit = async () => {
    if (!currentProject?.id || !hardDeleteEnvData?.id || isDeletePending) return;

    setIsDeleteSubmitting(true);

    try {
      await deleteWsEnvironment.mutateAsync({
        projectId: currentProject.id,
        id: hardDeleteEnvData.id,
        hardDelete: true
      });

      createNotification({
        text: "环境删除成功",
        type: "success"
      });

      handlePopUpClose("hardDeleteEnv");
    } finally {
      setIsDeleteSubmitting(false);
    }
  };

  return (
    <Card id="environments" className="mb-6 scroll-m-6">
      <CardHeader>
        <CardTitle>环境</CardTitle>
        <CardDescription>
          选择要在控制台中显示的环境，例如 development、staging、production。
        </CardDescription>
        <CardAction>
          <ProjectPermissionCan
            I={ProjectPermissionActions.Create}
            a={ProjectPermissionSub.Environments}
          >
            {(isAllowed) => (
              <Button
                variant="project"
                size="sm"
                onClick={() => {
                  if (isExternalMutationPending || isTableMutationPending) return;
                  if (isMoreEnvironmentsAllowed) {
                    handlePopUpOpen("createEnv");
                  } else {
                    openUpgradeGate(getEnvironmentUpgradeRequest());
                  }
                }}
                isDisabled={!isAllowed || isExternalMutationPending || isTableMutationPending}
              >
                <PlusIcon className="size-4" />
                创建环境
              </Button>
            )}
          </ProjectPermissionCan>
        </CardAction>
      </CardHeader>
      <CardContent>
        {permission.can(ProjectPermissionActions.Read, ProjectPermissionSub.Environments) ? (
          <EnvironmentTable
            handlePopUpOpen={handlePopUpOpen}
            isExternalMutationPending={isExternalMutationPending}
            onMutationPendingChange={setIsTableMutationPending}
          />
        ) : (
          <PermissionDeniedBanner />
        )}
      </CardContent>
      <AddEnvironmentModal
        isOpen={popUp.createEnv.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("createEnv", isOpen)}
      />
      <UpdateEnvironmentModal
        popUp={popUp}
        handlePopUpClose={handlePopUpClose}
        handlePopUpToggle={handlePopUpToggle}
      />
      <AlertDialog
        open={popUp.deleteEnv.isOpen}
        onOpenChange={(isOpen) => {
          if (!isOpen && isDeletePending) return;
          handlePopUpToggle("deleteEnv", isOpen);
        }}
      >
        <AlertDialogContent className="sm:max-w-xl!">
          <AlertDialogHeader>
            <AlertDialogTitle>
              计划删除 {deleteEnvData?.name ?? "环境"}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              该 {deleteEnvData?.slug ?? ""} 环境将立即无法访问，并将于以下时间被永久删除：{" "}
              <span className="font-medium text-foreground">
                {format(addDays(new Date(), 14), "MMM d, yyyy")}
              </span>
              .
            </AlertDialogDescription>
          </AlertDialogHeader>
          <ul className="list-disc pl-4 text-sm text-label">
            <li>14 天内随时可恢复。密钥、文件夹和历史记录均会保留。</li>
            <li>14 天后，所有密钥数据将被清除且无法恢复。</li>
          </ul>
          <Alert variant="warning">
            <TriangleAlertIcon />
            <AlertDescription>
              服务令牌与集成正引用 {deleteEnvData?.slug ?? ""} 将无法解析。请在宽限期结束前修复或移除它们。
            </AlertDescription>
          </Alert>
          <AlertDialogFooter className="sm:justify-between">
            <Button
              variant="danger"
              size="sm"
              onClick={onSwitchToHardDelete}
              isDisabled={isDeletePending}
            >
              立即删除
            </Button>
            <div className="flex gap-2">
              <AlertDialogCancel isDisabled={isDeletePending}>取消</AlertDialogCancel>
              <AlertDialogAction
                variant="project"
                onClick={(event) => {
                  event.preventDefault();
                  onEnvDeleteSubmit().catch(() => undefined);
                }}
                isPending={isDeletePending}
              >
                确认
              </AlertDialogAction>
            </div>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        open={popUp.restoreEnv.isOpen}
        onOpenChange={(isOpen) => {
          if (!isOpen && isRestorePending) return;
          handlePopUpToggle("restoreEnv", isOpen);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>恢复 {restoreEnvData?.name ?? "环境"}?</AlertDialogTitle>
            <AlertDialogDescription>
              该 {restoreEnvData?.slug ?? ""} 环境将恢复可访问状态，其密钥、文件夹和历史记录均会保留。引用该环境的服务令牌和集成将重新开始解析。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel isDisabled={isRestorePending}>取消</AlertDialogCancel>
            <Button
              variant="project"
              size="sm"
              onClick={() => onEnvRestoreSubmit().catch(() => undefined)}
              isPending={isRestorePending}
            >
              恢复环境
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        isPending={isDeletePending}
        open={popUp.hardDeleteEnv.isOpen}
        confirmationValue={hardDeleteEnvData?.slug}
        onOpenChange={(isOpen) => {
          handlePopUpToggle("hardDeleteEnv", isOpen);
        }}
      >
        <AlertDialogContent className="sm:max-w-xl!">
          <AlertDialogHeader>
            <AlertDialogTitle>
              永久删除 {hardDeleteEnvData?.name ?? "环境"}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              跳过宽限期并直接清除 {hardDeleteEnvData?.slug ?? ""} 立即生效。所有密钥、文件夹和历史记录都将丢失。此操作无法撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Alert variant="danger">
            <TriangleAlertIcon />
            <AlertDescription>
              所有密钥和文件夹都将从存储中清除。任何引用了 {hardDeleteEnvData?.slug ?? ""} 将立即失败，且无法从此界面恢复。
            </AlertDescription>
          </Alert>
          <AlertDialogConfirmationField
            onConfirm={() => onEnvHardDeleteSubmit().catch(() => undefined)}
          />
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              onClick={(event) => {
                event.preventDefault();
                onEnvHardDeleteSubmit().catch(() => undefined);
              }}
            >
              立即删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {upgradeGate}
    </Card>
  );
};
