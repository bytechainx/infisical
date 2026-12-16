import type { ReactElement } from "react";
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
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  ConfirmationAlertDialog,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  PageHeader
} from "@app/components/v3";
import { useOrganization } from "@app/context";
import {
  OrgKmipServerPermissionActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import { usePopUp } from "@app/hooks";
import { useDeleteKmipServerById, useRevokeKmipServerAccess } from "@app/hooks/api/kmipServers";
import { TKmipServerWithAuthMethod } from "@app/hooks/api/kmipServers/types";

export const KmipServerPageHeader = ({ kmipServer, orgId, backLink }: Props) => {
  const navigate = useNavigate();
  const { isSubOrganization } = useOrganization();
  const { mutateAsync: deleteKmipServer, isPending: isDeleting } = useDeleteKmipServerById();
  const { mutateAsync: revokeKmipServer, isPending: isRevoking } = useRevokeKmipServerAccess();
  const { popUp, handlePopUpOpen, handlePopUpToggle } = usePopUp([
    "deleteKmipServer",
    "revokeKmipServer"
  ] as const);

  const onDelete = async () => {
    await deleteKmipServer(kmipServer.id);
    createNotification({ type: "success", text: "成功删除 KMIP 服务器" });
    navigate({
      to: "/organizations/$orgId/projects/kms/kmip-servers",
      params: { orgId }
    });
  };

  const onRevoke = async () => {
    try {
      await revokeKmipServer({ kmipServerId: kmipServer.id });
      createNotification({ type: "success", text: "已吊销 KMIP 服务器访问权限" });
      handlePopUpToggle("revokeKmipServer", false);
    } catch {
      // MutationCache.onError already surfaces the API error.
    }
  };

  const { canRevoke } = kmipServer;

  return (
    <>
      <PageHeader
        scope={isSubOrganization ? "namespace" : "org"}
        title={kmipServer.name}
        description="KMIP 服务器配置与身份验证"
        backLink={backLink}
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
                if (!(await copyToClipboardOrNotify(kmipServer.id))) return;
                createNotification({ type: "info", text: "KMIP 服务器 ID 已复制到剪贴板" });
              }}
            >
              <CopyIcon />
              复制 KMIP 服务器 ID
            </DropdownMenuItem>
            {canRevoke && (
              <OrgPermissionCan
                I={OrgKmipServerPermissionActions.RevokeKmipServerAccess}
                a={OrgPermissionSubjects.KmipServer}
              >
                {(isAllowed) => (
                  <DropdownMenuItem
                    variant="danger"
                    isDisabled={!isAllowed}
                    onClick={() => handlePopUpOpen("revokeKmipServer")}
                  >
                    <BanIcon />
                    撤销访问
                  </DropdownMenuItem>
                )}
              </OrgPermissionCan>
            )}
            <OrgPermissionCan
              I={OrgKmipServerPermissionActions.DeleteKmipServers}
              a={OrgPermissionSubjects.KmipServer}
            >
              {(isAllowed) => (
                <DropdownMenuItem
                  variant="danger"
                  isDisabled={!isAllowed}
                  onClick={() => handlePopUpOpen("deleteKmipServer")}
                >
                  <TrashIcon />
                  删除 KMIP 服务器
                </DropdownMenuItem>
              )}
            </OrgPermissionCan>
          </DropdownMenuContent>
        </DropdownMenu>
      </PageHeader>

      <ConfirmationAlertDialog
        isOpen={popUp.deleteKmipServer.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("deleteKmipServer", isOpen)}
        title={`删除 KMIP 服务器 ${kmipServer.name}？`}
        description={
          <Alert variant="danger" appearance="borderless">
            <AlertDescription>
              这将永久移除该 KMIP 服务器 {kmipServer.name} 从您的组织中移除。已部署的实例将失去访问权限，且 KMIP 客户端将无法再连接到它。此操作无法撤销。
            </AlertDescription>
          </Alert>
        }
        confirmKey={kmipServer.name}
        confirmLabel="Delete KMIP Server"
        isPending={isDeleting}
        onConfirm={onDelete}
      />
      <AlertDialog
        open={popUp.revokeKmipServer.isOpen}
        onOpenChange={(open) => handlePopUpToggle("revokeKmipServer", open)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>吊销 KMIP 服务器的访问权限 {kmipServer.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              KMIP 服务器已断开连接，其有效令牌均已失效。必须重新进行身份验证才能重新连接。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel isDisabled={isRevoking}>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              isPending={isRevoking}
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

type Props = {
  kmipServer: TKmipServerWithAuthMethod;
  orgId: string;
  backLink: ReactElement;
};
