import { useNavigate } from "@tanstack/react-router";
import { BanIcon, CopyIcon, EllipsisIcon, TrashIcon } from "lucide-react";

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
  OrgPermissionSubjects,
  OrgRelayPermissionActions
} from "@app/context/OrgPermissionContext/types";
import { usePopUp } from "@app/hooks";
import { useDeleteRelayById, useRevokeRelayAccess } from "@app/hooks/api/relays";
import { TRelayWithAuthMethod } from "@app/hooks/api/relays/types";

export const RelayPageHeader = ({
  relay,
  orgId
}: {
  relay: TRelayWithAuthMethod;
  orgId: string;
}) => {
  const navigate = useNavigate();
  const { mutateAsync: deleteRelay, isPending: isDeleting } = useDeleteRelayById();
  const { mutateAsync: revokeRelay, isPending: isRevoking } = useRevokeRelayAccess();
  const { popUp, handlePopUpOpen, handlePopUpToggle } = usePopUp([
    "deleteRelay",
    "revokeRelay"
  ] as const);

  const onDelete = async () => {
    try {
      await deleteRelay(relay.id);
      createNotification({ type: "success", text: "中继删除成功" });
      navigate({
        to: "/organizations/$orgId/networking",
        params: { orgId },
        search: { selectedTab: "relays" }
      });
    } catch {
      createNotification({ type: "error", text: "删除中继失败" });
    }
  };

  const onRevoke = async () => {
    try {
      await revokeRelay({ relayId: relay.id });
      createNotification({ type: "success", text: "中继访问权限已吊销" });
      handlePopUpToggle("revokeRelay", false);
    } catch {
      createNotification({ type: "error", text: "撤销中继访问权限失败" });
    }
  };

  const { canRevoke } = relay;

  return (
    <>
      <PageHeader
        scope="org"
        title={relay.name}
        description="中继配置与身份验证"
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
                if (!(await copyToClipboardOrNotify(relay.id))) return;
                createNotification({ type: "info", text: "中继 ID 已复制到剪贴板" });
              }}
            >
              <CopyIcon />
              复制中继 ID
            </DropdownMenuItem>
            {canRevoke && (
              <OrgPermissionCan
                I={OrgRelayPermissionActions.RevokeRelayAccess}
                a={OrgPermissionSubjects.Relay}
              >
                {(isAllowed) => (
                  <DropdownMenuItem
                    variant="danger"
                    isDisabled={!isAllowed}
                    onClick={() => handlePopUpOpen("revokeRelay")}
                  >
                    <BanIcon />
                    撤销访问
                  </DropdownMenuItem>
                )}
              </OrgPermissionCan>
            )}
            <OrgPermissionCan
              I={OrgRelayPermissionActions.DeleteRelays}
              a={OrgPermissionSubjects.Relay}
            >
              {(isAllowed) => (
                <DropdownMenuItem
                  variant="danger"
                  isDisabled={!isAllowed}
                  onClick={() => handlePopUpOpen("deleteRelay")}
                >
                  <TrashIcon />
                  删除中继
                </DropdownMenuItem>
              )}
            </OrgPermissionCan>
          </DropdownMenuContent>
        </DropdownMenu>
      </PageHeader>

      <AlertDialog
        isPending={isDeleting}
        open={popUp.deleteRelay.isOpen}
        confirmationValue={relay.name}
        onOpenChange={(open) => handlePopUpToggle("deleteRelay", open)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>删除中继？</AlertDialogTitle>
            <AlertDialogDescription>
              这将从您的组织中永久移除该中继。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogConfirmationField inputProps={{ placeholder: relay.name }} />
          <Alert variant="danger" appearance="borderless">
            <AlertDescription>删除此中继后无法撤销。</AlertDescription>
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
              删除中继
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        isPending={isRevoking}
        open={popUp.revokeRelay.isOpen}
        confirmationValue={relay.name}
        onOpenChange={(open) => handlePopUpToggle("revokeRelay", open)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确定要吊销中继访问权限吗？</AlertDialogTitle>
            <AlertDialogDescription>
              中继将断开连接，且活动令牌将失效。它必须重新进行身份验证才能重连。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogConfirmationField inputProps={{ placeholder: relay.name }} />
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
