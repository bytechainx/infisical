import { useEffect } from "react";
import { Controller, useFormContext } from "react-hook-form";
import { ArrowDown, Info, TriangleAlert } from "lucide-react";

import {
  Alert,
  AlertDescription,
  AlertTitle,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldTitle,
  RadioGroup,
  RadioGroupItem
} from "@app/components/v3";
import { cn } from "@app/components/v3/utils";
import { SECRET_SYNC_MAP } from "@app/helpers/secretSyncs";
import {
  SecretSync,
  SecretSyncInitialSyncBehavior,
  useSecretSyncOption
} from "@app/hooks/api/secretSyncs";

import { TSecretSyncForm } from "./schemas";

type GraphicVariant = "overwrite" | "prioritize-infisical" | "prioritize-destination";

const getGraphicVariant = (key: string): GraphicVariant => {
  if (key === SecretSyncInitialSyncBehavior.OverwriteDestination) return "overwrite";
  if (key === SecretSyncInitialSyncBehavior.ImportPrioritizeSource) return "prioritize-infisical";
  return "prioritize-destination";
};

// "Digital Ocean" is a two-word vendor; the first word alone is not the name.
const getShortDestinationName = (name: string) =>
  name.startsWith("Digital Ocean") ? "Digital Ocean" : name.split(" ")[0];

const getBehaviorCopy = (
  key: SecretSyncInitialSyncBehavior,
  destinationName: string
): { title: string; description: string } => {
  const shortName = getShortDestinationName(destinationName);
  switch (key) {
    case SecretSyncInitialSyncBehavior.OverwriteDestination:
      return {
        title: `覆盖 ${destinationName}`,
        description: `首次同步时，Infisical 会将其密钥写入 ${destinationName}，不会从 ${shortName} 导入任何密钥。根据您的配置，这可能会导致 ${shortName} 中的密钥被移除。`
      };
    case SecretSyncInitialSyncBehavior.ImportPrioritizeSource:
      return {
        title: `从 ${shortName} 导入 — Infisical 优先`,
        description: `在初始同步之前，Infisical 将从 ${destinationName} 导入密钥。如果导入的密钥在 Infisical 中已存在，则会忽略导入的密钥值，保留 Infisical 中的现有值。`
      };
    case SecretSyncInitialSyncBehavior.ImportPrioritizeDestination:
    default:
      return {
        title: `从 ${shortName} 导入 — ${shortName} 优先`,
        description: `在初始同步之前，Infisical 将从 ${destinationName} 导入密钥。如果导入的密钥在 Infisical 中已存在，则导入的密钥值将覆盖 Infisical 中的现有值。`
      };
  }
};
type SecretFate = "kept" | "added" | "removed" | "updated" | "imported";

type ReconciliationRow = { name: string; fate?: SecretFate };

const fateConfig: Record<
  Exclude<SecretFate, "kept">,
  { label: string; badgeClass: string; wrapperClass: string }
> = {
  added: {
    label: "added",
    badgeClass: "text-success",
    wrapperClass: "border-success/50 bg-success/5"
  },
  updated: {
    label: "updated",
    badgeClass: "text-warning",
    wrapperClass: "border-warning/40 bg-warning/5"
  },
  imported: {
    label: "imported",
    badgeClass: "text-info",
    wrapperClass: "border-info/50 bg-info/5"
  },
  removed: {
    label: "removed",
    badgeClass: "text-danger",
    wrapperClass: "border-danger/40 bg-danger/5"
  }
};

const SecretRow = ({ name, fate }: ReconciliationRow) => {
  const config = fate && fate !== "kept" ? fateConfig[fate] : null;
  const isRemoved = fate === "removed";
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-2 rounded border px-2 py-1 text-[10px]",
        config ? config.wrapperClass : "border-border bg-container"
      )}
    >
      <span
        className={cn(
          "truncate font-mono text-foreground/80",
          isRemoved && "text-danger/70 line-through"
        )}
      >
        {name}
      </span>
      {config && (
        <span className={cn("shrink-0 text-[9px] tracking-wider uppercase", config.badgeClass)}>
          {config.label}
        </span>
      )}
    </div>
  );
};

