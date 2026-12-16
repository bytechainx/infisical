import { use, useState } from "react";
import { Controller, type FieldValues, useFieldArray, useWatch } from "react-hook-form";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger
} from "@infisical/cipher/ui/accordion";
import { Alert } from "@infisical/cipher/ui/alert";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { DataTable } from "@infisical/cipher/ui/data-table";
import { FieldDescription } from "@infisical/cipher/ui/field";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@infisical/cipher/ui/hover-card";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { Select } from "@infisical/cipher/ui/select";
import { Switch } from "@infisical/cipher/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@infisical/cipher/ui/table";
import { ArrowRightIcon } from "lucide-react";

import { isAwsKmsKeyIdentifier } from "@app/components/secret-syncs/forms/SecretSyncOptionsFields/aws-kms-key";
import { AWS_REGIONS } from "@app/helpers/appConnections";
import {
  applySecretSyncKeySchema,
  GCP_SYNC_SCOPES,
  getSecretSyncRelativeFolder,
  SECRET_SYNC_MAP
} from "@app/helpers/secretSyncs";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";
import type {
  TSecretSyncRecursiveConflict,
  TSecretSyncRecursiveFolder
} from "@app/hooks/api/secretSyncs/queries";

import { RegionCombobox } from "../../../../components/region-combobox";
import { useV4Adapter } from "../../../../data/adapters";
import {
  ConnectionField,
  RecursiveConflictsAlert,
  type ReviewItems,
  SwitchField,
  SyncConnections,
  SyncField,
  type SyncView,
  TextField,
  useConnectionOptions,
  useSourceCheck,
  useSyncForm,
  yesNo
} from "./sync-fields";

import styles from "./secret-sync.module.css";

const STS_REGION_TIP =
  "If the connection has a custom STS endpoint, this must match its STS region.";

function AwsRegionField() {
  const { control } = useSyncForm();
  return (
    <Controller
      control={control}
      name="destinationConfig.region"
      render={({ field, fieldState: { error } }) => (
        <SyncField label="区域" tooltip={STS_REGION_TIP} error={error?.message}>
          <RegionCombobox
            label="区域"
            value={field.value ?? ""}
            onValueChange={field.onChange}
            placeholder="选择区域..."
            invalid={Boolean(error)}
          />
        </SyncField>
      )}
    />
  );
}

const MAX_MAPPED_PATHS = 8;

const collisionBadge = ({ collision }: { collision?: boolean }) =>
  collision === undefined ? null : (
    <Badge tone={collision ? "ok" : "bad"}>{collision ? "无冲突" : "冲突"}</Badge>
  );

function FolderMappingTable({
  values,
  folders,
  conflicts,
  destinationPrefix
}: {
  values: FieldValues;
  folders: TSecretSyncRecursiveFolder[];
  conflicts: TSecretSyncRecursiveConflict[];
  destinationPrefix: string;
}) {
  const [showAll, setShowAll] = useState(false);
  const preserve = Boolean(values.syncOptions?.preserveFolderStructure);
  const secretPath: string = values.secretPath;
  const conflicting = new Set(conflicts.flatMap((conflict) => conflict.paths));
  const names = applySecretSyncKeySchema(
    values.syncOptions?.keySchema,
    "",
    values.environment?.slug ?? ""
  );
  const schemaFolder = names.slice(0, names.lastIndexOf("/") + 1);
  const rows = folders
    .map(({ path }) => {
      const folder = preserve ? getSecretSyncRelativeFolder(path, secretPath) : "";
      return {
        source: `${path === "/" ? "" : path}/`,
        destination:
          `${folder ? `${destinationPrefix || "/"}${folder}/` : destinationPrefix}${schemaFolder}` ||
          "/",
        collision: conflicting.has(path) ? preserve : undefined
      };
    })
    .sort((a, b) => Number(b.collision !== undefined) - Number(a.collision !== undefined));
  const keyCount = folders.reduce((total, folder) => total + folder.secretCount, 0);
  const pathCount = new Set(rows.map((row) => row.destination)).size;
  const destinationName = SECRET_SYNC_MAP[values.destination as SecretSync].name;
  const overflow = rows.length > MAX_MAPPED_PATHS;
  return (
    <Card
      variant="framed"
      size="sm"
      flush
      title={`路径如何映射到 ${destinationName}`}
      footerPlacement="frame"
    >
      <DataTable
        label={`Infisical 文件夹如何映射到 ${destinationName} 路径`}
        rows={showAll ? rows : rows.slice(0, MAX_MAPPED_PATHS)}
        getRowId={(row) => row.source}
        rowLabel={(row) => row.source}
        ghost={false}
        stackBelow={400}
        persistentStatus={`${keyCount} ${keyCount === 1 ? "key" : "keys"} to ${pathCount} ${pathCount === 1 ? "path" : "paths"}`}
        loadMore={
          overflow && !showAll
            ? {
                label: `再显示 ${rows.length - MAX_MAPPED_PATHS} 项`,
                onClick: () => setShowAll(true)
              }
            : undefined
        }
        showFewer={overflow && showAll ? { onClick: () => setShowAll(false) } : undefined}
        columns={[
          {
            id: "source",
            header: "Infisical",
            primary: true,
            mono: true,
            grow: true,
            wrap: true,
            text: (row) => row.source,
            render: (row) => row.source
          },
          {
            id: "arrow",
            header: "映射到",
            hideHeader: true,
            stack: "hidden",
            width: 32,
            render: () => <Icon icon={ArrowRightIcon} size="var(--cipher-size-icon-small)" />
          },
          {
            id: "destination",
            header: destinationName,
            mono: true,
            grow: true,
            wrap: true,
            text: (row) => row.destination,
            render: (row) => row.destination,
            badges: collisionBadge
          }
        ]}
      />
    </Card>
  );
}

