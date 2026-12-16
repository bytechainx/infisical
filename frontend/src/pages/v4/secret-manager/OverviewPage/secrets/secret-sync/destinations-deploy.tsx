import { useState } from "react";
import { Controller, type FieldValues, useWatch } from "react-hook-form";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger
} from "@infisical/cipher/ui/accordion";
import { Alert } from "@infisical/cipher/ui/alert";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { Stack } from "@infisical/cipher/ui/layout";
import { Select } from "@infisical/cipher/ui/select";
import { Switch } from "@infisical/cipher/ui/switch";

import { HUMANITEC_SYNC_SCOPES } from "@app/helpers/secretSyncs";
import {
  TERRAFORM_CLOUD_SYNC_SCOPES,
  TerraformCloudSyncCategory,
  TerraformCloudSyncScope
} from "@app/hooks/api/appConnections/terraform-cloud/types";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";
import { HumanitecSyncScope } from "@app/hooks/api/secretSyncs/types/humanitec-sync";
import { OctopusDeploySyncScope } from "@app/hooks/api/secretSyncs/types/octopus-deploy-sync";
import { QoveryVariableType } from "@app/hooks/api/secretSyncs/types/qovery-sync";
import {
  SpaceliftConfigType,
  SpaceliftFileMountFormat
} from "@app/hooks/api/secretSyncs/types/spacelift-sync";

import { useV4Adapter } from "../../../../data/adapters";
import {
  ComboField,
  ConnectionField,
  enabledBadge,
  labelFor,
  MultiComboField,
  type ReviewItems,
  SelectField,
  SwitchField,
  SyncField,
  type SyncView,
  TextField,
  useConnectionId,
  useConnectionOptions,
  useSyncForm
} from "./sync-fields";

const TERRAFORM_SCOPES = [
  { value: TerraformCloudSyncScope.VariableSet, label: "变量集" },
  { value: TerraformCloudSyncScope.Workspace, label: "工作区" }
];

const TERRAFORM_CATEGORIES = [
  { value: TerraformCloudSyncCategory.Environment, label: "环境" },
  { value: TerraformCloudSyncCategory.Terraform, label: "Terraform" }
];

function TerraformCloudDestination() {
  const { control, setValue } = useSyncForm();
  const [scope, orgId] = useWatch({
    control,
    name: ["destinationConfig.scope", "destinationConfig.org"]
  }) as [string, string];
  const organizations = useConnectionOptions(
    useV4Adapter("secrets").useTerraformCloudOrganizations
  );
  const selectedOrg = organizations.find((org) => org.id === orgId);
  const resetTargets = () => {
    setValue("destinationConfig.variableSetId", "");
    setValue("destinationConfig.variableSetName", "");
    setValue("destinationConfig.workspaceId", "");
    setValue("destinationConfig.workspaceName", "");
  };
  return (
    <Stack gap={16}>
      <ConnectionField
        onChange={() => {
          setValue("destinationConfig.org", "");
          resetTargets();
        }}
      />
      <ComboField
        name="destinationConfig.org"
        label="组织"
        options={organizations.map((org) => ({ value: org.id, label: org.name }))}
        placeholder="选择组织..."
        onSelect={resetTargets}
      />
      <SelectField
        name="destinationConfig.category"
        label="分类"
        tooltip={
          <Stack gap={8}>
            <span>
              环境变量用于配置 Terraform 的行为，例如凭据。
            </span>
            <span>Terraform 变量是您配置中的输入值。</span>
          </Stack>
        }
        options={TERRAFORM_CATEGORIES}
        placeholder="选择类别..."
        defaultValue={TerraformCloudSyncCategory.Environment}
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
                {Object.values(TERRAFORM_CLOUD_SYNC_SCOPES).map(({ name, description }) => (
                  <span key={name}>
                    {name}: {description}
                  </span>
                ))}
              </Stack>
            }
          >
            <Select
              value={field.value ?? ""}
              onValueChange={(next) => {
                field.onChange(next);
                resetTargets();
              }}
              options={TERRAFORM_SCOPES}
              placeholder="选择范围..."
              invalid={Boolean(error)}
            />
          </SyncField>
        )}
      />
      {scope === TerraformCloudSyncScope.VariableSet && (
        <ComboField
          name="destinationConfig.variableSetId"
          label="变量集"
          options={(selectedOrg?.variableSets ?? []).map((variableSet) => ({
            value: variableSet.id,
            label: variableSet.name,
            meta: variableSet.id
          }))}
          placeholder="选择变量集..."
          disabled={!orgId}
          onSelect={(id) =>
            setValue(
              "destinationConfig.variableSetName",
              selectedOrg?.variableSets.find((variableSet) => variableSet.id === id)?.name ?? ""
            )
          }
        />
      )}
      {scope === TerraformCloudSyncScope.Workspace && (
        <ComboField
          name="destinationConfig.workspaceId"
          label="工作区"
          options={(selectedOrg?.workspaces ?? []).map((workspace) => ({
            value: workspace.id,
            label: workspace.name,
            meta: workspace.id
          }))}
          placeholder="选择工作区..."
          disabled={!orgId}
          onSelect={(id) =>
            setValue(
              "destinationConfig.workspaceName",
              selectedOrg?.workspaces.find((workspace) => workspace.id === id)?.name ?? ""
            )
          }
        />
      )}
    </Stack>
  );
}

