import { useState } from "react";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import {
  ChevronLeftIcon,
  EllipsisIcon,
  IdCardIcon,
  PackageIcon,
  PencilIcon,
  TrashIcon,
  TriangleAlertIcon,
  UsersIcon
} from "lucide-react";

import { AccessBundleFormDialog } from "@app/components/agent-vault/AccessBundleFormDialog";
import { ManageAccessSheet } from "@app/components/agent-vault/ManageAccessSheet";
import { PersonalValuesDialog } from "@app/components/agent-vault/PersonalValuesDialog";
import { ServiceSheet } from "@app/components/agent-vault/service-sheet";
import { ServicesCard } from "@app/components/agent-vault/ServicesCard";
import { PageTitle } from "@app/components/PageTitle";
import {
  Alert,
  AlertAction,
  AlertDescription,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  PageHeader,
  PageLoader
} from "@app/components/v3";
import {
  ProjectPermissionAgentVaultAccessBundleActions,
  ProjectPermissionAgentVaultSessionActions,
  ProjectPermissionAgentVaultSkillActions,
  ProjectPermissionSub,
  useOrganization,
  useProjectPermission,
  useProject
} from "@app/context";
import {
  AgentVaultSessionScope,
  useGetAgentVaultAccessBundle,
  useListAgentVaultSessions
} from "@app/hooks/api/agentVault";
import { TAgentVaultService } from "@app/hooks/api/agentVault/types";
import { ProjectType } from "@app/hooks/api/projects/types";
import { useAgentVaultCreateIntent } from "@app/hooks/useAgentVaultCreateIntent";
import { DeleteAccessBundleDialog } from "@app/pages/agent-vault/AgentVaultAccessBundlesPage/components/DeleteAccessBundleDialog";

import { AddBundleServiceDialog } from "./components/AddBundleServiceDialog";
import { SkillsCard } from "./components/SkillsCard";

