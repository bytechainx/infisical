import { useState } from "react";
import { Alert, AlertDescription } from "@infisical/cipher/ui/alert";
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
import { Card } from "@infisical/cipher/ui/card";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { DropdownMenuItem } from "@infisical/cipher/ui/dropdown-menu";
import { Icon } from "@infisical/cipher/ui/icon";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { PageHeader } from "@infisical/cipher/ui/page-header";

import {
  OrgPermissionActions,
  OrgPermissionCertManagerActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import type {
  TCertManagerLegacyInstance,
  TExportCertManagerProjectResult
} from "@app/hooks/api/certManagerInstance";
import { ProjectType } from "@app/hooks/api/projects/types";

import { useOrgId, useOrgPermission } from "../../access/permissions";
import { failed, saved } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";
import { orgHref } from "../../links";
import { SecretScanningLegacyProjects } from "../../secret-scanning/components/legacy-projects";
import { productOf } from "../../shell/navigation";
import { useOrgPageScope } from "../../shell/page-scope";

const TEMPLATE_PRODUCTS = [ProjectType.SecretManager, ProjectType.KMS];

const templatesHref = (orgId: string, type: ProjectType) =>
  type === ProjectType.SecretManager
    ? orgHref(orgId, "/projects/secret-management/product-settings")
    : orgHref(orgId, `/projects/product-settings/${productOf(type).slug}`);

const plural = (count: number, singular: string, pluralForm: string) =>
  `${count} ${count === 1 ? singular : pluralForm}`;

const ExportDialog = ({
  source,
  active,
  onClose
}: {
  source?: TCertManagerLegacyInstance;
  active?: TCertManagerLegacyInstance;
  onClose: () => void;
}) => {
  const exportProject = useV4Adapter("orgSettings").useExportCertManagerProject();
  const [result, setResult] = useState<TExportCertManagerProjectResult>();
  const [pending, setPending] = useState(false);
  const close = () => {
    setResult(undefined);
    onClose();
  };
  const renamed =
    result &&
    result.renamedCertificateAuthorities.length +
      result.renamedCertificatePolicies.length +
      result.renamedCertificateProfiles.length >
      0;
  return (
    <Dialog
      open={Boolean(source)}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent pending={pending}>
        <DialogHeader>
          <DialogTitle>
            {result ? "导出完成" : "导出证书管理项目"}
          </DialogTitle>
          <DialogDescription>
            {result &&
              `已将来自 ${source?.name ?? ""} 的 ${plural(result.exportedCertificateAuthorities, "certificate authority", "certificate authorities")}、${plural(result.exportedCertificatePolicies, "policy", "policies")} 和 ${plural(result.exportedCertificateProfiles, "profile", "profiles")} 导出至 ${active?.name ?? ""}。${renamed ? " Some resources had name conflicts and were renamed automatically." : ""}`}
            {!result &&
              (active
                ? `来自 ${source?.name ?? ""} 的所有证书颁发机构、策略和配置文件都将被复制到 ${active.name}。`
                : "此组织未设置当前使用的证书管理项目。导出前，组织管理员必须先选择一个项目。")}
          </DialogDescription>
        </DialogHeader>
        {!result && (
          <Alert tone="info">
            <AlertDescription>
              外部证书颁发机构及相关配置文件不包含在此导出中，将被跳过。
            </AlertDescription>
          </Alert>
        )}
        <DialogFooter>
          {result ? (
            <Button variant="outline" onClick={close}>
              关闭
            </Button>
          ) : (
            <>
              <Button
                variant="outline"
                disabledReason={pending ? "Wait for the export to finish" : undefined}
                onClick={close}
              >
                取消
              </Button>
              <Button
                loading={pending}
                disabledReason={
                  active && source?.id !== active.id ? undefined : "Set an active project first"
                }
                onClick={async () => {
                  if (!source) return;
                  setPending(true);
                  try {
                    const next = await exportProject.mutateAsync({ sourceProjectId: source.id });
                    setResult(next);
                    saved(
                      `Exported ${next.exportedCertificateAuthorities} CAs, ${next.exportedCertificatePolicies} policies and ${next.exportedCertificateProfiles} profiles`
                    );
                  } catch (error) {
                    failed("Failed to export project", error);
                  } finally {
                    setPending(false);
                  }
                }}
              >
                导出到当前项目
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const CertManagerInstances = () => {
  const orgId = useOrgId();
  const { permission } = useOrgPermission();
  const adapter = useV4Adapter("orgSettings");
  const { data: state } = useV4Adapter("certificates").useInstanceState(orgId);
  const { data } = adapter.useCertManagerLegacyInstances(orgId);
  const setActive = adapter.useSetCertManagerActiveProject();
  const deleteProject = adapter.useDeleteCertManagerProject();
  const [activating, setActivating] = useState<TCertManagerLegacyInstance>();
  const [deleting, setDeleting] = useState<TCertManagerLegacyInstance>();
  const [exporting, setExporting] = useState<TCertManagerLegacyInstance>();
  const [pending, setPending] = useState(false);
  const canManage = permission.can(
    OrgPermissionCertManagerActions.ManageInstance,
    OrgPermissionSubjects.CertManager
  );
  const instances = data?.instances ?? [];
  if (instances.length <= 1) return null;
  const active = instances.find((entry) => entry.isActive);

  const run = async (action: () => Promise<unknown>, success: string, failure: string) => {
    setPending(true);
    try {
      await action();
      saved(success);
      return true;
    } catch (error) {
      failed(failure, error);
      return false;
    } finally {
      setPending(false);
    }
  };

  const columns: DataTableColumn<TCertManagerLegacyInstance>[] = [
    {
      id: "project",
      header: "项目",
      primary: true,
      text: (row) => row.name,
      secondary: (row) => row.slug
    },
    {
      id: "status",
      header: "状态",
      width: 120,
      render: (row) => (row.isActive ? <Badge tone="ok">启用</Badge> : false)
    }
  ];

  return (
    <>
      <Card variant="framed" title="证书管理" flush>
        {state?.isMultiInstance && (
          <Alert band tone="warn">
            <AlertDescription>
              您的组织拥有多个证书管理项目。后续每个组织仅支持一个项目，请选择您要使用的活动项目，并在迁移完成后移除其余项目。{" "}
              <a
                href="https://infisical.com/docs/documentation/platform/pki/migration"
                target="_blank"
                rel="noopener noreferrer"
              >
                阅读迁移指南
              </a>
            </AlertDescription>
          </Alert>
        )}
        <DataTable
          label="证书管理项目"
          headerGround={state?.isMultiInstance ? "paper" : undefined}
          rows={instances}
          columns={columns}
          getRowId={(row) => row.id}
          rowLabel={(row) => row.name}
          rowActions={{
            menuDisabledReason: (row) => {
              if (!canManage) return "Your role doesn't allow this";
              return row.isActive ? "This is the active project" : undefined;
            },
            renderMenu: (row) => (
              <>
                <DropdownMenuItem onSelect={() => setExporting(row)}>
                  <Icon name="upload" />
                  导出到当前项目
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setActivating(row)}>
                  <Icon name="flag" />
                  设为活动
                </DropdownMenuItem>
                <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(row)}>
                  <Icon name="trash" />
                  删除项目
                </DropdownMenuItem>
              </>
            )
          }}
        />
      </Card>
      <Dialog open={Boolean(activating)} onOpenChange={(open) => !open && setActivating(undefined)}>
        <DialogContent pending={pending}>
          <DialogHeader>
            <DialogTitle>设为 {activating?.name} 当前项目吗？</DialogTitle>
            <DialogDescription>
              此后所有成员和集成都将解析至此项目。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              disabledReason={pending ? "Wait for the switch to finish" : undefined}
              onClick={() => setActivating(undefined)}
            >
              取消
            </Button>
            <Button
              loading={pending}
              onClick={async () => {
                if (!activating) return;
                const ok = await run(
                  () => setActive.mutateAsync(activating.id),
                  `${activating.name} is now the active Certificate Management project`,
                  "Failed to switch active project"
                );
                if (ok) setActivating(undefined);
              }}
            >
              确认更改
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(undefined)}
      >
        <AlertDialogContent tone="danger" confirmText={deleting?.slug} pending={pending}>
          <AlertDialogHeader>
            <AlertDialogTitle>删除 {deleting?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              此操作将永久删除该项目，包括其中的证书、配置文件、应用和审批策略。此操作无法撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={async (event) => {
                event.preventDefault();
                if (!deleting) return;
                const ok = await run(
                  () => deleteProject.mutateAsync({ projectId: deleting.id }),
                  `${deleting.name} has been deleted`,
                  "Failed to delete project"
                );
                if (ok) setDeleting(undefined);
              }}
            >
              删除项目
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <ExportDialog source={exporting} active={active} onClose={() => setExporting(undefined)} />
    </>
  );
};

const ProjectTemplates = () => {
  const orgId = useOrgId();
  return (
    <Card
      title="项目模板"
      footer={
        <Inline gap={8}>
          {TEMPLATE_PRODUCTS.map((type) => (
            <Button key={type} variant="outline" asChild>
              <a href={templatesHref(orgId, type)}>{productOf(type).label}</a>
            </Button>
          ))}
        </Inline>
      }
      description="项目模板在各产品的设置中进行管理。"
    />
  );
};

export const ProductSettingsTab = () => {
  const scope = useOrgPageScope();
  const { permission } = useOrgPermission();
  return (
    <Stack gap={24}>
      <PageHeader scope={scope} title="产品" />
      {permission.can(OrgPermissionActions.Read, OrgPermissionSubjects.ProjectTemplates) && (
        <ProjectTemplates />
      )}
      <CertManagerInstances />
      <SecretScanningLegacyProjects title="密钥扫描" />
    </Stack>
  );
};