const terraformCloudReview = (config: FieldValues): ReviewItems => [
  ["Scope", labelFor(TERRAFORM_SCOPES, config.scope)],
  ["Organization", config.org],
  config.scope === TerraformCloudSyncScope.Workspace
    ? ["Workspace", config.workspaceName]
    : ["Variable set", config.variableSetName],
  ["Category", labelFor(TERRAFORM_CATEGORIES, config.category)]
];

const OCTOPUS_SCOPES = [{ value: OctopusDeploySyncScope.Project, label: "项目" }];

const EMPTY_OCTOPUS_SCOPE_VALUES = {
  environments: [],
  roles: [],
  processes: [],
  actions: [],
  machines: [],
  channels: []
};

const OCTOPUS_SCOPE_FIELDS = [
  { key: "environments", label: "环境", noun: "environments" },
  { key: "roles", label: "目标标签", noun: "target tags" },
  { key: "machines", label: "目标", noun: "targets" },
  { key: "processes", label: "进程", noun: "processes" },
  { key: "actions", label: "部署步骤", noun: "deployment steps" },
  { key: "channels", label: "频道", noun: "channels" }
] as const;

function OctopusDeployDestination() {
  const { control, setValue } = useSyncForm();
  const [connectionId, spaceId, scope, projectId, scopeValues] = useWatch({
    control,
    name: [
      "connection.id",
      "destinationConfig.spaceId",
      "destinationConfig.scope",
      "destinationConfig.projectId",
      "destinationConfig.scopeValues"
    ]
  }) as [string | undefined, string, string, string, Record<string, string[]> | undefined];
  const [openItem, setOpenItem] = useState(
    Object.values(scopeValues ?? {}).some((ids) => ids?.length) ? "advanced" : ""
  );
  const adapter = useV4Adapter("secrets");
  const spaces = useConnectionOptions(adapter.useOctopusDeploySpaces);
  const projects =
    adapter.useOctopusDeployProjects(
      { connectionId: connectionId ?? "", spaceId: spaceId ?? "" },
      { enabled: Boolean(connectionId && spaceId && scope) }
    ).data ?? [];
  const scopeData = adapter.useOctopusDeployScopeValues(
    { connectionId: connectionId ?? "", spaceId: spaceId ?? "", projectId: projectId ?? "" },
    { enabled: Boolean(connectionId && spaceId && projectId && scope) }
  ).data;
  const resetProject = () => {
    setValue("destinationConfig.projectId", "");
    setValue("destinationConfig.projectName", "");
    setValue("destinationConfig.scopeValues", EMPTY_OCTOPUS_SCOPE_VALUES);
  };
  return (
    <Stack gap={16}>
      <ConnectionField
        onChange={() => {
          setValue("destinationConfig.spaceId", "");
          setValue("destinationConfig.spaceName", "");
          resetProject();
        }}
      />
      <ComboField
        name="destinationConfig.spaceId"
        label="空间"
        options={spaces.map((space) => ({ value: space.id, label: space.name, meta: space.slug }))}
        emptyText="未找到任何空间。"
        placeholder="选择一个空间..."
        onSelect={(id) => {
          setValue(
            "destinationConfig.spaceName",
            spaces.find((space) => space.id === id)?.name ?? ""
          );
          resetProject();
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
                resetProject();
              }}
              options={OCTOPUS_SCOPES}
              placeholder="选择范围..."
              invalid={Boolean(error)}
            />
          </SyncField>
        )}
      />
      {scope === OctopusDeploySyncScope.Project && (
        <ComboField
          name="destinationConfig.projectId"
          label="项目"
          options={projects.map((project) => ({
            value: project.id,
            label: project.name,
            meta: project.slug
          }))}
          emptyText="未找到项目。"
          placeholder="选择项目..."
          disabled={!spaceId}
          onSelect={(id) => {
            setValue(
              "destinationConfig.projectName",
              projects.find((project) => project.id === id)?.name ?? ""
            );
            setValue("destinationConfig.scopeValues", EMPTY_OCTOPUS_SCOPE_VALUES);
          }}
        />
      )}
      <Accordion type="single" collapsible value={openItem} onValueChange={setOpenItem}>
        <AccordionItem value="advanced">
          <AccordionTrigger>高级</AccordionTrigger>
          <AccordionContent>
            <Stack gap={16}>
              {OCTOPUS_SCOPE_FIELDS.map(({ key, label, noun }) => (
                <MultiComboField
                  key={key}
                  name={`destinationConfig.scopeValues.${key}`}
                  label={label}
                  options={(scopeData?.[key] ?? []).map((entry) => ({
                    value: entry.id,
                    label: entry.name
                  }))}
                  emptyText={`未找到 ${noun}。`}
                  placeholder={`选择 ${noun}...`}
                  disabled={scope !== OctopusDeploySyncScope.Project || !projectId}
                />
              ))}
            </Stack>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </Stack>
  );
}