const ReconciliationLegend = () => (
  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[9px] tracking-wider text-muted uppercase">
    <span className="flex items-center gap-1">
      <span className="inline-block h-2 w-3 rounded-[2px] border border-border bg-surface-raised/80" />
      未更改
    </span>
    <span className="flex items-center gap-1">
      <span className="inline-block h-2 w-3 rounded-[2px] border border-warning/75 bg-warning/10" />
      值已更新
    </span>
    <span className="flex items-center gap-1">
      <span className="inline-block h-2 w-3 rounded-[2px] border border-success/75 bg-success/10" />
      已添加
    </span>
    <span className="flex items-center gap-1">
      <span className="inline-block h-2 w-3 rounded-[2px] border border-info/75 bg-info/10" />
      已导入
    </span>
    <span className="flex items-center gap-1">
      <span className="inline-block h-2 w-3 rounded-[2px] border border-danger/75 bg-danger/10" />
      已移除
    </span>
  </div>
);

const BEFORE_INFISICAL: ReconciliationRow[] = [{ name: "API_KEY" }, { name: "DB_URL" }];
const BEFORE_DESTINATION: ReconciliationRow[] = [{ name: "API_KEY" }, { name: "LEGACY_TOKEN" }];

const getAfterRows = (
  variant: GraphicVariant
): { infisical: ReconciliationRow[]; destination: ReconciliationRow[] } => {
  switch (variant) {
    case "overwrite":
      return {
        infisical: [{ name: "API_KEY" }, { name: "DB_URL" }],
        destination: [
          { name: "API_KEY", fate: "updated" },
          { name: "DB_URL", fate: "added" },
          { name: "LEGACY_TOKEN", fate: "removed" }
        ]
      };
    case "prioritize-infisical":
      return {
        infisical: [
          { name: "API_KEY" },
          { name: "DB_URL" },
          { name: "LEGACY_TOKEN", fate: "imported" }
        ],
        destination: [
          { name: "API_KEY", fate: "updated" },
          { name: "DB_URL", fate: "added" },
          { name: "LEGACY_TOKEN" }
        ]
      };
    case "prioritize-destination":
    default:
      return {
        infisical: [
          { name: "API_KEY", fate: "updated" },
          { name: "DB_URL" },
          { name: "LEGACY_TOKEN", fate: "imported" }
        ],
        destination: [
          { name: "API_KEY" },
          { name: "DB_URL", fate: "added" },
          { name: "LEGACY_TOKEN" }
        ]
      };
  }
};

const ReconciliationSection = ({
  title,
  subtitle,
  destinationName,
  infisicalRows,
  destinationRows
}: {
  title: string;
  subtitle: string;
  destinationName: string;
  infisicalRows: ReconciliationRow[];
  destinationRows: ReconciliationRow[];
}) => (
  <div className="rounded-md border border-border bg-surface-raised/30 p-3">
    <div className="mb-3 flex items-baseline gap-2">
      <p className="text-xs font-semibold tracking-wider text-foreground uppercase">{title}</p>
      <p className="text-xs text-muted">{subtitle}</p>
    </div>
    <div className="grid grid-cols-2 items-start gap-3">
      <div className="flex min-w-0 flex-col gap-1.5">
        <p className="truncate text-[10px] font-medium tracking-wider text-muted uppercase">
          Infisical
        </p>
        <div className="flex flex-col gap-1">
          {infisicalRows.map((row) => (
            <SecretRow key={row.name} {...row} />
          ))}
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <p className="truncate text-[10px] font-medium tracking-wider text-muted uppercase">
          {destinationName}
        </p>
        <div className="flex flex-col gap-1">
          {destinationRows.map((row) => (
            <SecretRow key={row.name} {...row} />
          ))}
        </div>
      </div>
    </div>
  </div>
);

