import { useEffect, useRef, useState } from "react";
import {
  Controller,
  type FieldValues,
  FormProvider,
  useForm,
  useFormContext,
  useWatch
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useDiscardChangesGuard } from "@infisical/cipher/hooks/use-discard-changes-guard";
import { TilePicker } from "@infisical/cipher/patterns/tile-picker";
import { Alert } from "@infisical/cipher/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  DiscardChangesAlertDialog
} from "@infisical/cipher/ui/alert-dialog";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { DataTable } from "@infisical/cipher/ui/data-table";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { FieldError } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { Loader } from "@infisical/cipher/ui/loader";
import { MultiStep, type MultiStepStep } from "@infisical/cipher/ui/multi-step";
import { RadioGroup, RadioGroupItem } from "@infisical/cipher/ui/radio-group";
import { Switch } from "@infisical/cipher/ui/switch";
import { SmallText } from "@infisical/cipher/ui/text";
import slugify from "@sindresorhus/slugify";
import { ArrowRightIcon } from "lucide-react";

import { EnterpriseSecretSyncsUpgradeIntent } from "@app/components/license/UpgradeGate/upgrade-intents";
import {
  getSecretSyncDestinationConfig,
  SecretSyncFormSchema
} from "@app/components/secret-syncs/forms/schemas";
import {
  ProjectPermissionSecretSyncActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import {
  POPULAR_SECRET_SYNCS,
  SECRET_SYNC_CONNECTION_MAP,
  SECRET_SYNC_INITIAL_SYNC_BEHAVIOR_MAP,
  SECRET_SYNC_MAP
} from "@app/helpers/secretSyncs";
import type { TChannelForm } from "@app/hooks/api/alerts/types";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { SecretSync, SecretSyncInitialSyncBehavior } from "@app/hooks/api/secretSyncs/enums";
import type { TSecretSync } from "@app/hooks/api/secretSyncs/types";
import { getSecretSyncDestinationColValues } from "@app/pages/secret-manager/IntegrationsListPage/components/SecretSyncsTab/SecretSyncTable/helpers";
import { ProviderIcon } from "@app/pages/v4/components/provider-icon";
import { ProviderLabel } from "@app/pages/v4/components/provider-label";

import { useProjectPermission } from "../../../../access/permissions";
import { useAlertMembers } from "../../../../cert-manager/SettingsPage/alert-members";
import { useV4Adapter } from "../../../../data/adapters";
import { useV4Session } from "../../../../data/session/contract";
import { useUpgradeGate } from "../../../../license";
import { initialSyncCopy } from "../../../IntegrationsPage/secret-syncs/model";
import type { FlowFeedback, FlowScope } from "../flows";
import { ProviderLogo } from "../flows/provider-logo";
import {
  ReviewSection,
  RotationField as SyncField,
  TextField
} from "../flows/secret-rotation/fields";
import { useCreateBlock } from "../row-actions/permissions";
import type { RowActionTone } from "../row-actions/types";
import {
  buildProjectAdminsChannel,
  canManageFailureAlert,
  FAILURE_ALERT_FIELDS,
  failureAlertReviewItems
} from "./failure-alert";
import { FailureAlertFields } from "./failure-alert-fields";
import {
  enabledBadge,
  RecursiveConflictsAlert,
  SyncConnections,
  useSourceConflicts,
  useSyncOption
} from "./sync-fields";
import { IMPORT_CAPABLE_SYNCS, type LocalSecretSync, type LocalSyncConnection } from "./sync-model";
import { SYNC_VIEWS } from "./sync-views";

import flowStyles from "../flows/flows.module.css";
import styles from "./secret-sync.module.css";

type SyncEnvironment = { slug: string; id: string; name: string };

const DOCS = "https://infisical.com/docs/integrations/secret-syncs";

const formTabs = (destination: SecretSync, destinationName: string) => [
  {
    name: "Source",
    key: "source",
    title: "源密钥",
    rightDescription: "The environment and path set which secrets this sync pushes.",
    fields:
      destination === SecretSync.AzureEntraIdScim
        ? ["secretPath", "environment", "syncOptions"]
        : ["secretPath", "environment", "includeAllSubFolders"]
  },
  {
    name: "Destination",
    key: "destination",
    title: `连接到 ${destinationName}`,
    rightDescription: `Where in ${destinationName} Infisical writes secrets.`,
    fields: ["connection", "destinationConfig"]
  },
  {
    name: "Initial sync",
    key: "initialSync",
    title: "初始同步行为",
    rightDescription: "Applies to the first run only. Later runs follow your sync options.",
    fields: ["syncOptions"]
  },
  {
    name: "Sync options",
    key: "options",
    title: "同步选项",
    rightDescription: "These apply on every run.",
    fields: ["syncOptions"]
  },
  {
    name: "Details",
    key: "details",
    title: "同步详情",
    rightDescription: "The description shows as a tooltip in the sync list.",
    fields: ["name", "description"]
  },
  {
    name: "Alerts",
    key: "alerts",
    title: "失败告警",
    rightDescription: "You can change this alert later from the sync's page.",
    fields: FAILURE_ALERT_FIELDS
  },
  {
    name: "Review",
    key: "review",
    title: "检查并创建",
    rightDescription: "You can edit these settings later.",
    fields: [] as string[]
  }
];

export const SYNC_DRAFT_STORAGE_KEY = "v4-secret-sync-draft";

const canImport = (destination: SecretSync) => IMPORT_CAPABLE_SYNCS.includes(destination);

const nameOf = (destination: SecretSync) => SECRET_SYNC_MAP[destination].name;

function ProviderPicker({ onSelect }: { onSelect: (destination: SecretSync) => void }) {
  const { organization } = useV4Session();
  const adapter = useV4Adapter("secrets");
  const plan = adapter.useOverviewPlan(organization.id).data;
  const { data: syncOptions, isPending, error, refetch } = adapter.useSecretSyncOptions();
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();
  const choose = (destination: SecretSync) => {
    const isEnterprise = syncOptions?.some(
      (option) => option.destination === destination && option.enterprise
    );
    if (isEnterprise && plan && !plan.enterpriseSecretSyncs) {
      openUpgradeGate({
        intent: EnterpriseSecretSyncsUpgradeIntent,
        paywallKey: "secret-manager.secret-sync-provider"
      });
      return;
    }
    onSelect(destination);
  };
  if (isPending) return <Loader label="正在加载提供程序" />;
  if (error)
    return (
      <EmptyState
        ghost={false}
        size="sm"
        media="bare"
        icon="alert"
        title="无法加载提供商"
        actions={
          <Button variant="outline" onClick={() => refetch()}>
            重试
          </Button>
        }
      />
    );
  const items = (syncOptions ?? [])
    .map((option) => option.destination)
    .filter((destination) => SECRET_SYNC_MAP[destination])
    .sort((first, second) => nameOf(first).localeCompare(nameOf(second)))
    .map((destination) => {
      const { name, image, category, aliases } = SECRET_SYNC_MAP[destination];
      return {
        value: destination,
        title: name,
        eyebrow: category,
        ...(image
          ? { media: <ProviderIcon icon={image} alt="" size="fill" /> }
          : { icon: "globe" as const }),
        popular: POPULAR_SECRET_SYNCS.includes(destination),
        keywords: [destination, ...(aliases ?? [])]
      };
    });
  return (
    <>
      <TilePicker
        items={items}
        mediaStyle="logo"
        onSelect={(destination) => choose(destination as SecretSync)}
        searchLabel="Search secret sync providers"
        searchPlaceholder="搜索提供方，例如 AWS、Vercel、GitHub Actions、Vault..."
        allLabel="All providers"
        noun="providers"
      />
      {upgradeGate}
    </>
  );
}

const useSyncValues = () => useWatch() as FieldValues;
const useSyncFormContext = () => useFormContext<FieldValues>();

function IncludeSubfoldersSwitch({
  checked,
  onChange,
  supportsFolderStructure
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  supportsFolderStructure: boolean;
}) {
  const { setValue } = useSyncFormContext();
  return (
    <Switch
      layout="row"
      label="包含所有子文件夹中的密钥"
      description={
        supportsFolderStructure
          ? "包含所有嵌套文件夹。您可以在下一步选择如何将文件夹映射到目标位置。"
          : "包含所有嵌套文件夹。密钥名称在所有文件夹中必须唯一。"
      }
      checked={checked}
      onCheckedChange={(next) => {
        onChange(next);
        if (!next && supportsFolderStructure)
          setValue("syncOptions.preserveFolderStructure", false);
        if (next)
          setValue(
            "syncOptions.initialSyncBehavior",
            SecretSyncInitialSyncBehavior.OverwriteDestination
          );
      }}
    />
  );
}

export function SourceFields({
  environments,
  conflicts
}: {
  environments: SyncEnvironment[];
  conflicts: { key: string; paths: string[] }[];
}) {
  const { destination, includeAllSubFolders } = useSyncValues();
  const Source = SYNC_VIEWS[destination as SecretSync]?.Source;
  const supportsFolderStructure = Boolean(
    useSyncOption(destination)?.supportsPreserveFolderStructure
  );
  return (
    <Stack gap={16}>
      <Controller
        name="environment"
        render={({ field, fieldState: { error } }) => (
          <SyncField label="环境" error={error?.message}>
            <Combobox
              label="环境"
              value={field.value?.slug ?? ""}
              onValueChange={(slug) =>
                field.onChange(environments.find((environment) => environment.slug === slug))
              }
              options={environments.map((environment) => ({
                value: environment.slug,
                label: environment.name
              }))}
              placeholder="选择环境..."
              invalid={Boolean(error)}
            />
          </SyncField>
        )}
      />
      <TextField name="secretPath" label="密钥路径" placeholder="/" />
      {Source ? (
        <Source />
      ) : (
        <Controller
          name="includeAllSubFolders"
          render={({ field }) => (
            <Stack gap={12}>
              <IncludeSubfoldersSwitch
                checked={Boolean(field.value)}
                onChange={field.onChange}
                supportsFolderStructure={supportsFolderStructure}
              />
              {Boolean(field.value) && canImport(destination) && (
                <Alert tone="warn" title="初始同步已设置为覆盖目标">
                  包含子文件夹的同步无法将密钥从目标导入 Infisical，因为没有单一的目标文件夹可供导入。
                </Alert>
              )}
              {Boolean(includeAllSubFolders) &&
                conflicts.length > 0 &&
                (supportsFolderStructure ? (
                  <RecursiveConflictsAlert
                    conflicts={conflicts}
                    tone="warn"
                    description="在目标设置中开启“保留文件夹结构”以使每个密钥保持在各自路径下，或重命名、移动每对冲突密钥中的一个。"
                  />
                ) : (
                  <RecursiveConflictsAlert
                    conflicts={conflicts}
                    description="此目标以单一扁平列表存储密钥，因此每个名称只能使用一次。请重命名或移动每对重复项中的一个密钥，或将同步指向更具体的密钥路径。"
                  />
                ))}
            </Stack>
          )}
        />
      )}
    </Stack>
  );
}

type SyncState = "unchanged" | "updated" | "added" | "imported" | "removed" | "absent";
type ExampleRow = { key: string; infisical: SyncState; destination: SyncState };
type Variant = "overwrite" | "prioritize-infisical" | "prioritize-destination";

const STATE_LABEL: Record<SyncState, string> = {
  unchanged: "Unchanged",
  updated: "Updated",
  added: "Added",
  imported: "Imported",
  removed: "Removed",
  absent: "Not present"
};
const EXAMPLE: Record<Variant, ExampleRow[]> = {
  overwrite: [
    { key: "API_KEY", infisical: "unchanged", destination: "updated" },
    { key: "DB_URL", infisical: "unchanged", destination: "added" },
    { key: "LEGACY_TOKEN", infisical: "absent", destination: "removed" },
    { key: "SENTRY_DSN", infisical: "unchanged", destination: "unchanged" }
  ],
  "prioritize-infisical": [
    { key: "API_KEY", infisical: "unchanged", destination: "updated" },
    { key: "DB_URL", infisical: "unchanged", destination: "added" },
    { key: "LEGACY_TOKEN", infisical: "imported", destination: "unchanged" },
    { key: "SENTRY_DSN", infisical: "unchanged", destination: "unchanged" }
  ],
  "prioritize-destination": [
    { key: "API_KEY", infisical: "updated", destination: "unchanged" },
    { key: "DB_URL", infisical: "unchanged", destination: "added" },
    { key: "LEGACY_TOKEN", infisical: "imported", destination: "unchanged" },
    { key: "SENTRY_DSN", infisical: "unchanged", destination: "unchanged" }
  ]
};

const variantOf = (behavior: string): Variant => {
  if (behavior === SecretSyncInitialSyncBehavior.OverwriteDestination) return "overwrite";
  if (behavior === SecretSyncInitialSyncBehavior.ImportPrioritizeSource)
    return "prioritize-infisical";
  return "prioritize-destination";
};

function DiagramColumn({ label, rows }: { label: string; rows: { name: string }[] }) {
  return (
    <div className={styles.diagramColumn}>
      <span className={flowStyles.eyebrow}>{label}</span>
      {rows.map((row) => (
        <div key={row.name} className={styles.diagramRow}>
          <span>{row.name}</span>
        </div>
      ))}
    </div>
  );
}

const STATE_WIDTH = 120;
const isUnchanged = (row: ExampleRow) =>
  row.infisical === "unchanged" && row.destination === "unchanged";

const stateCell = (state: SyncState) =>
  state === "unchanged" ? (
    <span className={styles.unchangedMark}>
      <Icon name="check" size="var(--cipher-size-icon-small)" />
      <span className={flowStyles.srOnly}>{STATE_LABEL.unchanged}</span>
    </span>
  ) : (
    <span className={styles.syncState} data-state={state}>
      {STATE_LABEL[state]}
    </span>
  );

function InitialSyncExample({
  rows,
  title,
  destinationName
}: {
  rows: ExampleRow[];
  title: string;
  destinationName: string;
}) {
  return (
    <Card variant="framed" size="sm" flush title={<span title={title}>{title}</span>}>
      <DataTable
        label="首次同步对每个密钥执行的操作"
        rows={[...rows].sort((a, b) => Number(isUnchanged(a)) - Number(isUnchanged(b)))}
        getRowId={(row) => row.key}
        empty="Neither side has secrets yet"
        rowLabel={(row) => row.key}
        columns={[
          {
            id: "key",
            header: "密钥",
            primary: true,
            mono: true,
            grow: true,
            render: (row) => <span title={row.key}>{row.key}</span>
          },
          {
            id: "infisical",
            header: "Infisical",
            width: STATE_WIDTH,
            render: (row) => stateCell(row.infisical)
          },
          {
            id: "destination",
            header: destinationName,
            width: STATE_WIDTH,
            render: (row) => stateCell(row.destination)
          }
        ]}
      />
    </Card>
  );
}

const BEHAVIOR_ORDER = [
  SecretSyncInitialSyncBehavior.OverwriteDestination,
  SecretSyncInitialSyncBehavior.ImportPrioritizeSource,
  SecretSyncInitialSyncBehavior.ImportPrioritizeDestination
];

const isVercelSensitive = (values: FieldValues) =>
  values.destination === SecretSync.Vercel && Boolean(values.destinationConfig?.sensitive);

function InitialSyncAlerts({
  onGoToInitialSync,
  onGoToOptions
}: {
  onGoToInitialSync?: () => void;
  onGoToOptions?: () => void;
}) {
  const values = useSyncValues();
  const { syncOptions } = values;
  if (
    isVercelSensitive(values) ||
    syncOptions?.initialSyncBehavior !== SecretSyncInitialSyncBehavior.OverwriteDestination ||
    syncOptions?.disableSecretDeletion ||
    syncOptions?.keySchema
  )
    return null;
  const remedy = (text: string, onClick?: () => void) =>
    onClick ? (
      <Button type="button" variant="link" size="xs" onClick={onClick}>
        {text}
      </Button>
    ) : (
      text
    );
  return (
    <Alert tone="warn" title="外部密钥将被删除">
      位于以下位置的任意内容 {nameOf(values.destination)} 不在 Infisical 中的内容将被移除。如需保留，{" "}
      {remedy("import from provider", onGoToInitialSync)},{" "}
      {remedy("customize key names", onGoToOptions)}，或{" "}
      {remedy("prevent secret deletion", onGoToOptions)}.
    </Alert>
  );
}

export function InitialSyncFields() {
  const values = useSyncValues();
  const destination = values.destination as SecretSync;
  const destinationName = nameOf(destination);
  const vercelSensitive = isVercelSensitive(values);
  const includeAllSubFolders = Boolean(values.includeAllSubFolders);
  const importable = canImport(destination);
  const current = values.syncOptions?.initialSyncBehavior;
  const keys =
    importable && !vercelSensitive && !includeAllSubFolders
      ? BEHAVIOR_ORDER
      : [SecretSyncInitialSyncBehavior.OverwriteDestination];
  return (
    <Stack gap={16}>
      {includeAllSubFolders && importable && (
        <Alert tone="info" title="包含子文件夹时不支持导入密钥">
          包含子文件夹时，无法确定单一的导入目标文件夹。请在“源”步骤中关闭子文件夹选项后再执行导入。
        </Alert>
      )}
      {!vercelSensitive && !includeAllSubFolders && !importable && (
        <Alert tone="warn" title="不支持导入密钥">
          {destinationName} 仅支持覆盖。
          {!values.syncOptions?.disableSecretDeletion &&
            !values.syncOptions?.keySchema &&
            "不在 Infisical 中的密钥将被移除。请添加密钥架构或禁止删除密钥以保留它们。"}
        </Alert>
      )}
      {vercelSensitive && (
        <Alert tone="warn" title="仅覆盖">
          Vercel 无法回读敏感密钥，因此 Infisical 必须覆盖目标位置。
        </Alert>
      )}
      {destination === SecretSync.Vercel &&
        !vercelSensitive &&
        current !== SecretSyncInitialSyncBehavior.OverwriteDestination && (
          <Alert tone="warn" title="团队级同步的受限导入">
            仅导入作用域与本次同步目标（环境、项目以及“应用到所有自定义环境”）完全匹配的共享环境变量。作用域更广或按环境分开的变量不会被导入。
          </Alert>
        )}
      <Controller
        name="syncOptions.initialSyncBehavior"
        render={({ field, fieldState: { error } }) => (
          <Stack gap={16}>
            <RadioGroup
              value={field.value}
              onValueChange={field.onChange}
              className={styles.choiceGroup}
              aria-label="初始同步行为"
            >
              {keys.map((key) => {
                const { title, description } = initialSyncCopy(key, destinationName);
                const id = `initial-sync-${key}`;
                return (
                  <label
                    key={key}
                    htmlFor={id}
                    className={styles.choice}
                    data-checked={field.value === key || undefined}
                  >
                    <span className={styles.choiceText}>
                      <span className={styles.choiceTitle}>{title}</span>
                      <span className={styles.choiceDescription}>{description}</span>
                    </span>
                    <RadioGroupItem
                      value={key}
                      id={id}
                      aria-invalid={Boolean(error) || undefined}
                    />
                  </label>
                );
              })}
            </RadioGroup>
            {field.value && (
              <Stack gap={8}>
                <span className={flowStyles.eyebrow}>示例</span>
                <InitialSyncExample
                  rows={EXAMPLE[variantOf(field.value)]}
                  title={initialSyncCopy(field.value, destinationName).title}
                  destinationName={destinationName}
                />
              </Stack>
            )}
            {error?.message && <FieldError>{error.message}</FieldError>}
          </Stack>
        )}
      />
    </Stack>
  );
}

const SAMPLE_KEY = "API_KEY";

function KeySchemaField({ destinationName }: { destinationName: string }) {
  const { setValue, getValues, formState } = useSyncFormContext();
  const hasError = Boolean(
    (formState.errors.syncOptions as Record<string, unknown> | undefined)?.keySchema
  );
  const [enabled, setEnabled] = useState(Boolean(getValues("syncOptions.keySchema")));
  const preview = (schema?: string) =>
    (schema || SAMPLE_KEY)
      .replaceAll("{{secretKey}}", SAMPLE_KEY)
      .replaceAll("{{environment}}", "prod") || SAMPLE_KEY;
  return (
    <Stack gap={16}>
      <Switch
        layout="row"
        label="自定义密钥名称"
        description={`前缀或后缀用于标记 Infisical 在 ${destinationName} 中管理的键。其他键将保持不变。`}
        checked={enabled || hasError}
        onCheckedChange={(checked) => {
          setEnabled(checked);
          if (!checked)
            setValue("syncOptions.keySchema", undefined, {
              shouldValidate: true,
              shouldDirty: true
            });
        }}
      />
      {(enabled || hasError) && (
        <Controller
          name="syncOptions.keySchema"
          render={({ field, fieldState: { error } }) => (
            <Stack gap={12}>
              <SyncField
                label="键模式"
                help={
                  <DocumentationLink href={`${DOCS}/overview#key-schemas`} subject="key schemas" />
                }
                error={error?.message}
                description={
                  <>
                    使用 <code>{"{{secretKey}}"}</code> 作为占位符，并可选择{" "}
                    <code>{"{{environment}}"}</code>.
                  </>
                }
              >
                <Input
                  ref={field.ref}
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  placeholder="INFISICAL_{{secretKey}}"
                  mono
                  autoComplete="off"
                />
              </SyncField>
              <div className={styles.keyPreview} aria-hidden="true">
                <DiagramColumn label="Infisical" rows={[{ name: SAMPLE_KEY }]} />
                <span className={styles.keyPreviewArrow}>
                  <Icon icon={ArrowRightIcon} size="var(--cipher-size-icon-xs)" />
                </span>
                <DiagramColumn label={destinationName} rows={[{ name: preview(field.value) }]} />
              </div>
            </Stack>
          )}
        />
      )}
    </Stack>
  );
}

export function OptionsFields() {
  const { destination } = useSyncValues();
  const destinationName = nameOf(destination);
  const [confirmAllowDeletion, setConfirmAllowDeletion] = useState<(value: boolean) => void>();
  const Extra = SYNC_VIEWS[destination as SecretSync]?.Options;
  const support = useSyncOption(destination);
  return (
    <Stack gap={16}>
      {support?.supportsDisableSecretDeletion !== false && (
        <Controller
          name="syncOptions.disableSecretDeletion"
          render={({ field }) => (
            <Switch
              ref={field.ref}
              layout="row"
              label="防止删除密钥"
              description={`Infisical 会在 ${destinationName} 中新增和更新密钥，但绝不会删除它们。`}
              checked={Boolean(field.value)}
              onCheckedChange={(checked) => {
                if (checked) field.onChange(true);
                else setConfirmAllowDeletion(() => field.onChange);
              }}
            />
          )}
        />
      )}
      <Controller
        name="isAutoSyncEnabled"
        render={({ field }) => (
          <Switch
            ref={field.ref}
            layout="row"
            label="变更时自动同步"
            checked={Boolean(field.value)}
            onCheckedChange={field.onChange}
          />
        )}
      />
      {support?.supportsKeySchema !== false && <KeySchemaField destinationName={destinationName} />}
      {Extra && <Extra />}
      <AlertDialog
        open={Boolean(confirmAllowDeletion)}
        onOpenChange={(open) => !open && setConfirmAllowDeletion(undefined)}
      >
        <AlertDialogContent icon="alert">
          <AlertDialogHeader>
            <AlertDialogTitle>允许删除密钥</AlertDialogTitle>
            <AlertDialogDescription>
              随后，该同步即可删除以下目标中的密钥： {destinationName} 不受 Infisical 管理的。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>保持保护开启</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                confirmAllowDeletion?.(false);
                setConfirmAllowDeletion(undefined);
              }}
            >
              允许删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Stack>
  );
}

