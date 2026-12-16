import { useState } from "react";
import { FilterBar } from "@infisical/cipher/patterns/filter-bar";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import {
  DataTable,
  type DataTableColumn,
  type DataTableRowActions
} from "@infisical/cipher/ui/data-table";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { DropdownMenuItem, DropdownMenuSeparator } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { Pagination } from "@infisical/cipher/ui/pagination";
import { RowButton } from "@infisical/cipher/ui/row-link";
import { Meta } from "@infisical/cipher/ui/text";
import { Tooltip, TooltipProvider, TooltipText } from "@infisical/cipher/ui/tooltip";
import { Link, useNavigate, useParams, useSearch } from "@tanstack/react-router";

import { PageTitle } from "@app/components/PageTitle";
import {
  ProjectPermissionAgentVaultSkillActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import {
  canManageAgentVaultGrants,
  canManageAgentVaultSkills
} from "@app/helpers/agentVaultPermissions";
import { allResourcesSearch, isAllResourcesView } from "@app/helpers/agentVaultResourceView";
import { AgentVaultGrantTargetType } from "@app/hooks/api/agentVault/enums";
import type { TAgentVaultSkill } from "@app/hooks/api/agentVault/types";
import { useAgentVaultCreateIntent } from "@app/hooks/useAgentVaultCreateIntent";
import { useAgentVaultSheetState } from "@app/hooks/useAgentVaultSheetState";
import { useDebounce } from "@app/hooks/useDebounce";
import { useResetPageHelper } from "@app/hooks/useResetPageHelper";

import { useProjectPermission } from "../../access/permissions";
import { failed } from "../../access/toast";
import { AccessRestricted, projectPermission } from "../../access/ui";
import { usePageSize } from "../../components/use-page-size";
import { useV4Adapter } from "../../data/adapters";
import { v4Path } from "../../links";
import { PageLoader } from "../../shell/project-gate";
import { AgentVaultDocs } from "../resources/agent-vault-utils";
import { ManageAccessSheet, type TManageAccessTarget } from "../resources/manage-access-sheet";
import { DateCell, descriptionLine } from "../resources/shared";
import { downloadSkillVersion } from "../resources/skill-download";
import { CreateSkillDialog, DeleteSkillDialog, SkillSheet } from "../resources/skills";

const route = v4Path("/organizations/$orgId/projects/agent-vault/$projectId/skills");
const detailRoute = v4Path(
  "/organizations/$orgId/projects/agent-vault/$projectId/access-bundles/$accessBundleId"
);
const TABLE = "agentVaultSkillsTable";
const BUNDLES_SHOWN = 2;

const Bundles = ({ skill, fromAllView }: { skill: TAgentVaultSkill; fromAllView: boolean }) => {
  const { orgId, projectId } = useParams({ from: route });
  const { accessBundles: bundles } = skill;
  // The all-resources view describes the skill, not the viewer, so it leaves out the viewer's own grant.
  const isGranted = skill.isGranted && !fromAllView;
  // Not "unused": a skill in no bundle can still be granted to members directly.
  if (!bundles.length && !isGranted) return <Meta>无</Meta>;
  // The caller's own grant on the skill comes first and takes one of the shown places.
  const bundlesShown = isGranted ? BUNDLES_SHOWN - 1 : BUNDLES_SHOWN;
  const hidden = bundles.slice(bundlesShown);
  return (
    <Inline gap={4} align="center" wrap={false}>
      {isGranted && (
        <TooltipText content="独立授予您或您所在用户组，无需通过访问捆绑包">
          <Badge tone="soft">直接授权</Badge>
        </TooltipText>
      )}
      {bundles.slice(0, bundlesShown).map((bundle) => (
        <Badge key={bundle.id} tone="outline" asChild>
          <Link
            to={detailRoute}
            params={{ orgId, projectId, accessBundleId: bundle.id }}
            search={fromAllView ? allResourcesSearch : undefined}
            onClick={(event) => event.stopPropagation()}
          >
            {bundle.name}
          </Link>
        </Badge>
      ))}
      {hidden.length > 0 && (
        <Tooltip content={hidden.map((bundle) => bundle.name).join(", ")}>
          <Meta tabIndex={0}>+{hidden.length}</Meta>
        </Tooltip>
      )}
    </Inline>
  );
};

const Skills = ({ projectId, isAll }: { projectId: string; isAll: boolean }) => {
  const resources = useV4Adapter("agentVaultResources");
  const { permission } = useProjectPermission(projectId);
  const can = (action: ProjectPermissionAgentVaultSkillActions) =>
    permission.can(action, ProjectPermissionSub.AgentVaultSkills);
  const canCreate = can(ProjectPermissionAgentVaultSkillActions.Create);
  const canEdit = can(ProjectPermissionAgentVaultSkillActions.Edit);
  const canDelete = can(ProjectPermissionAgentVaultSkillActions.Delete);
  const canManageGrants = canManageAgentVaultGrants(permission);
  const { id: skillId, openSheet, closeSheet } = useAgentVaultSheetState("skillId");
  const navigate = useNavigate({ from: route });
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = usePageSize(TABLE, 20);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<TAgentVaultSkill>();
  const [managing, setManaging] = useState<TManageAccessTarget>();
  useAgentVaultCreateIntent(() => setCreating(true), canCreate);
  const searchTerm = debouncedSearch.trim();

  const fetchVersion = resources.useFetchSkillVersion(projectId);
  const downloadSkill = async (skill: TAgentVaultSkill) => {
    try {
      const version = await fetchVersion.mutateAsync({
        skillId: skill.id,
        version: skill.latestVersion
      });
      downloadSkillVersion(skill.name, version);
    } catch (error) {
      failed(`Couldn't download ${skill.name}`, error);
    }
  };

  const { data, isPending } = resources.useSkills(projectId, {
    search: searchTerm || undefined,
    granted: isAll ? undefined : true,
    limit: perPage,
    offset: (page - 1) * perPage
  });
  const skills = data?.skills ?? [];
  const totalCount = data?.totalCount ?? 0;
  useResetPageHelper({ totalCount, offset: (page - 1) * perPage, setPage });

  const columns: DataTableColumn<TAgentVaultSkill>[] = [
    {
      id: "name",
      header: "名称",
      primary: true,
      grow: true,
      minWidth: 240,
      text: (skill) => skill.name,
      render: (skill) => (
        <RowButton title={skill.name} onClick={() => openSheet(skill.id)}>
          {skill.name}
        </RowButton>
      ),
      secondary: (skill) => descriptionLine(skill.description)
    },
    {
      id: "accessBundles",
      header: isAll ? "访问包" : "访问",
      width: 224,
      render: (skill) => <Bundles skill={skill} fromAllView={isAll} />
    },
    {
      id: "version",
      header: "版本",
      width: 88,
      render: (skill) => <Meta>v{skill.latestVersion}</Meta>
    },
    {
      id: "updated",
      header: "已更新",
      width: 128,
      render: (skill) => <DateCell value={skill.updatedAt} />
    }
  ];

  const rowActions: DataTableRowActions<TAgentVaultSkill> = {
    menuLabel: "Skill options",
    inline: [
      {
        label: "查看技能",
        icon: "eye",
        onSelect: (skill) => openSheet(skill.id)
      }
    ],
    renderMenu: (skill) => (
      <>
        <DropdownMenuItem onSelect={() => downloadSkill(skill)}>
          <Icon name="download" />
          下载
        </DropdownMenuItem>
        {canManageGrants && (
          <DropdownMenuItem
            onSelect={() =>
              setManaging({
                type: AgentVaultGrantTargetType.Skill,
                id: skill.id,
                name: skill.name
              })
            }
          >
            <Icon name="users" />
            管理访问权限
          </DropdownMenuItem>
        )}
        {canDelete && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(skill)}>
              <Icon name="trash" />
              删除技能
            </DropdownMenuItem>
          </>
        )}
      </>
    )
  };

  const canManageSkills = canManageAgentVaultSkills(permission);
  let empty = (
    <EmptyState
      size="sm"
      media="bare"
      icon="book"
      title="尚未向您授予任何技能"
      description={
        canManageSkills
          ? "直接授予您或通过访问捆绑包授予您的技能将显示在此处。"
          : "请联系管理员直接或通过访问包为您授予所需的技能。"
      }
      actions={
        canManageSkills ? (
          <Button variant="outline" onClick={() => navigate({ search: allResourcesSearch })}>
            查看所有技能
          </Button>
        ) : undefined
      }
    />
  );
  if (searchTerm) empty = <NoResultsState onClear={() => setSearch("")} />;
  else if (isAll)
    empty = (
      <EmptyState
        size="sm"
        media="bare"
        icon="book"
        title="暂无技能"
        description="技能包含代理遵循的指令，可通过访问包或直接授权进行分发。"
        actions={
          canCreate ? (
            <Button variant="outline" icon="plus" onClick={() => setCreating(true)}>
              创建技能
            </Button>
          ) : undefined
        }
      />
    );

  return (
    <>
      <Stack gap={24}>
        <PageHeader
          title={isAll ? "所有技能" : "技能"}
          description={
            isAll
              ? "只需编写一次供智能体遵循的指令，随后即可将每项技能添加到所需的访问包中，或直接授予成员。"
              : "您的 Agent 获取的指令（直接授予您或通过访问包授予）。"
          }
          badges={<DocumentationLink href={AgentVaultDocs.skills} subject="skills" />}
          actions={
            isAll && canCreate ? (
              <Button variant="accent" icon="plus" onClick={() => setCreating(true)}>
                创建技能
              </Button>
            ) : undefined
          }
        />
        <FilterBar
          label="技能筛选器"
          searchValue={search}
          search={
            <Input
              icon="search"
              aria-label="搜索技能"
              placeholder="搜索技能..."
              slashShortcut
              maxLength={255}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          }
        />
        <DataTable
          label="技能"
          rows={skills}
          columns={columns}
          loading={isPending}
          getRowId={(skill) => skill.id}
          rowLabel={(skill) => skill.name}
          rowActions={rowActions}
          focusedRowId={skillId}
          empty={empty}
          pagination={
            totalCount > 0 ? (
              <Pagination
                label="技能页面"
                variant="compact"
                page={page}
                onPageChange={setPage}
                total={totalCount}
                pageSize={perPage}
                pageSizeOptions={[10, 20, 50, 100]}
                onPageSizeChange={(next) => {
                  setPerPage(next);
                  setPage(1);
                }}
              />
            ) : undefined
          }
        />
      </Stack>
      {creating && (
        <CreateSkillDialog
          projectId={projectId}
          onOpenChange={setCreating}
          onCreated={(skill) => openSheet(skill.id)}
        />
      )}
      <DeleteSkillDialog
        projectId={projectId}
        skill={deleting}
        onOpenChange={(open) => !open && setDeleting(undefined)}
      />
      <ManageAccessSheet
        projectId={projectId}
        target={managing}
        onOpenChange={(open) => !open && setManaging(undefined)}
      />
      <SkillSheet
        projectId={projectId}
        skillId={skillId}
        canEdit={canEdit}
        canDelete={canDelete}
        onOpenChange={(open) => !open && closeSheet()}
        onDeleted={() =>
          navigate({ search: (prev) => ({ ...prev, skillId: undefined }), replace: true })
        }
      />
    </>
  );
};