function PreserveFolderStructureField({
  description,
  destinationPrefix = "",
  canPreserve = true
}: {
  description: string;
  destinationPrefix?: string;
  canPreserve?: boolean;
}) {
  const { control } = useSyncForm();
  const { projectId } = use(SyncConnections);
  const values = useWatch({ control }) as FieldValues;
  const { conflicts, folders } = useSourceCheck(projectId, values);
  if (!values.includeAllSubFolders) return null;
  const preserve = canPreserve && Boolean(values.syncOptions?.preserveFolderStructure);
  return (
    <>
      {canPreserve && (
        <SwitchField
          name="syncOptions.preserveFolderStructure"
          label="保留文件夹结构"
          description={description}
        />
      )}
      {canPreserve && folders.length > 0 && (
        <FolderMappingTable
          values={values}
          folders={folders}
          conflicts={conflicts}
          destinationPrefix={destinationPrefix}
        />
      )}
      {!preserve && conflicts.length > 0 && (
        <RecursiveConflictsAlert
          conflicts={conflicts}
          description={
            canPreserve
              ? "扁平化文件夹结构后，每个名称只能使用一次。请开启“保留文件夹结构”以将每个密钥保留在各自路径下，或重命名、移动每对冲突密钥中的一个。"
              : "多对一映射会将所有密钥写入同一个 AWS 密钥中，因此每个名称只能使用一次。请切换为一对一映射并开启“保留文件夹结构”，或者重命名或移动每对冲突密钥中的一个。"
          }
        />
      )}
    </>
  );
}

function AwsParameterStoreDestination() {
  const { control, setValue } = useSyncForm();
  const path = useWatch({ control, name: "destinationConfig.path" }) as string | undefined;
  return (
    <Stack gap={16}>
      <ConnectionField onChange={() => setValue("syncOptions.keyId", undefined)} />
      <AwsRegionField />
      <TextField
        name="destinationConfig.path"
        label="路径"
        placeholder="Path..."
        tooltip={
          <>
            前置添加到密钥 Schema。例如， <code>/demo/path/</code> 与{" "}
            <code>{"INFISICAL_{{secretKey}}"}</code> 授予{" "}
            <code>{"/demo/path/INFISICAL_{{secretKey}}"}</code>.
          </>
        }
      />
      <PreserveFolderStructureField
        destinationPrefix={path ?? ""}
        description="在该路径下重建 Infisical 文件夹树，从而避免不同文件夹中的同名密钥发生冲突。"
      />
    </Stack>
  );
}

function AwsSecretsManagerDestination() {
  const { control, setValue } = useSyncForm();
  const mappingBehavior = useWatch({ control, name: "destinationConfig.mappingBehavior" });
  return (
    <Stack gap={16}>
      <ConnectionField />
      <AwsRegionField />
      <Controller
        control={control}
        name="destinationConfig.mappingBehavior"
        render={({ field, fieldState: { error } }) => (
          <SyncField
            label="映射行为"
            error={error?.message}
            tooltip={
              <Stack gap={8}>
                <span>一对一：每个密钥对应一个独立的 AWS 密钥。</span>
                <span>多对一：所有密钥都将存入单个 AWS 密钥中。</span>
              </Stack>
            }
          >
            <Select
              value={field.value ?? ""}
              onValueChange={(value) => {
                field.onChange(value);
                setValue("syncOptions.syncSecretMetadataAsTags", false);
                if (value === "many-to-one") setValue("syncOptions.preserveFolderStructure", false);
              }}
              options={[
                { value: "one-to-one", label: "一对一" },
                { value: "many-to-one", label: "多对一" }
              ]}
              placeholder="选择一个选项..."
              invalid={Boolean(error)}
            />
          </SyncField>
        )}
      />
      {mappingBehavior === "many-to-one" && (
        <TextField
          name="destinationConfig.secretName"
          label="AWS Secrets Manager 密钥名称"
          placeholder="密钥名称..."
        />
      )}
      <PreserveFolderStructureField
        canPreserve={mappingBehavior !== "many-to-one"}
        description="为每个密钥名称添加其文件夹前缀，从而避免不同文件夹中的同名密钥发生冲突。直接位于源路径下的密钥将保留其原名称。"
      />
    </Stack>
  );
}

const GITHUB_SCOPES = [
  { value: "organization", label: "组织" },
  { value: "repository", label: "仓库" },
  { value: "repository-environment", label: "仓库环境" }
];
const GITHUB_VISIBILITY = [
  { value: "all", label: "所有仓库" },
  { value: "private", label: "私有仓库" },
  { value: "selected", label: "已选仓库" }
];

