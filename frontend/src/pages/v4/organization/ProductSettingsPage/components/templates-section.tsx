import { useState } from "react";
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
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { DropdownMenuItem, DropdownMenuSeparator } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { Inline } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { RowLink } from "@infisical/cipher/ui/row-link";
import { SettingsCard } from "@infisical/cipher/ui/settings-card";
import { Tooltip } from "@infisical/cipher/ui/tooltip";

import { ProjectTemplatesUpgradeIntent } from "@app/components/license/UpgradeGate/capability-upgrade-intents";
import {
  OrgPermissionActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import type { ProjectType } from "@app/hooks/api/projects/types";
import { InfisicalProjectTemplate, type TProjectTemplate } from "@app/hooks/api/projectTemplates";

import { useOrgId, useOrgPermission } from "../../../access/permissions";
import { failed, saved } from "../../../access/toast";
import { ListToolbar, RESTRICTED, usePagedList } from "../../../access/ui";
import { useV4Adapter } from "../../../data/adapters";
import { useUpgradeGate } from "../../../license";
import { useGo } from "../../../links";
import { TemplateDetailsDialog } from "./template-details-dialog";

import styles from "./product-settings.module.css";

const Count = ({ names }: { names: readonly string[] }) =>
  names.length ? (
    <Tooltip content={names.join(", ")}>
      <span className={styles.count} data-row-interactive>
        {names.length}
      </span>
    </Tooltip>
  ) : (
    <span className={styles.muted}>0</span>
  );

const identityNames = (template: TProjectTemplate) => [
  ...(template.projectManagedIdentities ?? []).map((identity) => identity.name),
  ...(template.identities ?? []).map((identity) => identity.identityName)
];

export const ProjectTemplatesSection = ({
  projectType,
  templateHref
}: {
  projectType: ProjectType;
  templateHref: (templateId: string) => string;
}) => {
  const orgId = useOrgId();
  const go = useGo();
  const productSettings = useV4Adapter("productSettings");
  const { permission } = useOrgPermission();
  const { data: subscription } = productSettings.useSubscription(orgId);
  const licensed = Boolean(subscription?.projectTemplates);
  const { data: templates = [], isPending } = productSettings.useProjectTemplates({
    enabled: licensed
  });
  const deleteTemplate = productSettings.useDeleteProjectTemplate();
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<TProjectTemplate>();
  const canCreate = permission.can(
    OrgPermissionActions.Create,
    OrgPermissionSubjects.ProjectTemplates
  );
  const canDelete = permission.can(
    OrgPermissionActions.Delete,
    OrgPermissionSubjects.ProjectTemplates
  );
  const ofType = templates.filter((template) => template.type === projectType);
  const list = usePagedList<TProjectTemplate>({
    table: "projectTemplatesTable",
    rows: ofType,
    initialSort: { columnId: "name", direction: "asc" },
    matches: (template, needle) => template.name.toLowerCase().includes(needle),
    compare: (a, b, column) => {
      if (column === "roles") return a.roles.length - b.roles.length;
      return a.name.localeCompare(b.name);
    }
  });

  const columns: DataTableColumn<TProjectTemplate>[] = [
    {
      id: "name",
      header: "名称",
      primary: true,
      grow: true,
      sortable: true,
      minWidth: 240,
      text: (template) => template.name,
      render: (template) => (
        <RowLink link={go.link(templateHref(template.id))}>{template.name}</RowLink>
      ),
      secondary: (template) => template.description || undefined
    },
    {
      id: "roles",
      header: "角色",
      width: 96,
      sortable: true,
      render: (template) => <Count names={template.roles.map((role) => role.name)} />
    },
    {
      id: "users",
      header: "用户",
      width: 96,
      render: (template) => <Count names={(template.users ?? []).map((user) => user.username)} />
    },
    {
      id: "groups",
      header: "组",
      width: 96,
      render: (template) => (
        <Count names={(template.groups ?? []).map((group) => group.groupSlug)} />
      )
    },
    {
      id: "identities",
      header: "机器身份",
      width: 160,
      render: (template) => <Count names={identityNames(template)} />
    }
  ];

  const add = () => {
    if (!licensed) {
      openUpgradeGate({
        intent: { ...ProjectTemplatesUpgradeIntent, isEnterpriseFeature: true },
        paywallKey: "organization.project-templates"
      });
      return;
    }
    setCreating(true);
  };

  const remove = async (template: TProjectTemplate) => {
    try {
      await deleteTemplate.mutateAsync({ templateId: template.id });
      saved(`Project template "${template.name}" deleted`);
    } catch (error) {
      failed("Failed to delete project template", error);
    }
  };

  const loading = licensed && isPending;
  return (
    <>
      <SettingsCard
        flush
        title="项目模板"
        description="基于模板创建的项目在创建时即包含其角色、成员和机器身份。"
        action={
          <Inline gap={8} wrap={false}>
            <ListToolbar
              search={list.search}
              onSearch={list.setSearch}
              placeholder="搜索模板"
            />
            <Button
              variant="accent"
              icon="plus"
              disabledReason={canCreate ? undefined : RESTRICTED}
              onClick={add}
            >
              添加模板
            </Button>
          </Inline>
        }
      >
        {loading || list.filtered.length > 0 ? (
          <DataTable
            label="项目模板"
            rows={list.pageRows}
            columns={columns}
            loading={loading}
            loadingRows={4}
            sort={list.sort}
            onSortChange={list.setSort}
            getRowId={(template) => template.id}
            rowLabel={(template) => template.name}
            pagination={loading ? undefined : list.pagination}
            rowActions={{
              renderMenu: (template) => {
                const reason =
                  (template.name === InfisicalProjectTemplate.Default &&
                    "The default template cannot be deleted") ||
                  (canDelete ? undefined : RESTRICTED);
                return (
                  <>
                    <DropdownMenuItem onSelect={() => go(templateHref(template.id))}>
                      <Icon name="pencil" />
                      编辑模板
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      variant="destructive"
                      disabledReason={reason}
                      onSelect={() => setDeleting(template)}
                    >
                      <Icon name="trash" />
                      删除模板
                    </DropdownMenuItem>
                  </>
                );
              }
            }}
          />
        ) : (
          (licensed && ofType.length > 0 && (
            <NoResultsState onClear={() => list.setSearch("")} />
          )) || (
            <EmptyState
              size="sm"
              icon="layout-grid"
              title={
                licensed
                  ? "暂无项目模板"
                  : "您的套餐不包含项目模板"
              }
            />
          )
        )}
      </SettingsCard>
      {creating && (
        <TemplateDetailsDialog
          projectType={projectType}
          onOpenChange={setCreating}
          onComplete={(template) => go(templateHref(template.id))}
        />
      )}
      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(undefined)}
      >
        <AlertDialogContent tone="danger" confirmText="删除">
          <AlertDialogHeader>
            <AlertDialogTitle>{`删除“${deleting?.name ?? "template"}”？`}</AlertDialogTitle>
            <AlertDialogDescription>
              已基于其创建的项目将保留各自设置。此操作不可撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (deleting) remove(deleting);
                setDeleting(undefined);
              }}
            >
              删除模板
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {upgradeGate}
    </>
  );
};