export const AgentVaultAccessBundleDetailPage = () => {
  const { projectId } = useProject();
  const navigate = useNavigate();
  const { currentOrg } = useOrganization();
  const { permission } = useProjectPermission();
  const canReadSkills = permission.can(
    ProjectPermissionAgentVaultSkillActions.Read,
    ProjectPermissionSub.AgentVaultSkills
  );
  const canEditBundle = permission.can(
    ProjectPermissionAgentVaultAccessBundleActions.Edit,
    ProjectPermissionSub.AgentVaultAccessBundles
  );
  const canDeleteBundle = permission.can(
    ProjectPermissionAgentVaultAccessBundleActions.Delete,
    ProjectPermissionSub.AgentVaultAccessBundles
  );
  const canManageBundleMembers = permission.can(
    ProjectPermissionAgentVaultAccessBundleActions.ManageMembers,
    ProjectPermissionSub.AgentVaultAccessBundles
  );
  const canReadAnySession = permission.can(
    ProjectPermissionAgentVaultSessionActions.ReadAny,
    ProjectPermissionSub.AgentVaultSessions
  );

  const accessBundleId = useParams({
    strict: false,
    select: (params) => params.accessBundleId as string
  });

  const { data: accessBundle, isPending } = useGetAgentVaultAccessBundle(projectId, accessBundleId);
  const [serviceToSetUp, setServiceToSetUp] = useState<TAgentVaultService | null>(null);
  const needsSetup = (accessBundle?.services ?? []).filter(
    (service) => service.personalValues && !service.personalValues.isConfigured
  );
  // Listing every session takes Read Any on sessions, and so does the note that reads this.
  const { data: sessions } = useListAgentVaultSessions(
    projectId,
    { scope: AgentVaultSessionScope.All, limit: 1 },
    {
      enabled: canReadAnySession,
      refetchInterval: (query) => ((query.state.data?.totalCount ?? 0) > 0 ? false : 30_000)
    }
  );

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isManageAccessOpen, setIsManageAccessOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isServiceSheetOpen, setIsServiceSheetOpen] = useState(false);
  const [isAddServiceOpen, setIsAddServiceOpen] = useState(false);
  const [serviceToEdit, setServiceToEdit] = useState<TAgentVaultService | null>(null);
  useAgentVaultCreateIntent(
    () => {
      setServiceToEdit(null);
      setIsServiceSheetOpen(true);
    },
    canEditBundle && Boolean(accessBundle)
  );

  if (isPending)
    return (
      <>
        <PageTitle title="访问权限包" />
        <PageLoader />
      </>
    );
  if (!accessBundle) {
    return (
      <>
        <PageTitle title="访问权限包" />
        <div className="mx-auto mb-6 w-full max-w-8xl">
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>未找到访问包</EmptyTitle>
              <EmptyDescription>它已被删除，或您不再拥有访问权限。</EmptyDescription>
            </EmptyHeader>
            <Button variant="av" asChild>
              <Link
                to="/organizations/$orgId/projects/agent-vault/$projectId/access-bundles"
                params={{ orgId: currentOrg.id, projectId }}
              >
                返回访问包
              </Link>
            </Button>
          </Empty>
        </div>
      </>
    );
  }

  return (
    <div className="mx-auto mb-6 flex w-full max-w-8xl flex-col">
      <PageTitle title={accessBundle.name || "访问权限包"} />

      <PageHeader
        scope={ProjectType.AgentVault}
        icon={PackageIcon}
        title={accessBundle.name}
        description={accessBundle.description || "暂无描述"}
        backLink={
          <Link
            to="/organizations/$orgId/projects/agent-vault/$projectId/access-bundles"
            params={{ orgId: currentOrg.id, projectId }}
          >
            <ChevronLeftIcon aria-hidden className="size-4" />
            访问包
          </Link>
        }
      >
        {(canManageBundleMembers || canEditBundle || canDeleteBundle) && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                选项
                <EllipsisIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {canManageBundleMembers && (
                <DropdownMenuItem onClick={() => setIsManageAccessOpen(true)}>
                  <UsersIcon />
                  管理访问权限
                </DropdownMenuItem>
              )}
              {canEditBundle && (
                <DropdownMenuItem onClick={() => setIsEditOpen(true)}>
                  <PencilIcon />
                  编辑访问包
                </DropdownMenuItem>
              )}
              {canDeleteBundle && (
                <DropdownMenuItem variant="danger" onClick={() => setIsDeleteOpen(true)}>
                  <TrashIcon />
                  删除访问包
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </PageHeader>

      {needsSetup.length > 0 && (
        <Alert variant="warning" className="mb-6">
          <TriangleAlertIcon />
          <AlertDescription>
            <p>
              {needsSetup.length === 1
                ? `${needsSetup[0].name} 需要您的个人值。`
                : `${needsSetup.length} 个服务需要您的个人值。`}{" "}
              来自此捆绑包的会话无法访问 {needsSetup.length === 1 ? "它" : "它们"}{" "}
              直到您设置 {needsSetup.length === 1 ? "它" : "它们"} 完成。
            </p>
            <AlertAction>
              <Button variant="outline" size="sm" onClick={() => setServiceToSetUp(needsSetup[0])}>
                设置 {needsSetup[0].name}
              </Button>
            </AlertAction>
          </AlertDescription>
        </Alert>
      )}

      {canReadAnySession && accessBundle.services.length > 0 && sessions?.totalCount === 0 && (
        <Alert variant="info" className="mb-6">
          <IdCardIcon />
          <AlertDescription>
            <p>此访问包已就绪。使用它创建会话以授予 Agent 访问权限。</p>
            <AlertAction>
              <Button variant="outline" size="sm" asChild>
                <Link
                  to="/organizations/$orgId/projects/agent-vault/$projectId/sessions"
                  params={{ orgId: currentOrg.id, projectId }}
                >
                  前往会话
                </Link>
              </Button>
            </AlertAction>
          </AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col gap-6">
        <ServicesCard
          accessBundleId={accessBundle.id}
          onSetUp={setServiceToSetUp}
          services={accessBundle.services}
          canManage={canEditBundle}
          onAdd={() => setIsAddServiceOpen(true)}
          onEdit={(service) => {
            setServiceToEdit(service);
            setIsServiceSheetOpen(true);
          }}
        />
        {canReadSkills && (
          <SkillsCard
            accessBundleId={accessBundle.id}
            accessBundleName={accessBundle.name}
            canManage={canEditBundle}
          />
        )}
      </div>

      <PersonalValuesDialog
        target={serviceToSetUp ? { service: serviceToSetUp } : null}
        onOpenChange={(isOpen) => {
          if (!isOpen) setServiceToSetUp(null);
        }}
      />

      <ManageAccessSheet
        accessBundle={isManageAccessOpen ? accessBundle : null}
        onOpenChange={setIsManageAccessOpen}
      />

      <AddBundleServiceDialog
        accessBundleId={accessBundle.id}
        bundleServiceIds={accessBundle.services.map((service) => service.id)}
        isOpen={isAddServiceOpen}
        onOpenChange={setIsAddServiceOpen}
        onCreateNew={() => {
          setServiceToEdit(null);
          setIsServiceSheetOpen(true);
        }}
      />

      <ServiceSheet
        isOpen={isServiceSheetOpen}
        onOpenChange={setIsServiceSheetOpen}
        accessBundleId={accessBundle.id}
        service={serviceToEdit}
      />

      <AccessBundleFormDialog
        isOpen={isEditOpen}
        onOpenChange={setIsEditOpen}
        accessBundle={accessBundle}
      />

      <DeleteAccessBundleDialog
        accessBundle={isDeleteOpen ? accessBundle : null}
        onOpenChange={setIsDeleteOpen}
        onDeleted={() =>
          navigate({
            to: "/organizations/$orgId/projects/agent-vault/$projectId/access-bundles",
            params: { orgId: currentOrg.id, projectId }
          })
        }
      />
    </div>
  );
};