function GitHubDestination() {
  const { control, setValue } = useSyncForm();
  const [connectionId, scope, visibility, org, repo, owner] = useWatch({
    control,
    name: [
      "connection.id",
      "destinationConfig.scope",
      "destinationConfig.visibility",
      "destinationConfig.org",
      "destinationConfig.repo",
      "destinationConfig.owner"
    ]
  }) as [string | undefined, string, string, string, string, string];
  const adapter = useV4Adapter("secrets");
  const organizations = useConnectionOptions(adapter.useGitHubOrganizations);
  const repositories = useConnectionOptions(adapter.useGitHubRepositories).map((entry) => ({
    id: entry.id,
    name: entry.name,
    owner: entry.owner.login
  }));
  const environments =
    adapter.useGitHubEnvironments(
      { connectionId: connectionId ?? "", owner: owner ?? "", repo: repo ?? "" },
      { enabled: Boolean(connectionId && owner && repo) }
    ).data ?? [];
  return (
    <Stack gap={16}>
      <ConnectionField
        onChange={() => {
          setValue("destinationConfig.org", "");
          setValue("destinationConfig.repo", "");
          setValue("destinationConfig.owner", "");
          setValue("destinationConfig.selectedRepositoryIds", []);
        }}
      />
      <Controller
        control={control}
        name="destinationConfig.scope"
        render={({ field, fieldState: { error } }) => (
          <SyncField label="范围" error={error?.message}>
            <Select
              value={field.value ?? ""}
              onValueChange={field.onChange}
              options={GITHUB_SCOPES}
              placeholder="选择范围..."
              invalid={Boolean(error)}
            />
          </SyncField>
        )}
      />
      {scope === "organization" && (
        <>
          <Controller
            control={control}
            name="destinationConfig.org"
            render={({ field, fieldState: { error } }) => (
              <SyncField label="组织" error={error?.message}>
                <Combobox
                  label="组织"
                  value={field.value ?? ""}
                  onValueChange={(value) => {
                    if (value === field.value) return;
                    field.onChange(value);
                    setValue("destinationConfig.selectedRepositoryIds", []);
                  }}
                  options={organizations.map(({ login }) => ({
                    value: login,
                    label: login
                  }))}
                  placeholder="选择组织..."
                  disabled={!connectionId}
                  invalid={Boolean(error)}
                />
              </SyncField>
            )}
          />
          <Controller
            control={control}
            name="destinationConfig.visibility"
            defaultValue="all"
            render={({ field, fieldState: { error } }) => (
              <SyncField label="可见性" error={error?.message}>
                <Select
                  value={field.value ?? ""}
                  onValueChange={(value) => {
                    field.onChange(value);
                    setValue("destinationConfig.selectedRepositoryIds", []);
                  }}
                  options={GITHUB_VISIBILITY}
                  placeholder="选择可见性..."
                  invalid={Boolean(error)}
                />
              </SyncField>
            )}
          />
          {visibility === "selected" && (
            <Controller
              control={control}
              name="destinationConfig.selectedRepositoryIds"
              render={({ field, fieldState: { error } }) => (
                <SyncField label="已选仓库" error={error?.message}>
                  <Combobox
                    label="已选仓库"
                    multiple
                    value={((field.value as number[] | undefined) ?? []).map(String)}
                    onValueChange={(ids) => field.onChange(ids.map(Number))}
                    options={repositories
                      .filter((entry) => entry.owner === org)
                      .map((entry) => ({
                        value: String(entry.id),
                        label: `${entry.owner}/${entry.name}`
                      }))}
                    placeholder="选择一个或多个代码仓库..."
                    disabled={!org || !connectionId}
                    invalid={Boolean(error)}
                  />
                </SyncField>
              )}
            />
          )}
        </>
      )}
      {scope !== "organization" && (
        <Controller
          control={control}
          name="destinationConfig.repo"
          render={({ field, fieldState: { error } }) => (
            <SyncField label="仓库" error={error?.message}>
              <Combobox
                label="仓库"
                value={String(repositories.find((entry) => entry.name === field.value)?.id ?? "")}
                onValueChange={(id) => {
                  const entry = repositories.find((candidate) => String(candidate.id) === id);
                  field.onChange(entry?.name ?? "");
                  setValue("destinationConfig.owner", entry?.owner ?? "");
                  setValue("destinationConfig.env", "");
                }}
                options={repositories.map((entry) => ({
                  value: String(entry.id),
                  label: `${entry.owner}/${entry.name}`
                }))}
                placeholder="选择仓库..."
                disabled={!connectionId}
                invalid={Boolean(error)}
              />
            </SyncField>
          )}
        />
      )}
      {scope === "repository-environment" && (
        <Controller
          control={control}
          name="destinationConfig.env"
          render={({ field, fieldState: { error } }) => (
            <SyncField label="环境" error={error?.message}>
              <Combobox
                label="环境"
                value={field.value ?? ""}
                onValueChange={field.onChange}
                options={(repo ? environments : []).map((env) => ({
                  value: env.name,
                  label: env.name
                }))}
                placeholder="选择环境..."
                disabled={!connectionId || !repo}
                invalid={Boolean(error)}
              />
            </SyncField>
          )}
        />
      )}
    </Stack>
  );
}