const suggestedNameOf = (values: FieldValues) => {
  const destination = values.destination as SecretSync;
  const config = getSecretSyncDestinationConfig(destination, values.destinationConfig);
  let label = "";
  if (config) {
    try {
      label = getSecretSyncDestinationColValues({
        destination,
        destinationConfig: config,
        connection: values.connection
      } as TSecretSync).primaryText;
    } catch {
      label = "";
    }
  }
  const environmentSlug = values.environment?.slug
    ? slugify(values.environment.slug, { lowercase: true, decamelize: false })
    : "";
  const prefix = slugify(`${nameOf(destination)} ${label}`, { lowercase: true, decamelize: false })
    .slice(0, environmentSlug ? Math.max(0, 63 - environmentSlug.length) : 64)
    .replace(/-+$/, "");
  return [prefix, environmentSlug].filter(Boolean).join("-");
};

export function DetailsFields() {
  const { setValue, getValues } = useSyncFormContext();
  const suggested = suggestedNameOf(getValues());
  return (
    <Stack gap={16}>
      <Controller
        name="name"
        render={({ field, fieldState: { error } }) => (
          <SyncField
            label="名称"
            error={error?.message}
            description={
              <>
                必须符合 slug 格式要求。{" "}
                {suggested && !field.value && (
                  <Button
                    type="button"
                    variant="link"
                    size="xs"
                    onClick={() =>
                      setValue("name", suggested, { shouldValidate: true, shouldDirty: true })
                    }
                  >
                    使用 {suggested}
                  </Button>
                )}
              </>
            }
          >
            <Input
              ref={field.ref}
              value={field.value ?? ""}
              onChange={field.onChange}
              onBlur={field.onBlur}
              placeholder={suggested}
              autoFocus
              autoComplete="off"
            />
          </SyncField>
        )}
      />
      <TextField
        name="description"
        label="描述"
        optional
        placeholder="描述此同步的用途..."
        multiline
        rows={4}
      />
    </Stack>
  );
}