function OctopusScopeNames({
  config,
  field
}: {
  config: FieldValues;
  field: (typeof OCTOPUS_SCOPE_FIELDS)[number]["key"];
}) {
  const connectionId = useConnectionId();
  const { data } = useV4Adapter("secrets").useOctopusDeployScopeValues(
    {
      connectionId: connectionId ?? "",
      spaceId: config.spaceId ?? "",
      projectId: config.projectId ?? ""
    },
    { enabled: Boolean(connectionId && config.spaceId && config.projectId) }
  );
  return (config.scopeValues[field] as string[])
    .map((id) => data?.[field].find((entry) => entry.id === id)?.name ?? id)
    .join(", ");
}

const octopusDeployReview = (config: FieldValues): ReviewItems => [
  ["Space", config.spaceName || config.spaceId],
  ["Scope", labelFor(OCTOPUS_SCOPES, config.scope)],
  ["Project", config.projectName || config.projectId],
  ...OCTOPUS_SCOPE_FIELDS.filter(({ key }) => config.scopeValues?.[key]?.length).map(
    ({ key, label }) => {
      const names = <OctopusScopeNames config={config} field={key} />;
      return [label, names] as const;
    }
  )
];

const SPACELIFT_CONFIG_TYPES = [
  { value: SpaceliftConfigType.EnvironmentVariable, label: "环境变量" },
  { value: SpaceliftConfigType.FileMount, label: "文件挂载" }
];

const SPACELIFT_FILE_FORMATS = [
  { value: SpaceliftFileMountFormat.DotEnv, label: ".env 文件" },
  { value: SpaceliftFileMountFormat.SecretPerFile, label: "每个文件一个密钥" }
];