function GcpDestination() {
  const { control, setValue } = useSyncForm();
  const [connectionId, projectId, scope, replicas] = useWatch({
    control,
    name: [
      "connection.id",
      "destinationConfig.projectId",
      "destinationConfig.scope",
      "destinationConfig.userReplicaLocationIds"
    ]
  }) as [string | undefined, string, string, string[] | undefined];
  const [openItem, setOpenItem] = useState(replicas?.length ? "advanced" : "");
  const adapter = useV4Adapter("secrets");
  const projects = useConnectionOptions(adapter.useGcpProjects);
  const locationOptions = (
    adapter.useGcpLocations(
      { connectionId: connectionId ?? "", projectId: projectId ?? "" },
      { enabled: Boolean(connectionId && projectId) }
    ).data ?? []
  ).map((location) => ({
    value: location.locationId,
    label: `${location.displayName} (${location.locationId})`
  }));
  const resetLocations = () => {
    setValue("destinationConfig.locationId", "");
    setValue("destinationConfig.userReplicaLocationIds", []);
  };
  return (
    <Stack gap={16}>
      <ConnectionField
        onChange={() => {
          setValue("destinationConfig.projectId", "");
          resetLocations();
        }}
      />
      <Controller
        control={control}
        name="destinationConfig.projectId"
        render={({ field, fieldState: { error } }) => (
          <SyncField
            label="项目"
            tooltip="需要启用 Secret Manager、Cloud Resource Manager 和 Service Usage API，并为服务账户配置相应角色。"
            error={error?.message}
          >
            <Combobox
              label="项目"
              value={field.value ?? ""}
              onValueChange={(value) => {
                resetLocations();
                field.onChange(value);
              }}
              options={projects.map((project) => ({
                value: project.id,
                label: project.name,
                meta: project.id
              }))}
              placeholder="选择 GCP 项目..."
              disabled={!connectionId}
              invalid={Boolean(error)}
            />
          </SyncField>
        )}
      />
      <Controller
        control={control}
        name="destinationConfig.scope"
        render={({ field, fieldState: { error } }) => (
          <SyncField
            label="范围"
            error={error?.message}
            tooltip={
              <Stack gap={8}>
                {Object.values(GCP_SYNC_SCOPES).map(({ name, description }) => (
                  <span key={name}>
                    {name}: {description}
                  </span>
                ))}
              </Stack>
            }
          >
            <Select
              value={field.value ?? ""}
              onValueChange={(value) => {
                field.onChange(value);
                resetLocations();
              }}
              options={[
                { value: "global", label: "全局" },
                { value: "region", label: "区域" }
              ]}
              placeholder="选择范围..."
              disabled={!projectId}
              invalid={Boolean(error)}
            />
          </SyncField>
        )}
      />
      {scope === "region" && (
        <Controller
          control={control}
          name="destinationConfig.locationId"
          render={({ field, fieldState: { error } }) => (
            <SyncField label="区域" error={error?.message}>
              <Combobox
                label="区域"
                value={field.value ?? ""}
                onValueChange={field.onChange}
                options={projectId ? locationOptions : []}
                placeholder="选择区域..."
                disabled={!projectId}
                invalid={Boolean(error)}
              />
            </SyncField>
          )}
        />
      )}
      {scope === "global" && (
        <Accordion type="single" collapsible value={openItem} onValueChange={setOpenItem}>
          <AccordionItem value="advanced">
            <AccordionTrigger>高级</AccordionTrigger>
            <AccordionContent>
              <Controller
                control={control}
                name="destinationConfig.userReplicaLocationIds"
                render={({ field, fieldState: { error } }) => (
                  <Stack gap={8}>
                    <SyncField
                      label="副本区域"
                      tooltip="留空以由 GCP 管理副本。"
                      error={error?.message}
                    >
                      <Combobox
                        label="副本区域"
                        multiple
                        value={(field.value as string[] | undefined) ?? []}
                        onValueChange={field.onChange}
                        options={projectId ? locationOptions : []}
                        placeholder="自动复制"
                        disabled={!projectId}
                        invalid={Boolean(error)}
                      />
                    </SyncField>
                    {Boolean(field.value?.length) && (
                      <Alert tone="warn" title="创建后无法更改副本区域">
                        GCP 不支持修改这些配置。您之后仍可将作用域切换为 Region。
                      </Alert>
                    )}
                  </Stack>
                )}
              />
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      )}
    </Stack>
  );
}

function AzureKeyVaultDestination() {
  const { setValue } = useSyncForm();
  return (
    <Stack gap={16}>
      <ConnectionField onChange={() => setValue("destinationConfig.vaultBaseUrl", "")} />
      <TextField
        name="destinationConfig.vaultBaseUrl"
        label="Vault 基础 URL"
        placeholder="https://example.vault.azure.net"
      />
      <Alert tone="info" title="密钥命名">
        键中的下划线 (_) 在 Azure Key Vault 中会转换为连字符 (-)。导入的密钥将保留连字符。
      </Alert>
    </Stack>
  );
}

const VERCEL_ENVIRONMENTS = [
  { value: "development", label: "开发" },
  { value: "preview", label: "预览" },
  { value: "production", label: "生产" }
];

