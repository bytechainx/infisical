import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";

import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@app/components/v3";
import { useOrganization, useOrgPermission } from "@app/context";
import {
  OrgPermissionCertManagerActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import { setCertManagerActiveProjectCookie } from "@app/helpers/certManagerActiveProject";
import {
  useCertManagerInstanceState,
  useSetCertManagerActiveProject
} from "@app/hooks/api/certManagerInstance";

type Props = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
};

export const CertManagerNotConfiguredModal = ({ isOpen, onOpenChange }: Props) => {
  const navigate = useNavigate();
  const { currentOrg } = useOrganization();
  const { permission } = useOrgPermission();
  const canManageInstance = permission.can(
    OrgPermissionCertManagerActions.ManageInstance,
    OrgPermissionSubjects.CertManager
  );
  const { data: instanceState } = useCertManagerInstanceState();
  const setActive = useSetCertManagerActiveProject();
  const [selectedId, setSelectedId] = useState<string>("");

  const projects = instanceState?.projects ?? [];
  const canSelect = canManageInstance && projects.length > 0;

  const handleSetActive = async () => {
    if (!selectedId) return;
    try {
      await setActive.mutateAsync(selectedId);
    } catch {
      return;
    }
    setCertManagerActiveProjectCookie(currentOrg.id, selectedId);
    onOpenChange(false);
    navigate({
      to: "/organizations/$orgId/cert-manager/overview",
      params: { orgId: currentOrg.id }
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg" isPending={setActive.isPending}>
        <DialogHeader className="gap-6">
          <DialogTitle>选择一个有效的 Certificate Manager 项目</DialogTitle>
          <DialogDescription>
            {canSelect
              ? "证书管理现已改为每个组织仅支持一个项目。请选择贵组织全体成员将使用的项目。"
              : "证书管理现已改为每个组织仅支持一个项目。需要组织管理员先选择当前启用的项目后才能继续。"}
          </DialogDescription>
        </DialogHeader>
        {canSelect && (
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className="text-sm font-medium text-foreground">证书管理器项目</span>
            <Select value={selectedId || undefined} onValueChange={setSelectedId}>
              <SelectTrigger className="w-full min-w-0">
                <SelectValue placeholder="选择项目" />
              </SelectTrigger>
              <SelectContent
                position="popper"
                className="max-h-72 w-(--radix-select-trigger-width)"
              >
                {projects.map((project) => (
                  <SelectItem key={project.id} value={project.id}>
                    <span className="truncate">{project.name}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">关闭</Button>
          </DialogClose>
          {canSelect && (
            <Button
              variant="project"
              isDisabled={!selectedId}
              isPending={setActive.isPending}
              onClick={handleSetActive}
            >
              设为活动
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