function SpaceliftDestination() {
  const { control, setValue } = useSyncForm();
  const [configType, fileMountFormat] = useWatch({
    control,
    name: ["destinationConfig.configType", "destinationConfig.fileMountFormat"]
  }) as [string, string | undefined];
  const contexts = useConnectionOptions(useV4Adapter("secrets").useSpaceliftContexts);
  return (
    <Stack gap={16}>
      <ConnectionField
        onChange={() => {
          setValue("destinationConfig.contextId", "");
          setValue("destinationConfig.contextName", "");
        }}
      />
      <ComboField
        name="destinationConfig.contextId"
        label="上下文"
        options={contexts.map((context) => ({
          value: context.id,
          label: context.name,
          meta: context.id
        }))}
        placeholder="选择上下文..."
        onSelect={(id) =>
          setValue(
            "destinationConfig.contextName",
            contexts.find((context) => context.id === id)?.name ?? ""
          )
        }
      />
      <Controller
        control={control}
        name="destinationConfig.configType"
        render={({ field, fieldState: { error } }) => (
          <SyncField label="配置类型" error={error?.message}>
            <Select
              value={field.value ?? ""}
              onValueChange={(next) => {
                field.onChange(next);
                if (next === SpaceliftConfigType.FileMount) {
                  setValue("destinationConfig.fileMountFormat", SpaceliftFileMountFormat.DotEnv);
                  return;
                }
                setValue("destinationConfig.mountPath", "");
                setValue("destinationConfig.fileMountFormat", undefined);
              }}
              options={SPACELIFT_CONFIG_TYPES}
              placeholder="选择配置类型..."
              invalid={Boolean(error)}
            />
          </SyncField>
        )}
      />
      {configType === SpaceliftConfigType.FileMount && (
        <>
          <SelectField
            name="destinationConfig.fileMountFormat"
            label="文件格式"
            options={SPACELIFT_FILE_FORMATS}
            placeholder="选择文件格式..."
            defaultValue={SpaceliftFileMountFormat.DotEnv}
          />
          {fileMountFormat === SpaceliftFileMountFormat.SecretPerFile ? (
            <TextField
              name="destinationConfig.mountPath"
              label="目录路径"
              optional
              placeholder="secrets/"
              tooltip={
                <>
                  文件挂载路径为{" "}
                  <code>/mnt/workspace/&lt;directory&gt;/&lt;secret-key&gt;</code>。留空则直接挂载到 <code>/mnt/workspace/</code>.
                </>
              }
            />
          ) : (
            <TextField
              name="destinationConfig.mountPath"
              label="文件路径"
              placeholder="secrets.env"
            />
          )}
        </>
      )}
    </Stack>
  );
}

function SpaceliftOptions() {
  const { control } = useSyncForm();
  const [writeOnly, disableSecretDeletion] = useWatch({
    control,
    name: ["syncOptions.writeOnly", "syncOptions.disableSecretDeletion"]
  }) as [boolean | undefined, boolean | undefined];
  return (
    <Stack gap={16}>
      <SwitchField
        name="syncOptions.writeOnly"
        label="标记为密钥"
        description="密钥值仅对运行和任务可用，无法在 Web 界面或 API 中访问。"
      />
      {writeOnly && !disableSecretDeletion && (
        <Alert tone="warn" title="无法回读密钥值">
          Infisical 无法读取 Spacelift 上下文中的现有值，因此在同步期间会删除任何不在 Infisical 中的密钥。请开启密钥删除保护以保留它们。
        </Alert>
      )}
    </Stack>
  );
}

const spaceliftReview = (config: FieldValues): ReviewItems => {
  const isFileMount = config.configType === SpaceliftConfigType.FileMount;
  const isSecretPerFile = config.fileMountFormat === SpaceliftFileMountFormat.SecretPerFile;
  return [
    ["Context", config.contextName],
    ["Context ID", config.contextId],
    ["Config type", labelFor(SPACELIFT_CONFIG_TYPES, config.configType)],
    ...(isFileMount
      ? [["File format", isSecretPerFile ? "One secret per file" : ".env file"] as const]
      : []),
    ...(isFileMount && config.mountPath
      ? [[isSecretPerFile ? "Directory path" : "File path", config.mountPath] as const]
      : [])
  ];
};