function VercelDestination() {
  const { control, setValue } = useSyncForm();
  const [connectionId, scope, app, env, teamId, targetEnvironments] = useWatch({
    control,
    name: [
      "connection.id",
      "destinationConfig.scope",
      "destinationConfig.app",
      "destinationConfig.env",
      "destinationConfig.teamId",
      "destinationConfig.targetEnvironments"
    ]
  }) as [string | undefined, string, string, string, string, string[] | undefined];
  const teams = useConnectionOptions(useV4Adapter("secrets").useVercelOrganizations);
  const allApps = teams.flatMap((team) =>
    team.apps.map((entry) => ({ ...entry, teamId: team.id, teamName: team.name }))
  );
  const isTeamScope = scope === "team";
  const availableApps = isTeamScope ? allApps.filter((entry) => entry.teamId === teamId) : allApps;
  const selectedProject = allApps.find((entry) => entry.id === app);
  const environmentOptions = [
    ...VERCEL_ENVIRONMENTS,
    ...(selectedProject?.envs?.map((entry) => ({ value: entry.id, label: entry.slug })) ?? [])
  ];
  const isProjectDevTargeted = !isTeamScope && env === "development";
  const isTeamDevTargeted = isTeamScope && Boolean(targetEnvironments?.includes("development"));
  return (
    <Stack gap={16}>
      <ConnectionField
        onChange={() => {
          setValue("destinationConfig.app", "");
          setValue("destinationConfig.appName", "");
          setValue("destinationConfig.env", "production");
          setValue("destinationConfig.branch", "");
          setValue("destinationConfig.teamId", "");
          setValue("destinationConfig.teamName", "");
          setValue("destinationConfig.scope", "project");
          setValue("destinationConfig.sensitive", false);
        }}
      />
      <Controller
        control={control}
        name="destinationConfig.scope"
        render={({ field, fieldState: { error } }) => (
          <SyncField label="范围" error={error?.message}>
            <Select
              value={field.value ?? ""}
              onValueChange={(next) => {
                field.onChange(next);
                if (next === "team") {
                  setValue("destinationConfig.teamId", "");
                  setValue("destinationConfig.targetEnvironments", []);
                  setValue("destinationConfig.applyToAllCustomEnvironments", false);
                  setValue("destinationConfig.targetProjects", undefined);
                  setValue("destinationConfig.teamName", "");
                } else {
                  setValue("destinationConfig.app", "");
                  setValue("destinationConfig.appName", "");
                  setValue("destinationConfig.env", "production");
                  setValue("destinationConfig.branch", "");
                  setValue("destinationConfig.teamId", "");
                }
                setValue("destinationConfig.sensitive", false);
              }}
              options={[
                { value: "project", label: "项目" },
                { value: "team", label: "团队" }
              ]}
              placeholder="选择范围..."
              disabled={!connectionId}
              invalid={Boolean(error)}
            />
          </SyncField>
        )}
      />
      {isTeamScope && (
        <>
          <Controller
            control={control}
            name="destinationConfig.teamId"
            render={({ field, fieldState: { error } }) => (
              <SyncField label="团队" error={error?.message}>
                <Combobox
                  label="团队"
                  value={field.value ?? ""}
                  onValueChange={(id) => {
                    field.onChange(id);
                    setValue(
                      "destinationConfig.teamName",
                      teams.find((team) => team.id === id)?.name ?? ""
                    );
                  }}
                  options={teams.map((team) => ({ value: team.id, label: team.name }))}
                  placeholder="选择一个团队..."
                  invalid={Boolean(error)}
                />
              </SyncField>
            )}
          />
          <Controller
            control={control}
            name="destinationConfig.targetEnvironments"
            render={({ field, fieldState: { error } }) => (
              <SyncField label="目标环境" error={error?.message}>
                <Combobox
                  label="目标环境"
                  multiple
                  value={(field.value as string[] | undefined) ?? []}
                  onValueChange={field.onChange}
                  options={VERCEL_ENVIRONMENTS}
                  placeholder="选择目标环境..."
                  invalid={Boolean(error)}
                />
              </SyncField>
            )}
          />
          <Controller
            control={control}
            name="destinationConfig.targetProjects"
            render={({ field, fieldState: { error } }) => (
              <SyncField label="目标项目" optional error={error?.message}>
                <Combobox
                  label="目标项目"
                  multiple
                  value={(field.value as string[] | undefined) ?? []}
                  onValueChange={field.onChange}
                  options={availableApps.map((entry) => ({ value: entry.id, label: entry.name }))}
                  placeholder="选择目标项目..."
                  invalid={Boolean(error)}
                />
              </SyncField>
            )}
          />
          <SwitchField
            name="destinationConfig.applyToAllCustomEnvironments"
            label="应用于所有自定义环境"
          />
        </>
      )}
      {!isTeamScope && (
        <>
          <Controller
            control={control}
            name="destinationConfig.app"
            render={({ field, fieldState: { error } }) => (
              <SyncField
                label="Vercel 项目"
                error={error?.message}
                tooltip={
                  <Stack gap={8}>
                    <span>该连接的 API 令牌作用域必须包含该项目。</span>
                    <span>默认仅显示 10 个项目。按名称搜索以查找其他项目。</span>
                  </Stack>
                }
              >
                <Combobox
                  label="Vercel 项目"
                  value={field.value ?? ""}
                  onValueChange={(id) => {
                    const selected = availableApps.find((entry) => entry.id === id);
                    if (!selected || id === field.value) return;
                    field.onChange(id);
                    setValue("destinationConfig.env", "production");
                    setValue("destinationConfig.branch", "");
                    setValue("destinationConfig.teamId", selected.teamId);
                    setValue("destinationConfig.teamName", selected.teamName);
                    setValue("destinationConfig.appName", selected.name);
                  }}
                  options={availableApps.map((entry) => ({
                    value: entry.id,
                    label: entry.name,
                    meta: entry.teamName
                  }))}
                  emptyText="未找到项目。"
                  placeholder="搜索项目..."
                  disabled={!connectionId}
                  invalid={Boolean(error)}
                />
              </SyncField>
            )}
          />
          <Controller
            control={control}
            name="destinationConfig.env"
            render={({ field, fieldState: { error } }) => (
              <SyncField label="Vercel 项目环境" error={error?.message}>
                <Combobox
                  label="Vercel 项目环境"
                  value={field.value ?? ""}
                  onValueChange={(value) => {
                    field.onChange(value);
                    setValue("destinationConfig.branch", "");
                    if (value === "development") setValue("destinationConfig.sensitive", false);
                  }}
                  options={environmentOptions}
                  placeholder="选择环境..."
                  disabled={!connectionId || !app}
                  invalid={Boolean(error)}
                />
              </SyncField>
            )}
          />
          {env === "preview" && (
            <Controller
              control={control}
              name="destinationConfig.branch"
              render={({ field, fieldState: { error } }) => (
                <SyncField label="Vercel 预览分支" optional error={error?.message}>
                  <Combobox
                    label="Vercel 预览分支"
                    value={field.value ?? ""}
                    onValueChange={field.onChange}
                    options={[
                      ...new Set([
                        ...(selectedProject?.previewBranches ?? []),
                        ...(field.value ? [field.value as string] : [])
                      ])
                    ].map((branch) => ({ value: branch, label: branch }))}
                    onCreate={(branch) => field.onChange(branch)}
                    placeholder="选择分支..."
                    disabled={!connectionId || !app}
                    invalid={Boolean(error)}
                  />
                </SyncField>
              )}
            />
          )}
        </>
      )}
      <Controller
        control={control}
        name="destinationConfig.sensitive"
        render={({ field, fieldState: { error } }) => (
          <Stack gap={8}>
            <Switch
              ref={field.ref}
              layout="row"
              label="在 Vercel 中将密钥标记为敏感"
              description="无法通过 Vercel API 读回敏感变量。"
              checked={Boolean(field.value) && !isProjectDevTargeted}
              disabled={isProjectDevTargeted}
              onCheckedChange={(checked) => {
                if (!isProjectDevTargeted) field.onChange(checked);
              }}
            />
            {error?.message && <FieldDescription>{error.message}</FieldDescription>}
            {(isProjectDevTargeted || (isTeamDevTargeted && Boolean(field.value))) && (
              <Alert tone="warn" title="开发环境不支持敏感设置">
                Vercel 不允许在开发环境中使用敏感变量。
                {isTeamDevTargeted &&
                  Boolean(field.value) &&
                  "它们仅适用于您所选的其他环境。"}
              </Alert>
            )}
          </Stack>
        )}
      />
    </Stack>
  );
}

