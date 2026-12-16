import { useNavigate } from "@tanstack/react-router";
import {
  BanIcon,
  CopyIcon,
  EllipsisIcon,
  HeartPulseIcon,
  PencilIcon,
  TrashIcon
} from "lucide-react";

import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@app/components/v3";
import { PageHeader } from "@app/components/v3/platform";
import {
  OrgGatewayPermissionActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import { usePopUp } from "@app/hooks";
import {
  useDeleteGatewayV2ById,
  useRevokeGatewayAccess,
  useTriggerGatewayV2Heartbeat
} from "@app/hooks/api/gateways-v2";
import { TGatewayV2 } from "@app/hooks/api/gateways-v2/types";

import { RenameGatewayModal } from "../../../components/RenameGatewayModal";

export const GatewayPageHeader = ({ gateway, orgId }: { gateway: TGatewayV2; orgId: string }) => {
  const navigate = useNavigate();
  const { mutateAsync: deleteGateway, isPending: isDeleting } = useDeleteGatewayV2ById();
  const { mutateAsync: revokeGateway, isPending: isRevoking } = useRevokeGatewayAccess();
  const { mutateAsync: triggerHeartbeat, isPending: isHeartbeating } =
    useTriggerGatewayV2Heartbeat();
  const { popUp, handlePopUpOpen, handlePopUpToggle } = usePopUp([
    "deleteGateway",
    "revokeGateway",
    "renameGateway"
  ] as const);

  const onDelete = async () => {
    try {
      await deleteGateway(gateway.id);
      createNotification({ type: "success", text: "网关删除成功" });
      navigate({ to: "/organizations/$orgId/networking", params: { orgId } });
    } catch {
      createNotification({ type: "error", text: "删除网关失败" });
    }
  };

  const onRevoke = async () => {
    try {
      await revokeGateway({ gatewayId: gateway.id });
      createNotification({ type: "success", text: "网关访问权限已吊销" });
      handlePopUpToggle("revokeGateway", false);
    } catch {
      createNotification({ type: "error", text: "撤销网关访问权限失败" });
    }
  };

  const onHeartbeat = async () => {
    try {
      await triggerHeartbeat(gateway.id);
      createNotification({ type: "success", text: "健康检查成功——网关状态正常" });
    } catch {
      createNotification({ type: "error", text: "健康检查失败——网关不可达" });
    }
  };

  const isRegistered = Boolean(
    gateway.directAddress || gateway.relayId || gateway.heartbeat || gateway.heartbeatTTL !== null
  );
  const { canRevoke } = gateway;

  return (
    <>
      <PageHeader
        scope="org"
        title={gateway.name}
        description="网关配置与认证"
      >
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline">
              选项
              <EllipsisIcon />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onClick={async () => {
                if (!(await copyToClipboardOrNotify(gateway.id))) return;
                createNotification({ type: "info", text: "网关 ID 已复制到剪贴板" });
              }}
            >
              <CopyIcon />
              复制网关 ID
            </DropdownMenuItem>
            <OrgPermissionCan
              I={OrgGatewayPermissionActions.EditGateways}
              a={OrgPermissionSubjects.Gateway}
            >
              {(isAllowed) => (
                <DropdownMenuItem
                  isDisabled={!isAllowed}
                  onClick={() => handlePopUpOpen("renameGateway")}
                >
                  <PencilIcon />
                  重命名网关
                </DropdownMenuItem>
              )}
            </OrgPermissionCan>
            {isRegistered && (
              <DropdownMenuItem isDisabled={isHeartbeating} onClick={onHeartbeat}>
                <HeartPulseIcon />
                触发健康检查
              </DropdownMenuItem>
            )}
            {canRevoke && (
              <OrgPermissionCan
                I={OrgGatewayPermissionActions.RevokeGatewayAccess}
                a={OrgPermissionSubjects.Gateway}
              >
                {(isAllowed) => (
                  <DropdownMenuItem
                    variant="danger"
                    isDisabled={!isAllowed}
                    onClick={() => handlePopUpOpen("revokeGateway")}
                  >
                    <BanIcon />
                    撤销访问
                  </DropdownMenuItem>
                )}
              </OrgPermissionCan>
            )}
            <OrgPermissionCan
              I={OrgGatewayPermissionActions.DeleteGateways}
              a={OrgPermissionSubjects.Gateway}
            >
              {(isAllowed) => (
                <DropdownMenuItem
                  variant="danger"
                  isDisabled={!isAllowed}
                  onClick={() => handlePopUpOpen("deleteGateway")}
                >
                  <TrashIcon />
                  删除网关
                </DropdownMenuItem>
              )}
            </OrgPermissionCan>
          </DropdownMenuContent>
        </DropdownMenu>
      </PageHeader>

      <RenameGatewayModal
        isOpen={popUp.renameGateway.isOpen}
        onToggle={(isOpen) => handlePopUpToggle("renameGateway", isOpen)}
        gateway={gateway}
      />

      <AlertDialog
        isPending={isDeleting}
        open={popUp.deleteGateway.isOpen}
        confirmationValue={gateway.name}
        onOpenChange={(open) => handlePopUpToggle("deleteGateway", open)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>删除网关？</AlertDialogTitle>
            <AlertDialogDescription>
              这将从您的组织中永久移除该网关。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogConfirmationField inputProps={{ placeholder: gateway.name }} />
          <Alert variant="danger" appearance="borderless">
            <AlertDescription>删除此网关后无法撤销。</AlertDescription>
          </Alert>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              onClick={(event) => {
                event.preventDefault();
                onDelete();
              }}
            >
              删除网关
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        isPending={isRevoking}
        open={popUp.revokeGateway.isOpen}
        confirmationValue={gateway.name}
        onOpenChange={(open) => handlePopUpToggle("revokeGateway", open)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确定要吊销网关访问权限吗？</AlertDialogTitle>
            <AlertDialogDescription>
              网关将断开连接，且当前活跃令牌将失效。必须重新进行身份验证才能重新连接。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogConfirmationField inputProps={{ placeholder: gateway.name }} />
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              onClick={(event) => {
                event.preventDefault();
                onRevoke();
              }}
            >
              撤销访问
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