const ReconciliationDiagram = ({
  variant,
  destinationName
}: {
  variant: GraphicVariant;
  destinationName: string;
}) => {
  const after = getAfterRows(variant);

  return (
    <div className="mt-2 flex flex-col gap-2" aria-hidden="true">
      <ReconciliationSection
        title="之前"
        subtitle="首次同步运行前，双方当前已有的密钥"
        destinationName={destinationName}
        infisicalRows={BEFORE_INFISICAL}
        destinationRows={BEFORE_DESTINATION}
      />
      <div className="flex items-center gap-3 px-1">
        <div className="h-px flex-1 bg-border" />
        <div className="flex items-center gap-1.5 text-[10px] font-medium tracking-wider text-muted uppercase">
          <ArrowDown className="size-3" strokeWidth={2.5} />
          首次同步运行
        </div>
        <div className="h-px flex-1 bg-border" />
      </div>
      <ReconciliationSection
        title="之后"
        subtitle="首次同步完成后双方的状态预览"
        destinationName={destinationName}
        infisicalRows={after.infisical}
        destinationRows={after.destination}
      />
      <div className="mt-1 px-1">
        <ReconciliationLegend />
      </div>
    </div>
  );
};

const BEHAVIOR_ORDER: SecretSyncInitialSyncBehavior[] = [
  SecretSyncInitialSyncBehavior.OverwriteDestination,
  SecretSyncInitialSyncBehavior.ImportPrioritizeSource,
  SecretSyncInitialSyncBehavior.ImportPrioritizeDestination
];

type InitialSyncAlertsProps = {
  onGoToInitialSync?: () => void;
  onGoToOptions?: () => void;
};

export const InitialSyncAlerts = ({
  onGoToInitialSync,
  onGoToOptions
}: InitialSyncAlertsProps = {}) => {
  const { watch } = useFormContext<TSecretSyncForm>();
  const destination = watch("destination");
  const destinationName = SECRET_SYNC_MAP[destination].name;
  const vercelSensitive =
    destination === SecretSync.Vercel
      ? Boolean(watch("destinationConfig.sensitive" as never))
      : false;
  const initialSyncBehavior = watch("syncOptions.initialSyncBehavior");
  const disableSecretDeletion = watch("syncOptions.disableSecretDeletion");
  const keySchema = watch("syncOptions.keySchema");

  const linkClass =
    "font-medium text-warning cursor-pointer underline underline-offset-2 hover:text-warning/80 focus-visible:outline-1 focus-visible:outline-danger";

  const renderRemedy = (text: string, onClick?: () => void) =>
    onClick ? (
      <button type="button" onClick={onClick} className={linkClass}>
        {text}
      </button>
    ) : (
      text
    );

  return (
    !vercelSensitive &&
    initialSyncBehavior === SecretSyncInitialSyncBehavior.OverwriteDestination &&
    !disableSecretDeletion &&
    !keySchema && (
      <Alert variant="warning">
        <TriangleAlert />
        <AlertTitle>外部密钥将被删除</AlertTitle>
        <AlertDescription>
          <p>
            位于以下位置的任意内容 {destinationName} 不在 Infisical 中的内容将被移除。如需保留，{" "}
            {renderRemedy("import from provider", onGoToInitialSync)},{" "}
            {renderRemedy("customize key names", onGoToOptions)}，或{" "}
            {renderRemedy("prevent secret deletion", onGoToOptions)}.
          </p>
        </AlertDescription>
      </Alert>
    )
  );
};