function AwsTagsEditor() {
  const { control } = useSyncForm();
  const tags = useFieldArray({ control, name: "syncOptions.tags" });
  return (
    <Stack gap={12}>
      <div className={styles.tagGrid}>
        <span className={styles.tagHead}>密钥</span>
        <span className={styles.tagHead}>值（可选）</span>
        <span />
        {tags.fields.map((entry, index) => (
          <div key={entry.id} className={styles.tagRow}>
            <Controller
              control={control}
              name={`syncOptions.tags.${index}.key`}
              render={({ field, fieldState: { error } }) => (
                <Input
                  ref={field.ref}
                  aria-label={`标签 ${index + 1} 键`}
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  invalid={Boolean(error)}
                  title={error?.message}
                />
              )}
            />
            <Controller
              control={control}
              name={`syncOptions.tags.${index}.value`}
              render={({ field, fieldState: { error } }) => (
                <Input
                  ref={field.ref}
                  aria-label={`标签 ${index + 1} 值`}
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  invalid={Boolean(error)}
                  title={error?.message}
                />
              )}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              icon="trash"
              iconOnly
              aria-label={`移除标签 ${index + 1}`}
              disabledReason={tags.fields.length <= 1 ? "Can't remove the last row" : undefined}
              onClick={() => tags.remove(index)}
            />
          </div>
        ))}
      </div>
      <span>
        <Button
          type="button"
          variant="outline"
          size="xs"
          icon="plus"
          onClick={() => tags.append({ key: "", value: "" })}
        >
          添加标签
        </Button>
      </span>
    </Stack>
  );
}