function HumanitecDestination() {
  const { control, setValue } = useSyncForm();
  const [scope, orgId, appId] = useWatch({
    control,
    name: ["destinationConfig.scope", "destinationConfig.org", "destinationConfig.app"]
  }) as [string, string, string];
  const organizations = useConnectionOptions(useV4Adapter("secrets").useHumanitecOrganizations);
  const selectedOrg = organizations.find((org) => org.id === orgId);
  const selectedApp = selectedOrg?.apps?.find((app) => app.id === appId);
  return (
    <Stack gap={16}>
      <ConnectionField
        onChange={() => {
          setValue("destinationConfig.org", "");
          setValue("destinationConfig.app", "");
          setValue("destinationConfig.env", "");
        }}
      />
      <ComboField
        name="destinationConfig.org"
        label="组织"
        options={organizations.map((org) => ({ value: org.id, label: org.name }))}
        placeholder="选择组织..."
        onSelect={() => {
          setValue("destinationConfig.app", "");
          setValue("destinationConfig.env", "");
        }}
      />
      <ComboField
        name="destinationConfig.app"
        label="应用"
        tooltip="该应用必须存在于所选组织中，且该连接的服务账户需要对其拥有写入权限。"
        options={(selectedOrg?.apps ?? []).map((app) => ({
          value: app.id,
          label: app.name,
          meta: app.id
        }))}
        placeholder="选择应用..."
        disabled={!orgId}
        onSelect={() => setValue("destinationConfig.env", "")}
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
                {Object.values(HUMANITEC_SYNC_SCOPES).map(({ name, description }) => (
                  <span key={name}>
                    {name}: {description}
                  </span>
                ))}
              </Stack>
            }
          >
            <Select
              value={field.value ?? ""}
              onValueChange={(next) => {
                field.onChange(next);
                setValue("destinationConfig.env", "");
              }}
              options={Object.values(HumanitecSyncScope).map((value) => ({
                value,
                label: HUMANITEC_SYNC_SCOPES[value].name
              }))}
              placeholder="选择范围..."
              invalid={Boolean(error)}
            />
          </SyncField>
        )}
      />
      {scope === HumanitecSyncScope.Environment && (
        <ComboField
          name="destinationConfig.env"
          label="环境"
          options={(selectedApp?.envs ?? []).map((env) => ({ value: env.id, label: env.name }))}
          placeholder="选择环境..."
          disabled={!appId}
        />
      )}
    </Stack>
  );
}

const humanitecReview = (config: FieldValues): ReviewItems => [
  ["Scope", HUMANITEC_SYNC_SCOPES[config.scope as HumanitecSyncScope]?.name ?? config.scope],
  ["Organization", config.org],
  ["Application", config.app],
  ...(config.scope === HumanitecSyncScope.Environment ? [["Environment", config.env] as const] : [])
];