export const SecretSyncInitialSyncBehaviorFields = () => {
  const { control, watch, setValue } = useFormContext<TSecretSyncForm>();

  const destination = watch("destination");
  const destinationName = SECRET_SYNC_MAP[destination].name;
  const { syncOption } = useSecretSyncOption(destination);

  const vercelSensitive =
    destination === SecretSync.Vercel
      ? Boolean(watch("destinationConfig.sensitive" as never))
      : false;

  const currentInitialBehavior = watch("syncOptions.initialSyncBehavior");
  const disableSecretDeletion = watch("syncOptions.disableSecretDeletion");
  const keySchema = watch("syncOptions.keySchema");
  const includeAllSubFolders = Boolean(watch("includeAllSubFolders"));

  // Vercel "sensitive" secrets cannot be read back, so importing destination secrets is impossible.
  // Force the initial sync behavior to OverwriteDestination whenever sensitive is enabled.
  useEffect(() => {
    if (
      vercelSensitive &&
      currentInitialBehavior !== SecretSyncInitialSyncBehavior.OverwriteDestination
    ) {
      setValue(
        "syncOptions.initialSyncBehavior",
        SecretSyncInitialSyncBehavior.OverwriteDestination
      );
    }
  }, [vercelSensitive, currentInitialBehavior, setValue]);

  // A sync that includes subfolders has no single folder to import destination secrets back into,
  // so overwrite is its only option. The source step sets that when the toggle goes on; this keeps
  // the choice from being offered again here.
  const importAvailable =
    Boolean(syncOption?.canImportSecrets) && !vercelSensitive && !includeAllSubFolders;
  const behaviorKeys = importAvailable
    ? BEHAVIOR_ORDER
    : [SecretSyncInitialSyncBehavior.OverwriteDestination];

  return (
    <>
      {includeAllSubFolders && syncOption?.canImportSecrets && (
        <Alert className="mb-3" variant="info">
          <Info />
          <AlertTitle>包含子文件夹时不支持导入密钥</AlertTitle>
          <AlertDescription>
            此同步包含来自子文件夹的密钥，因此没有单一文件夹可用于导入目标密钥。请在源步骤中关闭子文件夹选项以进行导入。
          </AlertDescription>
        </Alert>
      )}
      {!vercelSensitive && !includeAllSubFolders && !syncOption?.canImportSecrets && (
        <Alert className="mb-3" variant="warning">
          <TriangleAlert />
          <AlertTitle>不支持导入密钥</AlertTitle>
          <AlertDescription>
            {destinationName} 仅支持覆盖。
            {!disableSecretDeletion &&
              !keySchema &&
              (syncOption?.supportsKeySchema !== false ||
                syncOption?.supportsDisableSecretDeletion !== false) &&
              "不在 Infisical 中的密钥将被移除 — 请添加密钥架构或禁止删除密钥以保留它们。"}
          </AlertDescription>
        </Alert>
      )}
      {vercelSensitive && (
        <Alert className="mb-3" variant="warning">
          <TriangleAlert />
          <AlertTitle>仅覆盖</AlertTitle>
          <AlertDescription>
            Vercel 无法回读敏感密钥，因此 Infisical 必须覆盖目标位置。
          </AlertDescription>
        </Alert>
      )}
      {destination === SecretSync.Vercel &&
        !vercelSensitive &&
        currentInitialBehavior !== SecretSyncInitialSyncBehavior.OverwriteDestination && (
          <Alert className="mb-3" variant="warning">
            <TriangleAlert />
            <AlertTitle>团队级同步的受限导入</AlertTitle>
            <AlertDescription>
              仅当 Vercel 共享环境变量的作用域与本次同步的配置（目标环境、目标项目以及“应用到所有自定义环境”）完全匹配时，才会被导入。覆盖更广作用域或按环境拆分为独立记录的变量，在初始同步时不会被导入。
            </AlertDescription>
          </Alert>
        )}
      <Controller
        control={control}
        name="syncOptions.initialSyncBehavior"
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <RadioGroup value={value} onValueChange={onChange} className="gap-3">
              {behaviorKeys.map((key) => {
                const { title, description } = getBehaviorCopy(key, destinationName);
                const id = `initial-sync-${key}`;
                return (
                  <FieldLabel key={key} htmlFor={id} variant="project">
                    <Field orientation="horizontal">
                      <FieldContent>
                        <FieldTitle>{title}</FieldTitle>
                        <FieldDescription className="text-wrap!">{description}</FieldDescription>
                      </FieldContent>
                      <RadioGroupItem value={key} id={id} isError={Boolean(error)} />
                    </Field>
                  </FieldLabel>
                );
              })}
            </RadioGroup>
            {value && (
              <div className="mt-4">
                <p className="mb-2 text-[11px] font-medium tracking-wider text-muted uppercase">
                  示例
                </p>
                <ReconciliationDiagram
                  variant={getGraphicVariant(value)}
                  destinationName={destinationName}
                />
              </div>
            )}
            <FieldError errors={[error]} />
          </Field>
        )}
      />
    </>
  );
};