function AwsKmsKeyField({ destination }: { destination: SecretSync }) {
  const { control, setError, clearErrors } = useSyncForm();
  const [connectionId, region] = useWatch({
    control,
    name: ["connection.id", "destinationConfig.region"]
  }) as [string | undefined, string];
  const defaultAlias =
    destination === SecretSync.AWSSecretsManager ? "alias/aws/secretsmanager" : "alias/aws/ssm";
  const keys = (
    useV4Adapter("secrets").useAwsKmsKeys(
      {
        connectionId: connectionId ?? "",
        region,
        destination: destination as SecretSync.AWSParameterStore | SecretSync.AWSSecretsManager
      },
      { enabled: Boolean(connectionId && region) }
    ).data ?? []
  ).map((key) => key.alias);
  const toOption = (alias: string) => ({
    value: alias,
    label: alias === defaultAlias ? `${alias}（默认）` : alias
  });
  return (
    <Controller
      control={control}
      name="syncOptions.keyId"
      render={({ field, fieldState: { error } }) => (
        <SyncField
          label="KMS 密钥"
          description={
            <>
              自定义密钥需要 <code>kms:ListAliases</code>, <code>kms:DescribeKey</code>,{" "}
              <code>kms:Encrypt</code>，以及 <code>kms:Decrypt</code> 在所选 IAM 角色上。
            </>
          }
          error={error?.message}
        >
          <Combobox
            label="KMS 密钥"
            value={field.value ?? ""}
            onValueChange={(value) => field.onChange(value || undefined)}
            options={
              field.value && !keys.includes(field.value)
                ? [toOption(field.value), ...keys.map(toOption)]
                : keys.map(toOption)
            }
            onCreate={(query) => {
              if (!isAwsKmsKeyIdentifier(query)) {
                setError("syncOptions.keyId", {
                  message: "Enter a KMS key alias, key ID, or ARN."
                });
                return;
              }
              clearErrors("syncOptions.keyId");
              field.onChange(query);
            }}
            createLabel={(query) => `Use "${query}"`}
            clearable
            clearLabel="Clear KMS key"
            emptyText="未找到 KMS 密钥。"
            placeholder="留空以使用默认 KMS 密钥"
            disabled={!connectionId}
            invalid={Boolean(error)}
          />
        </SyncField>
      )}
    />
  );
}

