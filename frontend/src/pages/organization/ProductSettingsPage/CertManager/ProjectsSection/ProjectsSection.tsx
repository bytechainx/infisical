import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  BoxIcon,
  FileBadgeIcon,
  MoreHorizontalIcon,
  StarIcon,
  Trash2Icon,
  TriangleAlertIcon,
  UploadIcon
} from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Empty,
  EmptyHeader,
  EmptyTitle,
  ConfirmationAlertDialog,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  IconButton,
  PageLoader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@app/components/v3";
import { useOrgPermission } from "@app/context";
import {
  OrgPermissionCertManagerActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import {
  certManagerInstanceKeys,
  TCertManagerLegacyInstance,
  useCertManagerInstanceState,
  useCertManagerLegacyInstances,
  useSetCertManagerActiveProject
} from "@app/hooks/api/certManagerInstance";
import { useDeleteWorkspace } from "@app/hooks/api/projects";

import { CertManagerExportProjectModal } from "./CertManagerExportProjectModal";

export const ProjectsSection = () => {
  const queryClient = useQueryClient();
  const { permission } = useOrgPermission();
  const canManage = permission.can(
    OrgPermissionCertManagerActions.ManageInstance,
    OrgPermissionSubjects.CertManager
  );

  const { data: instanceState } = useCertManagerInstanceState();
  const { data: legacyData, isPending } = useCertManagerLegacyInstances();
  const setActive = useSetCertManagerActiveProject();
  const deleteWorkspace = useDeleteWorkspace();

  const instances = legacyData?.instances ?? [];
  const isMultiInstance = Boolean(instanceState?.isMultiInstance);

  const [pendingActive, setPendingActive] = useState<TCertManagerLegacyInstance | null>(null);
  const [pendingDelete, setPendingDelete] = useState<TCertManagerLegacyInstance | null>(null);
  const [pendingExport, setPendingExport] = useState<TCertManagerLegacyInstance | null>(null);

  const activeInstance = instances.find((i) => i.isActive) ?? null;

  useEffect(() => {
    if (pendingDelete && !instances.find((i) => i.id === pendingDelete.id)) {
      setPendingDelete(null);
    }
    if (pendingActive && !instances.find((i) => i.id === pendingActive.id)) {
      setPendingActive(null);
    }
    if (pendingExport && !instances.find((i) => i.id === pendingExport.id)) {
      setPendingExport(null);
    }
  }, [instances, pendingDelete, pendingActive, pendingExport]);

  if (isPending) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>
            <FileBadgeIcon className="size-4 text-accent" />
            项目
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-32">
            <PageLoader lottieClassName="w-16" />
          </div>
        </CardContent>
      </Card>
    );
  }
  const handleConfirmActive = async () => {
    if (!pendingActive) return;
    try {
      await setActive.mutateAsync(pendingActive.id);
      createNotification({
        type: "success",
        text: `${pendingActive.name} 现已成为该组织当前启用的证书管理项目。`
      });
      setPendingActive(null);
    } catch (err) {
      const detail = err instanceof Error ? err.message : "Failed to switch active project.";
      createNotification({ type: "error", text: detail });
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    try {
      await deleteWorkspace.mutateAsync({ projectID: pendingDelete.id });
      createNotification({
        type: "success",
        text: `${pendingDelete.name} 已被删除。`
      });
      await queryClient.invalidateQueries({ queryKey: certManagerInstanceKeys.all });
      setPendingDelete(null);
    } catch (err) {
      const detail = err instanceof Error ? err.message : "Failed to delete project.";
      createNotification({ type: "error", text: detail });
    }
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>
            <FileBadgeIcon className="size-4 text-accent" />
            项目
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isMultiInstance && (
            <Alert variant="warning" className="mb-4">
              <TriangleAlertIcon />
              <AlertDescription>
                <p>
                  您的组织拥有多个证书管理项目。后续每个组织仅支持一个项目。请选择您要使用的活动项目，并在迁移完成后移除其余项目。{" "}
                  <a
                    href="https://infisical.com/docs/documentation/platform/pki/migration"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline hover:text-foreground-secondary"
                  >
                    了解更多 →
                  </a>
                </p>
              </AlertDescription>
            </Alert>
          )}
          {instances.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>暂无证书管理项目</EmptyTitle>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-full">项目</TableHead>
                  <TableHead className="whitespace-nowrap">状态</TableHead>
                  <TableHead className="w-5" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {instances.map((instance) => (
                  <TableRow key={instance.id}>
                    <TableCell className="w-full">
                      <div className="flex items-center gap-x-2">
                        <BoxIcon className="size-4 shrink-0 text-project" />
                        <span className="font-mono">{instance.name}</span>
                        <span className="font-mono text-xs text-accent">{instance.slug}</span>
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {instance.isActive ? <Badge variant="success">启用</Badge> : null}
                    </TableCell>
                    <TableCell>
                      {canManage && !instance.isActive ? (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <IconButton
                              variant="ghost"
                              size="xs"
                              aria-label={`管理 ${instance.name}`}
                            >
                              <MoreHorizontalIcon />
                            </IconButton>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent className="min-w-56" align="end" sideOffset={2}>
                            <DropdownMenuItem onClick={() => setPendingExport(instance)}>
                              <UploadIcon />
                              导出到当前项目
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setPendingActive(instance)}>
                              <StarIcon />
                              设为活动
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              variant="danger"
                              onClick={() => setPendingDelete(instance)}
                            >
                              <Trash2Icon />
                              删除项目
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(pendingActive)}
        onOpenChange={(open) => {
          if (!open) setPendingActive(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>确认更改</DialogTitle>
            <DialogDescription>
              这将更改整个组织的默认证书管理器。
            </DialogDescription>
          </DialogHeader>

          <Alert variant="warning">
            <TriangleAlertIcon />
            <AlertDescription>
              <p>
                <span className="font-semibold">{pendingActive?.name ?? ""}</span> 将成为您组织的默认项目。此后所有成员和集成都将解析到此项目。
              </p>
            </AlertDescription>
          </Alert>

          <DialogFooter>
            <Button variant="ghost" onClick={() => setPendingActive(null)}>
              取消
            </Button>
            <Button variant="project" isPending={setActive.isPending} onClick={handleConfirmActive}>
              确认更改
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmationAlertDialog
        isOpen={Boolean(pendingDelete)}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title={`删除 ${pendingDelete?.name ?? "this project"}？`}
        description="此操作将永久删除该证书管理项目，包括其中的证书、配置文件、应用和审批策略。此操作无法撤销。"
        confirmKey={pendingDelete?.slug ?? "delete"}
        onConfirm={handleConfirmDelete}
        confirmLabel="Delete project"
      />

      <CertManagerExportProjectModal
        isOpen={Boolean(pendingExport)}
        onOpenChange={(open) => {
          if (!open) setPendingExport(null);
        }}
        source={pendingExport}
        activeInstance={activeInstance}
      />
    </>
  );
};