function NorthflankDestination() {
  const { control, setValue } = useSyncForm();
  const [connectionId, projectId] = useWatch({
    control,
    name: ["connection.id", "destinationConfig.projectId"]
  }) as [string | undefined, string | undefined];
  const adapter = useV4Adapter("secrets");
  const projects = useConnectionOptions(adapter.useNorthflankProjects);
  const secretGroups =
    adapter.useNorthflankSecretGroups(
      { connectionId: connectionId ?? "", projectId: projectId ?? "" },
      { enabled: Boolean(connectionId && projectId) }
    ).data ?? [];
  const resetSecretGroup = () => {
    setValue("destinationConfig.secretGroupId", "");
    setValue("destinationConfig.secretGroupName", "");
  };
  return (
    <Stack gap={16}>
      <ConnectionField
        onChange={() => {
          setValue("destinationConfig.projectId", "");
          setValue("destinationConfig.projectName", "");
          resetSecretGroup();
        }}
      />
      <ComboField
        name="destinationConfig.projectId"
        label="项目"
        tooltip="该项目必须存在于该连接的 Northflank 团队中，且该连接需要拥有访问权限。"
        options={projects.map((project) => ({
          value: project.id,
          label: project.name,
          meta: project.id
        }))}
        placeholder="选择项目..."
        onSelect={(id) => {
          setValue(
            "destinationConfig.projectName",
            projects.find((project) => project.id === id)?.name ?? ""
          );
          resetSecretGroup();
        }}
      />
      <ComboField
        name="destinationConfig.secretGroupId"
        label="密钥组"
        tooltip="密钥组必须存在于所选项目中，且该连接需要拥有访问权限。"
        options={secretGroups.map((group) => ({
          value: group.id,
          label: group.name,
          meta: group.id
        }))}
        placeholder="选择密钥组..."
        disabled={!projectId}
        onSelect={(id) =>
          setValue(
            "destinationConfig.secretGroupName",
            secretGroups.find((group) => group.id === id)?.name ?? ""
          )
        }
      />
    </Stack>
  );
}

const northflankReview = (config: FieldValues): ReviewItems => [
  ["Project", config.projectName || config.projectId],
  ["Secret group", config.secretGroupName || config.secretGroupId]
];

const NO_QOVERY_ENVIRONMENT = "none";

function QoveryDestination() {
  const { control, setValue } = useSyncForm();
  const [connectionId, organizationId, projectId] = useWatch({
    control,
    name: ["connection.id", "destinationConfig.organizationId", "destinationConfig.projectId"]
  }) as [string | undefined, string | undefined, string | undefined];
  const adapter = useV4Adapter("secrets");
  const organizations = useConnectionOptions(adapter.useQoveryOrganizations);
  const projects =
    adapter.useQoveryProjects(
      { connectionId: connectionId ?? "", organizationId: organizationId ?? "" },
      { enabled: Boolean(connectionId && organizationId) }
    ).data ?? [];
  const environments =
    adapter.useQoveryEnvironments(
      { connectionId: connectionId ?? "", projectId: projectId ?? "" },
      { enabled: Boolean(connectionId && projectId) }
    ).data ?? [];
  const resetEnvironment = () => {
    setValue("destinationConfig.environmentId", "");
    setValue("destinationConfig.environmentName", "");
  };
  return (
    <Stack gap={16}>
      <ConnectionField
        onChange={() => {
          setValue("destinationConfig.organizationId", "");
          setValue("destinationConfig.organizationName", "");
          setValue("destinationConfig.projectId", "");
          setValue("destinationConfig.projectName", "");
          resetEnvironment();
          setValue("destinationConfig.variableType", QoveryVariableType.Secret);
        }}
      />
      <ComboField
        name="destinationConfig.organizationId"
        label="组织"
        options={organizations.map((org) => ({ value: org.id, label: org.name }))}
        placeholder="选择组织..."
        onSelect={(id) => {
          setValue(
            "destinationConfig.organizationName",
            organizations.find((org) => org.id === id)?.name ?? ""
          );
          setValue("destinationConfig.projectId", "");
          setValue("destinationConfig.projectName", "");
          resetEnvironment();
        }}
      />
      <ComboField
        name="destinationConfig.projectId"
        label="项目"
        options={projects.map((project) => ({ value: project.id, label: project.name }))}
        placeholder="选择项目..."
        disabled={!organizationId}
        onSelect={(id) => {
          setValue(
            "destinationConfig.projectName",
            projects.find((project) => project.id === id)?.name ?? ""
          );
          resetEnvironment();
        }}
      />
      <Controller
        control={control}
        name="destinationConfig.environmentId"
        render={({ field, fieldState: { error } }) => (
          <SyncField label="环境" optional error={error?.message}>
            <Combobox
              label="环境"
              value={field.value || NO_QOVERY_ENVIRONMENT}
              onValueChange={(id) => {
                const environment = environments.find((entry) => entry.id === id);
                field.onChange(environment?.id ?? "");
                setValue("destinationConfig.environmentName", environment?.name ?? "");
              }}
              options={[
                { value: NO_QOVERY_ENVIRONMENT, label: "无（项目级别）" },
                ...environments.map((environment) => ({
                  value: environment.id,
                  label: environment.name
                }))
              ]}
              placeholder="选择环境..."
              disabled={!connectionId || !projectId}
              invalid={Boolean(error)}
            />
          </SyncField>
        )}
      />
    </Stack>
  );
}

