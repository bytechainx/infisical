import { subject } from "@casl/ability";
import { format, formatDistance } from "date-fns";
import { CircleXIcon, RefreshCwIcon, Trash2Icon, TriangleAlertIcon } from "lucide-react";

import { dynamicSecretProviderRegistry } from "@app/components/dynamic-secrets";
import { createNotification } from "@app/components/notifications";
import { ProjectPermissionCan } from "@app/components/permissions";
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogConfirmationField,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertTitle,
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  IconButton,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { ProjectPermissionDynamicSecretActions, ProjectPermissionSub } from "@app/context";
import { usePopUp } from "@app/hooks";
import { useGetDynamicSecretLeases, useRevokeDynamicSecretLease } from "@app/hooks/api";
import { TDynamicSecret } from "@app/hooks/api/dynamicSecret/types";
import { DynamicSecretLeaseStatus } from "@app/hooks/api/dynamicSecretLease/types";

import { RenewDynamicSecretLease } from "./RenewDynamicSecretLease";

type Props = {
  dynamicSecret: TDynamicSecret;
  dynamicSecretName: string;
  projectSlug: string;
  environment: string;
  secretPath: string;
  onClickNewLease: () => void;
  onClose: () => void;
};

export const DynamicSecretLease = ({
  projectSlug,
  dynamicSecretName,
  environment,
  secretPath,
  onClickNewLease,
  onClose,
  dynamicSecret
}: Props) => {
  const { handlePopUpOpen, popUp, handlePopUpClose, handlePopUpToggle } = usePopUp([
    "deleteSecret",
    "renewSecret"
  ] as const);
  const {
    data: leases,
    isPending: isLeaseLoading,
    isError: isLeaseError,
    refetch: refetchLeases
  } = useGetDynamicSecretLeases({
    projectSlug,
    environmentSlug: environment,
    path: secretPath,
    dynamicSecretName
  });

  const deleteDynamicSecretLease = useRevokeDynamicSecretLease();

  const handleDynamicSecretDeleteLease = async () => {
    const { leaseId, isForced } = popUp.deleteSecret.data as {
      leaseId: string;
      isForced?: boolean;
    };
    await deleteDynamicSecretLease.mutateAsync({
      environmentSlug: environment,
      projectSlug,
      path: secretPath,
      dynamicSecretName,
      leaseId,
      isForced
    });
    handlePopUpClose("deleteSecret");
    createNotification({
      type: "success",
      text: isForced ? "租约已删除" : "租约已吊销"
    });
  };

  const canRenew = dynamicSecretProviderRegistry.requireLeaseCapabilities(
    dynamicSecret.type
  ).supportsRenewal;
  const selectedLease = popUp.deleteSecret.data as
    | { leaseId: string; isForced?: boolean }
    | undefined;

  const handleDeleteConfirmation = () => {
    if (deleteDynamicSecretLease.isPending) return;
    handleDynamicSecretDeleteLease().catch(() => undefined);
  };

  const permissionSubject = subject(ProjectPermissionSub.DynamicSecrets, {
    environment,
    secretPath,
    metadata: dynamicSecret.metadata
  });

  return (
    <>
      <DialogBody className="flex flex-col gap-4">
        {isLeaseError && (
          <Alert variant="danger">
            <CircleXIcon />
            <AlertTitle>无法加载租约。</AlertTitle>
            <AlertDescription>
              请尝试重新加载动态密钥租约。
              <AlertAction>
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => refetchLeases().catch(() => undefined)}
                >
                  重试
                </Button>
              </AlertAction>
            </AlertDescription>
          </Alert>
        )}

        {!isLeaseError && !isLeaseLoading && leases?.length === 0 && (
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>未找到租约</EmptyTitle>
              <EmptyDescription>
                预配租约以从此动态密钥生成临时凭据。
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <ProjectPermissionCan
                I={ProjectPermissionDynamicSecretActions.Lease}
                a={permissionSubject}
              >
                {(isAllowed) => (
                  <Button
                    variant="project"
                    size="sm"
                    onClick={onClickNewLease}
                    isDisabled={!isAllowed}
                  >
                    新建租约
                  </Button>
                )}
              </ProjectPermissionCan>
            </EmptyContent>
          </Empty>
        )}

        {!isLeaseError && (isLeaseLoading || Boolean(leases?.length)) && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>租约 ID</TableHead>
                <TableHead>到期时间</TableHead>
                <TableHead variant="action" aria-label="操作" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLeaseLoading &&
                Array.from({ length: 3 }).map((_, index) => (
                  <TableRow key={`lease-loading-${index + 1}`}>
                    <TableCell>
                      <Skeleton className="h-4 w-48" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-24" />
                    </TableCell>
                    <TableCell variant="action">
                      <Skeleton className="ml-auto size-7" />
                    </TableCell>
                  </TableRow>
                ))}
              {(leases || []).map(({ id, expireAt, status, statusDetails }) => (
                <TableRow key={id}>
                  <TableCell className="max-w-80 font-mono">
                    <div className="flex min-w-0 items-center">
                      <span className="truncate">{id}</span>
                      {Boolean(status) && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <button
                              type="button"
                              className="ml-2 inline-flex shrink-0 rounded-xs text-warning outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              aria-label="租约警告"
                            >
                              <TriangleAlertIcon className="size-4" />
                            </button>
                          </TooltipTrigger>
                          <TooltipContent>
                            {statusDetails || status || "租约警告"}
                          </TooltipContent>
                        </Tooltip>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="capitalize">
                          {formatDistance(new Date(expireAt), new Date())}
                        </span>
                      </TooltipTrigger>
                      <TooltipContent>
                        {format(new Date(expireAt), "yyyy-MM-dd, hh:mm aaa")}
                      </TooltipContent>
                    </Tooltip>
                  </TableCell>
                  <TableCell variant="action">
                    <div className="flex items-center justify-end gap-1">
                      {canRenew && (
                        <ProjectPermissionCan
                          I={ProjectPermissionDynamicSecretActions.Lease}
                          a={permissionSubject}
                          renderTooltip
                          allowedLabel="Renew lease"
                        >
                          {(isAllowed) => (
                            <IconButton
                              aria-label="续订租约"
                              variant="ghost-muted"
                              size="xs"
                              isDisabled={!isAllowed}
                              onClick={() => handlePopUpOpen("renewSecret", { leaseId: id })}
                            >
                              <RefreshCwIcon />
                            </IconButton>
                          )}
                        </ProjectPermissionCan>
                      )}
                      <ProjectPermissionCan
                        I={ProjectPermissionDynamicSecretActions.Lease}
                        a={permissionSubject}
                        renderTooltip
                        allowedLabel="Revoke lease"
                      >
                        {(isAllowed) => (
                          <IconButton
                            aria-label="撤销租约"
                            variant="ghost-muted"
                            size="xs"
                            isDisabled={!isAllowed}
                            onClick={() => handlePopUpOpen("deleteSecret", { leaseId: id })}
                          >
                            <Trash2Icon />
                          </IconButton>
                        )}
                      </ProjectPermissionCan>
                      {status === DynamicSecretLeaseStatus.FailedDeletion && (
                        <ProjectPermissionCan
                          I={ProjectPermissionDynamicSecretActions.Lease}
                          a={permissionSubject}
                          renderTooltip
                          allowedLabel="Force delete lease. This removes the lease from Infisical without revoking it in the external provider."
                        >
                          {(isAllowed) => (
                            <IconButton
                              aria-label="强制删除租约"
                              variant="danger"
                              size="xs"
                              isDisabled={!isAllowed}
                              onClick={() =>
                                handlePopUpOpen("deleteSecret", { leaseId: id, isForced: true })
                              }
                            >
                              <Trash2Icon />
                            </IconButton>
                          )}
                        </ProjectPermissionCan>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DialogBody>

      {!isLeaseLoading && !isLeaseError && Boolean(leases?.length) && (
        <DialogFooter>
          <Button onClick={onClose} variant="ghost" size="sm">
            关闭
          </Button>
          <ProjectPermissionCan
            I={ProjectPermissionDynamicSecretActions.Lease}
            a={permissionSubject}
          >
            {(isAllowed) => (
              <Button onClick={onClickNewLease} variant="project" size="sm" isDisabled={!isAllowed}>
                新建租约
              </Button>
            )}
          </ProjectPermissionCan>
        </DialogFooter>
      )}

      <Dialog
        open={popUp.renewSecret.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("renewSecret", isOpen)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>续订租约</DialogTitle>
            <DialogDescription>使用新的 TTL 延长此租约。</DialogDescription>
          </DialogHeader>
          <RenewDynamicSecretLease
            onClose={() => handlePopUpClose("renewSecret")}
            projectSlug={projectSlug}
            leaseId={(popUp.renewSecret?.data as { leaseId: string })?.leaseId}
            dynamicSecretName={dynamicSecretName}
            dynamicSecret={dynamicSecret}
            secretPath={secretPath}
            environment={environment}
          />
        </DialogContent>
      </Dialog>

      <AlertDialog
        isPending={deleteDynamicSecretLease.isPending}
        open={popUp.deleteSecret.isOpen}
        confirmationValue="delete"
        onOpenChange={(isOpen) => {
          handlePopUpToggle("deleteSecret", isOpen);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia>
              <Trash2Icon />
            </AlertDialogMedia>
            <AlertDialogTitle>
              {selectedLease?.isForced ? "确定要强制删除租约吗？" : "确定要撤销租约吗？"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {selectedLease?.isForced
                ? "此操作将从 Infisical 中移除该租约，而不会在外部提供商中吊销它。此操作无法撤销。"
                : "此操作将吊销临时凭据并删除该租约。此操作无法撤销。"}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogConfirmationField
            inputProps={{
              placeholder: "在此输入 delete"
            }}
            onConfirm={handleDeleteConfirmation}
          />
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              onClick={(event) => {
                event.preventDefault();
                handleDeleteConfirmation();
              }}
            >
              {selectedLease?.isForced ? "强制删除" : "撤销"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