function ReviewFields({
  duplicateProject,
  projectId,
  canManageAlert
}: {
  duplicateProject?: string;
  projectId: string;
  canManageAlert: boolean;
}) {
  const values = useSyncValues();
  const members = useAlertMembers(projectId);
  const destination = values.destination as SecretSync;
  const view = SYNC_VIEWS[destination];
  const options = values.syncOptions ?? {};
  return (
    <Stack gap={24}>
      <ReviewSection
        label="来源"
        items={[
          ["Environment", values.environment?.name],
          ["Secret path", values.secretPath]
        ]}
      />
      <Stack gap={12}>
        {duplicateProject !== undefined && (
          <Alert tone="warn" title="检测到重复的目标位置">
            <Stack gap={8}>
              <span>
                您组织中的另一个密钥同步已配置了相同的目标位置。这可能会导致冲突或意外行为。
              </span>
              <span>
                在项目中发现重复项 <code>{duplicateProject}</code>.
              </span>
            </Stack>
          </Alert>
        )}
        <ReviewSection
          label="目标"
          items={[
            ["Service", <ProviderLabel key="service" kind="secret-sync" value={destination} />],
            ["Connection", values.connection?.name],
            ...(view?.destinationReview(values.destinationConfig ?? {}) ?? [])
          ]}
        />
      </Stack>
      <ReviewSection
        label="同步选项"
        items={[
          ["Auto-sync", enabledBadge(values.isAutoSyncEnabled)],
          [
            "Initial sync behavior",
            options.initialSyncBehavior &&
              SECRET_SYNC_INITIAL_SYNC_BEHAVIOR_MAP[
                options.initialSyncBehavior as SecretSyncInitialSyncBehavior
              ](nameOf(destination)).name
          ],
          ["Key schema", options.keySchema],
          ...(view?.optionsReview?.(options) ?? []),
          ["Include all subfolders", enabledBadge(values.includeAllSubFolders)],
          ["Secret deletion protection", enabledBadge(options.disableSecretDeletion)]
        ]}
      />
      <ReviewSection
        label="详情"
        items={[
          ["Name", values.name],
          ["Description", values.description]
        ]}
      />
      <ReviewSection
        label="失败告警"
        items={failureAlertReviewItems({
          enabled: Boolean(values.isFailureAlertEnabled),
          channels: values.channels ?? [],
          canManage: canManageAlert,
          members
        })}
      />
    </Stack>
  );
}