function AwsAdvancedOptions({ destination }: { destination: SecretSync }) {
  const { control, setValue, formState } = useSyncForm();
  const isSecretsManager = destination === SecretSync.AWSSecretsManager;
  const [mappingBehavior, tags, keyId, metadataAsTags] = useWatch({
    control,
    name: [
      "destinationConfig.mappingBehavior",
      "syncOptions.tags",
      "syncOptions.keyId",
      "syncOptions.syncSecretMetadataAsTags"
    ]
  }) as [string, unknown, string | undefined, boolean | undefined];
  const showMetadataAsTags = !isSecretsManager || mappingBehavior === "one-to-one";
  const metadataActive = showMetadataAsTags && Boolean(metadataAsTags);
  const hasTags = Array.isArray(tags);
  const hasError = Boolean(
    (formState.errors.syncOptions as Record<string, unknown> | undefined)?.tags ||
    (formState.errors.syncOptions as Record<string, unknown> | undefined)?.keyId
  );
  const [openItem, setOpenItem] = useState(
    keyId || hasTags || metadataActive || hasError ? "advanced" : ""
  );
  const summary =
    [
      keyId ? "Custom KMS key" : null,
      metadataActive ? "Sync metadata as tags" : null,
      hasTags ? "Resource tags" : null
    ]
      .filter(Boolean)
      .join(", ") || "All defaults";
  return (
    <Accordion
      type="single"
      collapsible
      value={hasError ? "advanced" : openItem}
      onValueChange={setOpenItem}
    >
      <AccordionItem value="advanced">
        <AccordionTrigger>
          <span className={styles.accordionTitle}>
            <span>高级选项</span>
            <span className={styles.accordionSummary}>{summary}</span>
          </span>
        </AccordionTrigger>
        <AccordionContent>
          <Stack gap={16}>
            <AwsKmsKeyField destination={destination} />
            {showMetadataAsTags && (
              <SwitchField
                name="syncOptions.syncSecretMetadataAsTags"
                label="将密钥元数据同步为资源标签"
                description="键冲突时，手动配置的标签优先。"
              />
            )}
            <Stack gap={12}>
              <Switch
                layout="row"
                label="配置资源标签"
                description={`应用于每个已同步的 ${isSecretsManager ? "secret" : "parameter"}，并覆盖现有的 AWS 资源标签。`}
                checked={hasTags}
                onCheckedChange={(checked) =>
                  setValue("syncOptions.tags", checked ? [{ key: "", value: "" }] : undefined, {
                    shouldDirty: true
                  })
                }
              />
              {hasTags && <AwsTagsEditor />}
            </Stack>
          </Stack>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

function AzureKeyVaultOptions() {
  return (
    <SwitchField
      name="syncOptions.disableCertificateImport"
      label="禁用证书导入"
      description="跳过 Azure Key Vault 通过其密钥 API 公开的证书对象。"
    />
  );
}

const regionValue = (slug: string) => {
  const region = AWS_REGIONS.find((entry) => entry.slug === slug);
  return (
    <span className={styles.inlineValue}>
      {region?.name}
      <Badge tone="ok" mono>
        {region?.slug ?? slug}
      </Badge>
    </span>
  );
};

function TagsReviewValue({ tags }: { tags: { key: string; value: string }[] }) {
  return (
    <HoverCard>
      <HoverCardTrigger asChild>
        <button type="button" className={styles.hoverTrigger}>
          <Badge tone="soft">
            <Icon name="eye" />
            {tags.length} 标签{tags.length > 1 ? "s" : ""}
          </Badge>
        </button>
      </HoverCardTrigger>
      <HoverCardContent side="right" className={styles.tagsCard}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>密钥</TableHead>
              <TableHead>值</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tags.map((tag) => (
              <TableRow key={tag.key}>
                <TableCell>{tag.key}</TableCell>
                <TableCell>{tag.value}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </HoverCardContent>
    </HoverCard>
  );
}

const awsOptionsReview = (options: FieldValues, tagsLabel: string): ReviewItems => {
  const tags = <TagsReviewValue tags={options.tags} />;
  const enabled = <Badge tone="ok">已启用</Badge>;
  return [
    ...(options.keyId ? [["KMS key", options.keyId] as const] : []),
    ...(options.tags?.length ? [[tagsLabel, tags] as const] : []),
    ...(options.syncSecretMetadataAsTags
      ? [["Sync secret metadata as resource tags", enabled] as const]
      : []),
    ...(options.preserveFolderStructure ? [["Preserve folder structure", enabled] as const] : [])
  ];
};

const githubReview = (config: FieldValues): ReviewItems => {
  const scopeLabel = GITHUB_SCOPES.find((entry) => entry.value === config.scope)?.label;
  if (config.scope === "organization")
    return [
      ["Scope", scopeLabel],
      ["Organization", config.org],
      ["Visibility", GITHUB_VISIBILITY.find((entry) => entry.value === config.visibility)?.label]
    ];
  return [
    ["Scope", scopeLabel],
    ["Repository", `${config.owner}/${config.repo}`],
    ...(config.scope === "repository-environment" ? [["Environment", config.env] as const] : [])
  ];
};

const gcpReview = (config: FieldValues): ReviewItems => [
  ["Project ID", config.projectId],
  ["Scope", config.scope === "region" ? "Region" : "Global"],
  ...(config.scope === "region" ? [["Region", config.locationId] as const] : []),
  ...(config.scope === "global" && config.userReplicaLocationIds?.length
    ? [["Replica regions", config.userReplicaLocationIds.join(", ")] as const]
    : [])
];

function VercelProjectNames({ teamId, ids }: { teamId: string; ids: string[] }) {
  const team = useConnectionOptions(useV4Adapter("secrets").useVercelOrganizations).find(
    (entry) => entry.id === teamId
  );
  return ids.map((id) => team?.apps.find((entry) => entry.id === id)?.name ?? id).join(", ");
}

const vercelReview = (config: FieldValues): ReviewItems => {
  if (config.scope === "team") {
    return [
      ["Scope", "Team"],
      ["Team", config.teamName],
      [
        "Target environments",
        (config.targetEnvironments as string[] | undefined)
          ?.map((env) => env.charAt(0).toUpperCase() + env.slice(1))
          .join(", ")
      ],
      ["All custom environments", yesNo(config.applyToAllCustomEnvironments)],
      [
        "Target projects",
        <VercelProjectNames
          teamId={config.teamId}
          ids={(config.targetProjects as string[] | undefined) ?? []}
        />
      ],
      ["Sensitive", yesNo(config.sensitive)]
    ];
  }
  return [
    ["Scope", "Project"],
    ["Project", config.appName],
    ["Environment", config.env],
    ...(config.env === "preview" && config.branch
      ? [["Preview branch", config.branch] as const]
      : []),
    ["Sensitive", yesNo(config.sensitive)]
  ];
};

export const CORE_SYNC_VIEWS: Record<
  | SecretSync.AWSParameterStore
  | SecretSync.AWSSecretsManager
  | SecretSync.GitHub
  | SecretSync.GCPSecretManager
  | SecretSync.AzureKeyVault
  | SecretSync.Vercel,
  SyncView
> = {
  [SecretSync.AWSParameterStore]: {
    Destination: AwsParameterStoreDestination,
    Options: () => <AwsAdvancedOptions destination={SecretSync.AWSParameterStore} />,
    defaults: {},
    destinationReview: (config) => [
      ["Region", regionValue(config.region)],
      ["Path", config.path]
    ],
    optionsReview: (options) => awsOptionsReview(options, "Resource tags")
  },
  [SecretSync.AWSSecretsManager]: {
    Destination: AwsSecretsManagerDestination,
    Options: () => <AwsAdvancedOptions destination={SecretSync.AWSSecretsManager} />,
    defaults: { destinationConfig: { mappingBehavior: "one-to-one" } },
    destinationReview: (config) => [
      ["Region", regionValue(config.region)],
      ["Mapping behavior", config.mappingBehavior === "many-to-one" ? "Many-to-one" : "One-to-one"],
      ...(config.mappingBehavior === "many-to-one"
        ? [["Secret name", config.secretName] as const]
        : [])
    ],
    optionsReview: (options) => awsOptionsReview(options, "Tags")
  },
  [SecretSync.GitHub]: {
    Destination: GitHubDestination,
    defaults: { destinationConfig: { scope: "repository", owner: "", repo: "" } },
    destinationReview: githubReview
  },
  [SecretSync.GCPSecretManager]: {
    Destination: GcpDestination,
    defaults: { destinationConfig: { scope: "global", projectId: "", userReplicaLocationIds: [] } },
    destinationReview: gcpReview
  },
  [SecretSync.AzureKeyVault]: {
    Destination: AzureKeyVaultDestination,
    Options: AzureKeyVaultOptions,
    defaults: {
      destinationConfig: { vaultBaseUrl: "" },
      syncOptions: { disableCertificateImport: false }
    },
    destinationReview: (config) => [["Vault URL", config.vaultBaseUrl]]
  },
  [SecretSync.Vercel]: {
    Destination: VercelDestination,
    defaults: {
      destinationConfig: {
        scope: "project",
        app: "",
        appName: "",
        env: "production",
        branch: "",
        teamId: "",
        sensitive: false
      }
    },
    destinationReview: vercelReview
  }
};