// My skills lists the skills granted to the caller, directly or through a bundle. All skills is the library, which
// lists every skill in the project, so it is for whoever can change it. Which view a link opens depends on the
// caller's permissions, so the page waits for them rather than showing one view and then the other.
export const AgentVaultSkillsPage = () => {
  const { projectId } = useParams({ from: route });
  const { selectedTab } = useSearch({ from: route });
  const { permission, isPending } = useProjectPermission(projectId);
  if (isPending)
    return (
      <>
        <PageTitle title="技能" />
        <PageLoader label="正在加载技能" />
      </>
    );
  const isAll = isAllResourcesView(selectedTab, canManageAgentVaultSkills(permission));
  const canRead = permission.can(
    ProjectPermissionAgentVaultSkillActions.Read,
    ProjectPermissionSub.AgentVaultSkills
  );
  return (
    <TooltipProvider>
      <PageTitle title={isAll ? "所有技能" : "技能"} />
      {canRead ? (
        <Skills key={`${projectId}:${isAll}`} projectId={projectId} isAll={isAll} />
      ) : (
        <AccessRestricted
          missing={[
            projectPermission(
              ProjectPermissionAgentVaultSkillActions.Edit,
              ProjectPermissionSub.AgentVaultSkills
            )
          ]}
        />
      )}
    </TooltipProvider>
  );
};
