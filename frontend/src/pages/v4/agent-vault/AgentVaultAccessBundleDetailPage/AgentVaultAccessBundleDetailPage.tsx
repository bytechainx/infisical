import { useMemo, useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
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
import { Card } from "@infisical/cipher/ui/card";
import {
  DataTable,
  type DataTableColumn,
  type DataTableRowActions
} from "@infisical/cipher/ui/data-table";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { HeaderSearch } from "@infisical/cipher/ui/header-search";
import { Icon } from "@infisical/cipher/ui/icon";
import { DetailLayout, Inline, Stack } from "@infisical/cipher/ui/layout";
import { Loader } from "@infisical/cipher/ui/loader";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { TooltipProvider } from "@infisical/cipher/ui/tooltip";
import { useNavigate, useParams, useSearch } from "@tanstack/react-router";

import {
  hostPatternOf,
  SERVICE_TYPE_LABELS
} from "@app/components/agent-vault/service-sheet/serviceSchema";
import { PageTitle } from "@app/components/PageTitle";
import {
  ProjectPermissionAgentVaultAccessBundleActions,
  ProjectPermissionAgentVaultSessionActions,
  ProjectPermissionAgentVaultSkillActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import { canManageAgentVaultAccessBundles } from "@app/helpers/agentVaultPermissions";
import { allResourcesSearch, isAllResourcesView } from "@app/helpers/agentVaultResourceView";
import { AgentVaultGrantTargetType, AgentVaultSessionScope } from "@app/hooks/api/agentVault/enums";
import type { TAgentVaultBundleSkill, TAgentVaultService } from "@app/hooks/api/agentVault/types";
import { useAgentVaultCreateIntent } from "@app/hooks/useAgentVaultCreateIntent";
import { useAgentVaultSheetState } from "@app/hooks/useAgentVaultSheetState";

import { useProjectPermission } from "../../access/permissions";
import { failed, saved } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";
import { v4Path } from "../../links";
import { CreateSessionSheet } from "../AgentVaultSessionsPage/create-session-sheet";
import { AccessBundleDialog, DeleteAccessBundleDialog } from "../resources/access-bundle-dialogs";
import { AddBundleServicesDialog, AddBundleSkillsDialog } from "../resources/add-to-bundle-dialogs";
import { targetOf, AgentVaultDocs } from "../resources/agent-vault-utils";
import { ManageAccessSheet } from "../resources/manage-access-sheet";
import { PersonalValuesDialog } from "../resources/personal-values-dialog";
import { ServiceSheet } from "../resources/service-sheet";
import { ServicesTable } from "../resources/services-table";
import { descriptionLine } from "../resources/shared";
import { CreateSkillDialog, SkillSheet } from "../resources/skills";

import css from "../resources/resources.module.css";

const route = v4Path(
  "/organizations/$orgId/projects/agent-vault/$projectId/access-bundles/$accessBundleId"
);
const listRoute = v4Path("/organizations/$orgId/projects/agent-vault/$projectId/access-bundles");

type TSort = { columnId: string; direction: "asc" | "desc" };

const COMPARE: Record<string, (a: TAgentVaultService, b: TAgentVaultService) => number> = {
  name: (a, b) => a.name.localeCompare(b.name),
  type: (a, b) => a.type.localeCompare(b.type),
  target: (a, b) => targetOf(a).localeCompare(targetOf(b)),
  createdAt: (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
};

const ReadyAlert = ({ orgId, projectId }: { orgId: string; projectId: string }) => {
  const { data } = useV4Adapter("agentVault").useSessions(
    orgId,
    projectId,
    { scope: AgentVaultSessionScope.All, limit: 1 },
    { pollUntil: (list) => list.totalCount > 0 }
  );
  if (data?.totalCount !== 0) return null;
  return (
    <Alert tone="info">
      此访问包已就绪。使用它创建会话以授予 Agent 访问权限。
    </Alert>
  );
};

const BundleSkills = ({
  projectId,
  accessBundleId,
  accessBundleName,
  canManage,
  canCreate,
  onOpen
}: {
  projectId: string;
  accessBundleId: string;
  accessBundleName: string;
  canManage: boolean;
  canCreate: boolean;
  onOpen: (skillId: string) => void;
}) => {
  const resources = useV4Adapter("agentVaultResources");
  const { data: skills = [], isPending } = resources.useAccessBundleSkills(
    projectId,
    accessBundleId
  );
  const add = resources.useAddAccessBundleSkills(projectId);
  const remove = resources.useRemoveAccessBundleSkill(projectId);
  const [adding, setAdding] = useState(false);
  const [creating, setCreating] = useState<string>();
  const [removing, setRemoving] = useState<TAgentVaultBundleSkill>();

  const rowActions: DataTableRowActions<TAgentVaultBundleSkill> = {
    inline: [
      {
        label: "查看技能",
        icon: "eye",
        onSelect: (skill) => onOpen(skill.id)
      }
    ],
    renderMenu: canManage
      ? (skill) => (
          <DropdownMenuItem variant="destructive" onSelect={() => setRemoving(skill)}>
            <Icon name="trash" />
            从捆绑包中移除
          </DropdownMenuItem>
        )
      : undefined
  };

  const columns: DataTableColumn<TAgentVaultBundleSkill>[] = [
    {
      id: "name",
      header: "名称",
      primary: true,
      grow: true,
      render: (skill) => (
        <Button
          variant="link"
          underline="hover"
          title={skill.name}
          onClick={() => onOpen(skill.id)}
        >
          {skill.name}
        </Button>
      ),
      secondary: (skill) => descriptionLine(skill.description)
    }
  ];

  return (
    <Card
      variant="framed"
      title="技能"
      flush
      action={
        canManage ? (
          <Button
            variant="outline"
            icon="plus"
            disabledReason={isPending ? "Loading skills" : undefined}
            onClick={() => setAdding(true)}
          >
            添加技能
          </Button>
        ) : undefined
      }
    >
      <DataTable
        label="此捆绑包中的技能"
        rows={skills}
        columns={columns}
        loading={isPending}
        loadingRows={2}
        getRowId={(skill) => skill.id}
        rowLabel={(skill) => skill.name}
        rowActions={rowActions}
        empty={
          <EmptyState
            size="sm"
            media="bare"
            icon="book"
            title="暂无技能"
            description="技能为使用此捆绑包运行的 Agent 提供任务指令。"
          />
        }
      />
      {adding && (
        <AddBundleSkillsDialog
          projectId={projectId}
          accessBundleId={accessBundleId}
          bundleSkillIds={skills.map((skill) => skill.id)}
          onCreateNew={canCreate ? setCreating : undefined}
          onOpenChange={setAdding}
        />
      )}
      {creating !== undefined && (
        <CreateSkillDialog
          projectId={projectId}
          initialName={creating}
          notify={false}
          onOpenChange={(open) => !open && setCreating(undefined)}
          onCreated={async (skill) => {
            try {
              await add.mutateAsync({ accessBundleId, skillIds: [skill.id] });
              saved(`Skill ${skill.name} created and added to this access bundle`);
            } catch (error) {
              failed(`Skill ${skill.name} was created but not added`, error, Infinity);
            }
          }}
        />
      )}
      <AlertDialog
        open={Boolean(removing)}
        onOpenChange={(open) => !open && setRemoving(undefined)}
      >
        <AlertDialogContent tone="danger" confirmText="移除" pending={remove.isPending}>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {`从 ${accessBundleName} 中移除 ${removing?.name ?? ""}？`}
            </AlertDialogTitle>
            <AlertDialogDescription>技能本身不会被删除。</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={async () => {
                if (!removing) return;
                try {
                  await remove.mutateAsync({ accessBundleId, skillId: removing.id });
                  saved(`Skill ${removing.name} removed`);
                } catch (error) {
                  failed("Failed to remove skill", error);
                }
                setRemoving(undefined);
              }}
            >
              移除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
};

const AccessBundleDetail = ({
  orgId,
  projectId,
  accessBundleId
}: {
  orgId: string;
  projectId: string;
  accessBundleId: string;
}) => {
  const resources = useV4Adapter("agentVaultResources");
  const navigate = useNavigate({ from: route });
  const { permission, isPending: isPermissionPending } = useProjectPermission(projectId);
  const canReadSkills = permission.can(
    ProjectPermissionAgentVaultSkillActions.Read,
    ProjectPermissionSub.AgentVaultSkills
  );
  const canCreateSkills = permission.can(
    ProjectPermissionAgentVaultSkillActions.Create,
    ProjectPermissionSub.AgentVaultSkills
  );
  const canEditSkills = permission.can(
    ProjectPermissionAgentVaultSkillActions.Edit,
    ProjectPermissionSub.AgentVaultSkills
  );
  const canDeleteSkills = permission.can(
    ProjectPermissionAgentVaultSkillActions.Delete,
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
  const { selectedTab } = useSearch({ from: route });
  const isAll = isAllResourcesView(selectedTab, canManageAgentVaultAccessBundles(permission));
  const listLink = {
    to: listRoute,
    params: { orgId, projectId },
    search: isAll ? allResourcesSearch : undefined
  };
  const { id: skillId, openSheet, closeSheet } = useAgentVaultSheetState("skillId");
  const { data: accessBundle, isPending } = resources.useAccessBundle(projectId, accessBundleId);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<TSort>({
    columnId: "createdAt",
    direction: "desc"
  });
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [managing, setManaging] = useState(false);
  const [addingService, setAddingService] = useState(false);
  const [sheet, setSheet] = useState<{ service?: TAgentVaultService }>();
  const [settingUp, setSettingUp] = useState<TAgentVaultService>();
  const [isStartingSession, setIsStartingSession] = useState(false);
  useAgentVaultCreateIntent(() => setSheet({}), canEditBundle && Boolean(accessBundle));

  const back = () => navigate(listLink);
  const services = useMemo(() => {
    const term = search.trim().toLowerCase();
    const filtered = (accessBundle?.services ?? []).filter((service) =>
      [
        service.name,
        service.description ?? "",
        hostPatternOf(service) ?? "",
        targetOf(service),
        service.type,
        SERVICE_TYPE_LABELS[service.type]
      ].some((text) => text.toLowerCase().includes(term))
    );
    const ordered = [...filtered].sort(COMPARE[sort.columnId] ?? COMPARE.createdAt);
    return sort.direction === "asc" ? ordered : ordered.reverse();
  }, [accessBundle, search, sort]);

  // The breadcrumb names the view, which depends on the caller's permissions.
  if (isPending || isPermissionPending)
    return (
      <>
        <PageTitle title="访问权限包" />
        <Loader size="page" label="正在加载访问包" />
      </>
    );
  // The bundle is read by ID alone, and sessions start from its name in the URL's project, so a bundle from another
  // project would show one bundle's services while starting a session from another.
  if (!accessBundle || accessBundle.projectId !== projectId)
    return (
      <>
        <PageTitle title="访问权限包" />
        <EmptyState
          icon="package"
          title="未找到访问包"
          description="它已被删除，或您不再拥有访问权限。"
          actions={
            <Button variant="outline" onClick={back}>
              {isAll ? "返回所有访问权限包" : "返回访问包"}
            </Button>
          }
        />
      </>
    );

  const needsSetup = accessBundle.services.filter(
    (service) => service.personalValues && !service.personalValues.isConfigured
  );
  const one = needsSetup.length === 1;

  return (
    <TooltipProvider>
      <PageTitle title={accessBundle.name || "访问权限包"} />
      <div className={css.detailPage}>
        <Stack gap={24}>
          <PageHeader
            breadcrumb={[
              { label: isAll ? "所有访问包" : "访问包", link: listLink }
            ]}
            title={accessBundle.name}
            description={accessBundle.description || undefined}
            badges={
              <DocumentationLink href={AgentVaultDocs.accessBundles} subject="access bundles" />
            }
            actions={
              <Inline gap={8} wrap={false}>
                {/* Only a bundle the caller reaches opens here, so they can always start a session from it. */}
                <Button variant="outline" icon="plus" onClick={() => setIsStartingSession(true)}>
                  创建会话
                </Button>
                {(canManageBundleMembers || canEditBundle || canDeleteBundle) && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" iconRight="more">
                        选项
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {canManageBundleMembers && (
                        <DropdownMenuItem onSelect={() => setManaging(true)}>
                          <Icon name="users" />
                          管理访问权限
                        </DropdownMenuItem>
                      )}
                      {canEditBundle && (
                        <DropdownMenuItem onSelect={() => setEditing(true)}>
                          <Icon name="pencil" />
                          编辑访问包
                        </DropdownMenuItem>
                      )}
                      {(canManageBundleMembers || canEditBundle) && canDeleteBundle && (
                        <DropdownMenuSeparator />
                      )}
                      {canDeleteBundle && (
                        <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(true)}>
                          <Icon name="trash" />
                          删除访问包
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </Inline>
            }
          />
          <DetailLayout>
            {needsSetup.length > 0 && (
              <Alert
                tone="warn"
                actions={
                  <Button variant="outline" size="sm" onClick={() => setSettingUp(needsSetup[0])}>
                    {`配置 ${needsSetup[0].name}`}
                  </Button>
                }
              >
                {`${one ? `${needsSetup[0].name} requires` : `${needsSetup.length} services require`} 您的个人值。在您完成 ${one ? "it" : "them"} 的设置之前，此访问包的会话无法访问 ${one ? "it" : "them"}。`}
              </Alert>
            )}
            {canReadAnySession && accessBundle.services.length > 0 && (
              <ReadyAlert orgId={orgId} projectId={projectId} />
            )}
            <Card
              variant="framed"
              title="服务"
              flush
              action={
                <Inline gap={8} wrap={false}>
                  {accessBundle.services.length > 0 && (
                    <HeaderSearch
                      label="搜索服务"
                      placeholder="搜索服务"
                      value={search}
                      onValueChange={setSearch}
                    />
                  )}
                  {canEditBundle && (
                    <Button variant="outline" icon="plus" onClick={() => setAddingService(true)}>
                      添加服务
                    </Button>
                  )}
                </Inline>
              }
            >
              <ServicesTable
                orgId={orgId}
                projectId={projectId}
                accessBundleId={accessBundle.id}
                services={services}
                canManage={canEditBundle}
                loading={false}
                sort={sort}
                onSortChange={setSort}
                empty={
                  accessBundle.services.length > 0 ? (
                    <NoResultsState onClear={() => setSearch("")} />
                  ) : (
                    <EmptyState
                      size="sm"
                      media="bare"
                      icon="proxy"
                      title="暂无服务"
                      description="添加服务以授予此访问包对外部主机的访问权限。"
                      actions={
                        canEditBundle ? (
                          <Button
                            variant="outline"
                            size="sm"
                            icon="plus"
                            onClick={() => setAddingService(true)}
                          >
                            添加服务
                          </Button>
                        ) : undefined
                      }
                    />
                  )
                }
                onEdit={(service) => setSheet({ service })}
                onSetUp={setSettingUp}
              />
            </Card>
            {canReadSkills && (
              <BundleSkills
                projectId={projectId}
                accessBundleId={accessBundle.id}
                accessBundleName={accessBundle.name}
                canManage={canEditBundle}
                canCreate={canCreateSkills}
                onOpen={openSheet}
              />
            )}
          </DetailLayout>
        </Stack>
      </div>
      {addingService && (
        <AddBundleServicesDialog
          projectId={projectId}
          accessBundleId={accessBundle.id}
          bundleServiceIds={accessBundle.services.map((service) => service.id)}
          onCreateNew={() => setSheet({})}
          onOpenChange={setAddingService}
        />
      )}
      {canEditBundle && sheet && (
        <ServiceSheet
          key={sheet.service?.id ?? "new"}
          projectId={projectId}
          accessBundleId={accessBundle.id}
          service={sheet.service}
          onOpenChange={(open) => !open && setSheet(undefined)}
        />
      )}
      <PersonalValuesDialog
        projectId={projectId}
        service={settingUp && (services.find(({ id }) => id === settingUp.id) ?? settingUp)}
        onOpenChange={(open) => !open && setSettingUp(undefined)}
      />
      <ManageAccessSheet
        projectId={projectId}
        target={
          managing
            ? {
                type: AgentVaultGrantTargetType.AccessBundle,
                id: accessBundle.id,
                name: accessBundle.name
              }
            : undefined
        }
        onOpenChange={setManaging}
      />
      <CreateSessionSheet
        orgId={orgId}
        projectId={projectId}
        open={isStartingSession}
        accessBundle={{ id: accessBundle.id, name: accessBundle.name }}
        onOpenChange={setIsStartingSession}
      />
      {editing && (
        <AccessBundleDialog
          projectId={projectId}
          accessBundle={accessBundle}
          onOpenChange={setEditing}
        />
      )}
      <DeleteAccessBundleDialog
        projectId={projectId}
        accessBundle={deleting ? accessBundle : undefined}
        onOpenChange={setDeleting}
        onDeleted={back}
      />
      {canReadSkills && (
        <SkillSheet
          projectId={projectId}
          skillId={skillId}
          canEdit={canEditSkills}
          canDelete={canDeleteSkills}
          onOpenChange={(open) => !open && closeSheet()}
          onDeleted={() =>
            navigate({ search: (prev) => ({ ...prev, skillId: undefined }), replace: true })
          }
        />
      )}
    </TooltipProvider>
  );
};

export const AgentVaultAccessBundleDetailPage = () => {
  const { orgId, projectId, accessBundleId } = useParams({ from: route });
  return (
    <AccessBundleDetail
      key={accessBundleId}
      orgId={orgId}
      projectId={projectId}
      accessBundleId={accessBundleId}
    />
  );
};
