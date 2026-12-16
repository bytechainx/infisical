import { useEffect, useState } from "react";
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
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { DataList, type DataListItem } from "@infisical/cipher/ui/list";
import { SettingsCard } from "@infisical/cipher/ui/settings-card";
import { Switch } from "@infisical/cipher/ui/switch";
import { Textarea } from "@infisical/cipher/ui/textarea";
import { z } from "zod";

import {
  ProjectPermissionSecretScanningDataSourceActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import {
  doesDataSourceSupportDiscovery,
  RESOURCE_DESCRIPTION_HELPER,
  SECRET_SCANNING_DATA_SOURCE_CONNECTION_MAP,
  SECRET_SCANNING_DATA_SOURCE_MAP
} from "@app/helpers/secretScanningV2";
import { AlertResourceType } from "@app/hooks/api/alerts/types";
import { SecretScanningDataSource } from "@app/hooks/api/secretScanningV2/enums";
import type { TSecretScanningDataSource } from "@app/hooks/api/secretScanningV2/types";
import { GitLabDataSourceScope } from "@app/hooks/api/secretScanningV2/types/gitlab-data-source";
import { slugSchema } from "@app/lib/schemas";
import { ProviderLabel } from "@app/pages/v4/components/provider-label";

import { useProjectPermission } from "../../access/permissions";
import { failed, saved } from "../../access/toast";
import { RESTRICTED } from "../../access/ui";
import { ResourceAlertAction } from "../../components/resource-alerts";
import { useV4Adapter } from "../../data/adapters";

type Toggle =
  | "isScanNewCommitsEnabled"
  | "isScanMergeCommitsEnabled"
  | "isHistoricalScanEnabled"
  | "isDiscoveryEnabled";

const detailsSchema = z.object({
  name: slugSchema({ field: "Name" }),
  description: z.string().trim().max(256, "不能超过 256 个字符")
});

const configItems = (dataSource: TSecretScanningDataSource): DataListItem[] => {
  const items: DataListItem[] = [];
  if (dataSource.connection)
    items.push([
      "App connection",
      <ProviderLabel
        key="connection"
        kind="app-connection"
        value={SECRET_SCANNING_DATA_SOURCE_CONNECTION_MAP[dataSource.type]}
      >
        {dataSource.connection.name}
      </ProviderLabel>
    ]);
  if (dataSource.type === SecretScanningDataSource.Bitbucket)
    items.push(["Workspace slug", <code key="workspace">{dataSource.config.workspaceSlug}</code>]);
  if (dataSource.type === SecretScanningDataSource.GitLab) {
    const { config } = dataSource;
    if (config.scope === GitLabDataSourceScope.Project)
      items.push(["Scope", "Project"], ["Project", config.projectName || String(config.projectId)]);
    else
      items.push([
        "Group",
        config.scope === GitLabDataSourceScope.Group
          ? config.groupName || String(config.groupId)
          : "None (all accessible projects)"
      ]);
  }
  return items;
};

const General = ({
  dataSource,
  canEdit
}: {
  dataSource: TSecretScanningDataSource;
  canEdit: boolean;
}) => {
  const update = useV4Adapter("secretScanning").useUpdateDataSource();
  const initial = { name: dataSource.name, description: dataSource.description ?? "" };
  const [draft, setDraft] = useState(initial);
  const [showIssues, setShowIssues] = useState(false);

  useEffect(() => {
    setDraft({ name: dataSource.name, description: dataSource.description ?? "" });
  }, [dataSource.name, dataSource.description]);

  const parsed = detailsSchema.safeParse(draft);
  const issues = showIssues && !parsed.success ? parsed.error.flatten().fieldErrors : undefined;

  return (
    <SettingsCard
      title="常规"
      dirty={draft.name !== initial.name || draft.description !== initial.description}
      locked={canEdit ? undefined : RESTRICTED}
      onDiscard={() => {
        setDraft(initial);
        setShowIssues(false);
      }}
      onSave={async () => {
        if (!parsed.success) {
          setShowIssues(true);
          throw new Error("Fix the highlighted fields, then save again.");
        }
        try {
          await update.mutateAsync({
            dataSourceId: dataSource.id,
            type: dataSource.type,
            projectId: dataSource.projectId,
            name: parsed.data.name,
            description: parsed.data.description || null
          });
        } catch (error) {
          failed("Failed to update data source", error);
          throw error;
        }
        saved(`Updated ${parsed.data.name}`);
      }}
    >
      <Stack gap={16}>
        <Field label="名称" error={issues?.name?.[0]}>
          <Input
            value={draft.name}
            invalid={Boolean(issues?.name)}
            autoComplete="off"
            disabled={!canEdit}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
          />
        </Field>
        <Field label="描述" optional error={issues?.description?.[0]}>
          <Textarea
            rows={2}
            value={draft.description}
            disabled={!canEdit}
            onChange={(event) => setDraft({ ...draft, description: event.target.value })}
          />
        </Field>
      </Stack>
    </SettingsCard>
  );
};

const Scanning = ({
  dataSource,
  canEdit
}: {
  dataSource: TSecretScanningDataSource;
  canEdit: boolean;
}) => {
  const update = useV4Adapter("secretScanning").useUpdateDataSource();
  const [pending, setPending] = useState<Toggle>();
  const platform = SECRET_SCANNING_DATA_SOURCE_MAP[dataSource.type].name;
  const { pluralNoun } = RESOURCE_DESCRIPTION_HELPER[dataSource.type];
  const supportsDiscovery = doesDataSourceSupportDiscovery(dataSource);
  const items = configItems(dataSource);
  const toggles: {
    name: Toggle;
    label: string;
    description: string;
    blocked?: boolean;
    blockedReason?: string;
  }[] = [
    {
      name: "isScanNewCommitsEnabled",
      label: "扫描新提交",
      description: `对每次新提交运行差异扫描，覆盖新增和现有的 ${pluralNoun}。`
    },
    {
      name: "isScanMergeCommitsEnabled",
      label: "扫描合并提交",
      blocked: !dataSource.isScanNewCommitsEnabled,
      blockedReason: "Turn on Scan new commits to scan merge commits.",
      description:
        "扫描合并提交引入的变更。若关闭此选项，解决合并冲突时所做的变更将不会被扫描。"
    },
    {
      name: "isHistoricalScanEnabled",
      label: "历史扫描",
      description: `在新增的 ${pluralNoun} 启用后，立即扫描其中的现有密钥。`
    },
    {
      name: "isDiscoveryEnabled",
      label: `发现新 ${pluralNoun}`,
      blocked: !supportsDiscovery,
      description: supportsDiscovery
        ? `自动为添加到 ${platform} 的新 ${pluralNoun} 启用扫描。`
        : "GitLab 仅通过群组 Webhook 报告新项目，因此发现功能需要群组范围的数据源。"
    }
  ];

  return (
    <Card variant="framed" title="扫描中">
      <Stack gap={16}>
        {items.length > 0 && <DataList variant="props" density="compact" items={items} />}
        {toggles.map(({ name, label, description, blocked, blockedReason }) => (
          <Switch
            key={name}
            layout="row"
            label={label}
            description={description}
            checked={
              (name === "isScanMergeCommitsEnabled"
                ? dataSource.config.isScanMergeCommitsEnabled
                : dataSource[name]) && !blocked
            }
            disabled={!canEdit || blocked || Boolean(pending)}
            disabledReason={blocked ? blockedReason : undefined}
            onCheckedChange={async (checked) => {
              setPending(name);
              try {
                await update.mutateAsync({
                  dataSourceId: dataSource.id,
                  type: dataSource.type,
                  projectId: dataSource.projectId,
                  ...(name === "isScanMergeCommitsEnabled"
                    ? { config: { ...dataSource.config, isScanMergeCommitsEnabled: checked } }
                    : { [name]: checked })
                });
              } catch (error) {
                failed(`Failed to update ${label.toLowerCase()}`, error);
                return;
              } finally {
                setPending(undefined);
              }
              saved(`${label} ${checked ? "turned on" : "turned off"}`);
            }}
          />
        ))}
      </Stack>
    </Card>
  );
};

export const SettingsTab = ({
  dataSource,
  onDeleted
}: {
  dataSource: TSecretScanningDataSource;
  onDeleted: () => void;
}) => {
  const { permission } = useProjectPermission(dataSource.projectId);
  const can = (action: ProjectPermissionSecretScanningDataSourceActions) =>
    permission.can(action, ProjectPermissionSub.SecretScanningDataSources);
  const canEdit = can(ProjectPermissionSecretScanningDataSourceActions.Edit);
  const canDelete = can(ProjectPermissionSecretScanningDataSourceActions.Delete);
  const deleteDataSource = useV4Adapter("secretScanning").useDeleteDataSource();
  const [deleting, setDeleting] = useState(false);
  const [pending, setPending] = useState(false);

  return (
    <Stack gap={16}>
      <General dataSource={dataSource} canEdit={canEdit} />
      <Scanning dataSource={dataSource} canEdit={canEdit} />
      <SettingsCard
        title="通知"
        description={`选择当 ${dataSource.name} 的扫描发现密钥或失败时通知的对象。`}
        action={
          <ResourceAlertAction
            resourceType={AlertResourceType.SecretScanning}
            resourceId={dataSource.id}
            projectId={dataSource.projectId}
            canEdit={canEdit}
          />
        }
      />
      <SettingsCard
        tone="danger"
        title="删除数据源"
        description={`停止扫描 ${dataSource.name}，并永久删除其发现项和扫描历史记录。`}
        action={
          <Button
            variant="destructive"
            disabledReason={canDelete ? undefined : RESTRICTED}
            onClick={() => setDeleting(true)}
          >
            删除数据源
          </Button>
        }
      />
      <AlertDialog open={deleting} onOpenChange={setDeleting}>
        <AlertDialogContent tone="danger" confirmText="删除" pending={pending}>
          <AlertDialogHeader>
            <AlertDialogTitle>{`删除 ${dataSource.name}？`}</AlertDialogTitle>
            <AlertDialogDescription>
              其发现结果和扫描历史记录也将一并删除。此操作无法撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={async (event) => {
                event.preventDefault();
                setPending(true);
                try {
                  await deleteDataSource.mutateAsync({
                    dataSourceId: dataSource.id,
                    type: dataSource.type,
                    projectId: dataSource.projectId
                  });
                } catch (error) {
                  failed("Failed to delete data source", error);
                  return;
                } finally {
                  setPending(false);
                }
                saved(`Deleted ${dataSource.name}`);
                setDeleting(false);
                onDeleted();
              }}
            >
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Stack>
  );
};