const createSyncResolver = zodResolver(SecretSyncFormSchema());

const mergeDefaults = (base: FieldValues, extra: FieldValues): FieldValues => ({
  ...base,
  ...extra,
  destinationConfig: { ...base.destinationConfig, ...extra.destinationConfig },
  syncOptions: { ...base.syncOptions, ...extra.syncOptions }
});

const sameConfig = (destination: SecretSync, first: unknown, second: unknown) =>
  JSON.stringify(getSecretSyncDestinationConfig(destination, first) ?? null) ===
  JSON.stringify(getSecretSyncDestinationConfig(destination, second) ?? null);

export function CreateSecretSyncSheet({
  open,
  onOpenChange,
  scope,
  initial,
  syncs,
  onCreate,
  onToast,
  destination: requestedDestination,
  draft,
  returnTo
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  scope: FlowScope;
  initial?: { environment: string; path: string };
  syncs: readonly LocalSecretSync[];
  onCreate: (
    sync: LocalSecretSync,
    feedback: FlowFeedback,
    failureAlertChannels?: TChannelForm[]
  ) => void;
  onToast: (tone: RowActionTone, feedback: FlowFeedback) => void;
  destination?: SecretSync;
  draft?: FieldValues;
  returnTo?: string;
}) {
  const environments: SyncEnvironment[] = scope.environments.map((environment) => ({
    slug: environment.value,
    id: environment.value,
    name: environment.label
  }));
  const [destination, setDestination] = useState<SecretSync | null>(null);
  const [step, setStep] = useState(0);
  const [discardTarget, setDiscardTarget] = useState<"close" | "provider">("close");
  const [confirming, setConfirming] = useState(false);
  const closing = useRef(false);
  const [addedConnections, setAddedConnections] = useState<LocalSyncConnection[]>([]);
  const connectionApp = destination ? SECRET_SYNC_CONNECTION_MAP[destination] : AppConnection.AWS;
  const loadedConnections = useV4Adapter("secrets").useSyncConnections(
    connectionApp,
    scope.project,
    {
      enabled: Boolean(destination)
    }
  ).data;
  const connections = [
    ...(loadedConnections ?? []).map((connection) => ({
      id: connection.id,
      name: connection.name,
      app: connectionApp
    })),
    ...addedConnections
  ];
  const { permission } = useProjectPermission(scope.project);
  const alertScopeOf = (formValues: FieldValues) => ({
    environment: formValues.environment?.slug,
    secretPath: formValues.secretPath,
    connectionId: formValues.connection?.id
  });
  const form = useForm<FieldValues>({
    resolver: (formValues, context, options) =>
      createSyncResolver(
        canManageFailureAlert(permission, alertScopeOf(formValues))
          ? formValues
          : { ...formValues, isFailureAlertEnabled: false },
        context,
        options
      ),
    mode: "onChange",
    reValidateMode: "onChange"
  });
  const values = useWatch({ control: form.control }) as FieldValues;
  const { isDirty } = form.formState;

  const destinationName = destination ? nameOf(destination) : "";
  const tabs = destination ? formTabs(destination, destinationName) : [];
  const createBlock = useCreateBlock(
    scope.project,
    ProjectPermissionSub.SecretSyncs,
    ProjectPermissionSecretSyncActions.Create,
    values.environment?.slug ? [values.environment.slug] : environments.map((entry) => entry.slug),
    values.secretPath ?? initial?.path ?? "/",
    "create secret syncs here"
  );
  const conflicts = useSourceConflicts(scope.project, values);
  const supportsFolderStructure = Boolean(
    useSyncOption(destination ?? undefined)?.supportsPreserveFolderStructure
  );
  const canManageAlert = canManageFailureAlert(permission, alertScopeOf(values));
  const duplicate =
    destination && values.connection?.id
      ? syncs.find(
          (sync) =>
            sync.destination === destination &&
            sync.connectionId === values.connection.id &&
            sync.destinationConfig &&
            sameConfig(destination, sync.destinationConfig, values.destinationConfig)
        )
      : undefined;

  const select = (next: SecretSync) => {
    const environment =
      environments.find((entry) => entry.slug === initial?.environment) ?? environments[0];
    form.reset(
      mergeDefaults(
        {
          destination: next,
          isAutoSyncEnabled: true,
          isFailureAlertEnabled: true,
          channels: [buildProjectAdminsChannel(scope.project)],
          environment,
          secretPath: initial?.path ?? "/",
          syncOptions: {
            initialSyncBehavior: canImport(next)
              ? SecretSyncInitialSyncBehavior.ImportPrioritizeSource
              : SecretSyncInitialSyncBehavior.OverwriteDestination,
            disableSecretDeletion: true
          }
        },
        SYNC_VIEWS[next]?.defaults ?? {}
      )
    );
    setStep(0);
    setDestination(next);
  };
  useEffect(() => {
    if (open && requestedDestination && SYNC_VIEWS[requestedDestination])
      select(requestedDestination);
  }, [open, requestedDestination]);
  useEffect(() => {
    if (!open || !draft?.destination || !SYNC_VIEWS[draft.destination as SecretSync]) return;
    const next = draft.destination as SecretSync;
    if (draft.connection)
      setAddedConnections((list) => [
        ...list,
        { ...draft.connection, app: SECRET_SYNC_CONNECTION_MAP[next] }
      ]);
    form.reset(
      {
        isFailureAlertEnabled: true,
        ...draft,
        channels: [buildProjectAdminsChannel(scope.project)]
      },
      { keepDefaultValues: false }
    );
    setDestination(next);
    setStep(1);
  }, [open, draft]);
  const close = () => {
    setDestination(null);
    setStep(0);
    setConfirming(false);
    onOpenChange(false);
  };
  const { requestDiscard, discardDialogProps } = useDiscardChangesGuard({
    isDirty: Boolean(destination) && isDirty,
    onDiscard: () => {
      if (discardTarget === "close") close();
      else setDestination(null);
    }
  });
  const request = (target: "close" | "provider") => {
    if (destination && isDirty) {
      setDiscardTarget(target);
      requestDiscard();
      return;
    }
    if (target === "close") close();
    else setDestination(null);
  };
  const isStepValid = (index: number) => form.trigger(tabs[index].fields);
  const submit = (data: FieldValues) => {
    setConfirming(false);
    if (!destination) return;
    if (syncs.some((sync) => sync.project === scope.project && sync.name === data.name)) {
      onToast("bad", {
        title: "创建密钥同步失败",
        description: `此项目中已存在名为“${data.name}”的密钥同步。`
      });
      return;
    }
    const environment = data.environment as SyncEnvironment;
    onCreate(
      {
        id: `${scope.project}:${environment.slug}:${data.secretPath}:sync:${data.name}`,
        name: data.name,
        description: data.description || undefined,
        destination,
        project: scope.project,
        environment: environment.slug,
        path: data.secretPath,
        includeAllSubFolders: Boolean(data.includeAllSubFolders),
        status: null,
        autoSync: data.isAutoSyncEnabled,
        connectionId: data.connection.id,
        connectionName: data.connection.name,
        destinationConfig: data.destinationConfig,
        syncOptions: data.syncOptions
      },
      {
        title: `已成功添加 ${destinationName} 同步`
      },
      canManageAlert && data.isFailureAlertEnabled ? data.channels : undefined
    );
    close();
  };
  const willDeleteUnmatched =
    values.syncOptions?.initialSyncBehavior ===
      SecretSyncInitialSyncBehavior.OverwriteDestination &&
    !values.syncOptions?.disableSecretDeletion &&
    !values.syncOptions?.keySchema;
  const goTo = (key: string) => setStep(tabs.findIndex((tab) => tab.key === key));
  const goToFirstError = (errors: FieldValues) => {
    setConfirming(false);
    const index = tabs.findIndex((tab) => tab.fields.some((field) => field in errors));
    if (index >= 0) setStep(index);
  };
  const Destination = destination ? SYNC_VIEWS[destination]?.Destination : undefined;

  const stepBody = (index: number) => {
    if (index === 0) return <SourceFields environments={environments} conflicts={conflicts} />;
    if (index === 1) return Destination ? <Destination /> : null;
    if (index === 2) return <InitialSyncFields />;
    if (index === 3) return <OptionsFields />;
    if (index === 4) return <DetailsFields />;
    if (index === 5)
      return <FailureAlertFields projectId={scope.project} canManage={canManageAlert} />;
    return (
      <ReviewFields
        duplicateProject={duplicate ? duplicate.project : undefined}
        projectId={scope.project}
        canManageAlert={canManageAlert}
      />
    );
  };
  const disabledReason = (index: number) => {
    if (
      conflicts.length &&
      index === (supportsFolderStructure ? 1 : 0) &&
      !(supportsFolderStructure && values.syncOptions?.preserveFolderStructure)
    )
      return supportsFolderStructure
        ? "Turn on Preserve folder structure or resolve the secret name conflicts before you continue."
        : "Resolve the secret name conflicts before you continue.";
    return index === tabs.length - 1 ? createBlock : undefined;
  };
  const steps: MultiStepStep[] = [
    {
      title: "提供商",
      summary: destinationName || undefined,
      footer: false,
      content: <ProviderPicker onSelect={select} />
    },
    ...tabs.map((tab, index) => ({
      title: tab.name,
      heading: tab.title,
      validate: () => isStepValid(index),
      disabledReason: disabledReason(index),
      aside: {
        description:
          index >= 2 ? (
            <Stack gap={12}>
              <span>{tab.rightDescription}</span>
              <InitialSyncAlerts
                onGoToInitialSync={() => goTo("initialSync")}
                onGoToOptions={() => goTo("options")}
              />
            </Stack>
          ) : (
            tab.rightDescription
          )
      },
      content: stepBody(index)
    }))
  ];

  return (
    <SyncConnections
      value={{
        projectId: scope.project,
        connections,
        addConnection: (connection) => setAddedConnections((list) => [...list, connection]),
        redirect: returnTo
          ? {
              returnTo,
              beforeRedirect: () =>
                sessionStorage.setItem(
                  SYNC_DRAFT_STORAGE_KEY,
                  JSON.stringify({ ...form.getValues(), channels: undefined })
                )
            }
          : undefined
      }}
    >
      <FormProvider {...form}>
        <MultiStep
          variant="sheet"
          completeVariant="accent"
          layout="aside"
          open={open}
          onCancel={() => {
            // MultiStep resets to the first step before asking to close; keep the step if the discard is cancelled.
            closing.current = true;
          }}
          onOpenChange={(next) => {
            closing.current = false;
            if (!next) request("close");
          }}
          step={destination ? step + 1 : 0}
          onStepChange={(next) => {
            if (closing.current) return;
            if (next === 0) request("provider");
            else setStep(next - 1);
          }}
          media={
            destination ? (
              <ProviderLogo image={SECRET_SYNC_MAP[destination].image} size={28} />
            ) : undefined
          }
          title={destination ? `${destinationName} 同步` : "选择目标"}
          badges={
            destination ? (
              <DocumentationLink
                href={`${DOCS}/${destination}`}
                subject={`${destinationName} syncs`}
              />
            ) : undefined
          }
          description={
            destination ? undefined : "若不创建新同步，后续将无法更改目标位置。"
          }
          footerStart={isDirty ? <SmallText muted>未保存的更改</SmallText> : undefined}
          completeLabel="Create sync"
          onComplete={() => {
            setConfirming(true);
            return false;
          }}
          steps={steps}
        />
        <AlertDialog open={confirming} onOpenChange={setConfirming}>
          <AlertDialogContent icon="alert">
            <AlertDialogHeader>
              <AlertDialogTitle>密钥同步行为</AlertDialogTitle>
              <AlertDialogDescription asChild>
                <div>
                  <Stack gap={8}>
                    <span>
                      Infisical 是真实数据源。目标位置中的密钥将被覆盖，包括之后在目标位置直接所做的编辑。
                    </span>
                    {willDeleteUnmatched && (
                      <span>
                        密钥位于 {destinationName} 在 Infisical 中不存在的将被删除。
                      </span>
                    )}
                  </Stack>
                </div>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>取消</AlertDialogCancel>
              <AlertDialogAction onClick={form.handleSubmit(submit, goToFirstError)}>
                我已了解
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <DiscardChangesAlertDialog {...discardDialogProps} title="放弃同步设置？" />
      </FormProvider>
    </SyncConnections>
  );
}