function QoveryOptions() {
  const { control } = useSyncForm();
  return (
    <Controller
      control={control}
      name="destinationConfig.variableType"
      render={({ field }) => (
        <Switch
          ref={field.ref}
          layout="row"
          label="同步为环境变量"
          description="关闭时，值将写入为环境密钥并在 Qovery 中隐藏。"
          checked={field.value === QoveryVariableType.Variable}
          onCheckedChange={(checked) =>
            field.onChange(checked ? QoveryVariableType.Variable : QoveryVariableType.Secret)
          }
        />
      )}
    />
  );
}

const qoveryReview = (config: FieldValues): ReviewItems => [
  ["Organization", config.organizationName],
  ["Project", config.projectName],
  ["Scope", config.environmentId ? `Environment (${config.environmentName})` : "Project"],
  [
    "Variable type",
    config.variableType === QoveryVariableType.Variable
      ? "Environment variable"
      : "Environment secret"
  ]
];

export const DEPLOY_SYNC_VIEWS: Record<
  | SecretSync.TerraformCloud
  | SecretSync.OctopusDeploy
  | SecretSync.Spacelift
  | SecretSync.Humanitec
  | SecretSync.Northflank
  | SecretSync.Qovery,
  SyncView
> = {
  [SecretSync.TerraformCloud]: {
    Destination: TerraformCloudDestination,
    defaults: {
      destinationConfig: {
        org: "",
        scope: TerraformCloudSyncScope.VariableSet,
        category: TerraformCloudSyncCategory.Environment,
        variableSetId: "",
        variableSetName: "",
        workspaceId: "",
        workspaceName: ""
      }
    },
    destinationReview: terraformCloudReview
  },
  [SecretSync.OctopusDeploy]: {
    Destination: OctopusDeployDestination,
    defaults: {
      destinationConfig: {
        spaceId: "",
        spaceName: "",
        scope: OctopusDeploySyncScope.Project,
        projectId: "",
        projectName: "",
        scopeValues: EMPTY_OCTOPUS_SCOPE_VALUES
      }
    },
    destinationReview: octopusDeployReview
  },
  [SecretSync.Spacelift]: {
    Destination: SpaceliftDestination,
    Options: SpaceliftOptions,
    defaults: {
      destinationConfig: {
        contextId: "",
        contextName: "",
        configType: SpaceliftConfigType.EnvironmentVariable,
        mountPath: ""
      },
      syncOptions: { writeOnly: false }
    },
    destinationReview: spaceliftReview,
    optionsReview: (options) => [["Mark as secret", enabledBadge(options.writeOnly)]]
  },
  [SecretSync.Humanitec]: {
    Destination: HumanitecDestination,
    defaults: {
      destinationConfig: { scope: HumanitecSyncScope.Application, org: "", app: "", env: "" }
    },
    destinationReview: humanitecReview
  },
  [SecretSync.Northflank]: {
    Destination: NorthflankDestination,
    defaults: {
      destinationConfig: {
        projectId: "",
        projectName: "",
        secretGroupId: "",
        secretGroupName: ""
      }
    },
    destinationReview: northflankReview
  },
  [SecretSync.Qovery]: {
    Destination: QoveryDestination,
    Options: QoveryOptions,
    defaults: {
      destinationConfig: {
        organizationId: "",
        organizationName: "",
        projectId: "",
        projectName: "",
        environmentId: "",
        environmentName: "",
        variableType: QoveryVariableType.Secret
      }
    },
    destinationReview: qoveryReview
  }
};
