import { useMemo } from "react";
import { Controller, useFormContext } from "react-hook-form";
import { ArrowRight, CircleCheck } from "lucide-react";

import {
  Badge,
  Code,
  Field,
  FieldContent,
  FieldDescription,
  Label,
  Toggle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useProject } from "@app/context";
import {
  applySecretSyncKeySchema,
  getSecretSyncRelativeFolder,
  SECRET_SYNC_MAP
} from "@app/helpers/secretSyncs";
import { SecretSync, useRecursiveConflictsCheck } from "@app/hooks/api/secretSyncs";

import { TSecretSyncForm } from "../schemas";
import { SecretSyncRecursiveConflictsAlert } from "../SecretSyncRecursiveConflictsAlert";

const MAX_DISPLAYED_ROWS = 8;

// Each row is its own grid, so the badge column has a fixed width to keep the columns aligned.
const ROW_COLUMNS = "grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]";
const ROW_COLUMNS_WITH_BADGE = "grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_6rem]";

const PathCell = ({ path }: { path: string }) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <span className="truncate font-mono">{path}</span>
    </TooltipTrigger>
    <TooltipContent side="top" align="start" className="max-w-md font-mono break-all">
      {path}
    </TooltipContent>
  </Tooltip>
);

type Props = {
  // Prepended to every destination name, eg a Parameter Store path.
  destinationPrefix?: string;
  // False where the destination's current settings have no names to put folders in, eg Secrets
  // Manager's many-to-one mapping. Only the duplicate names are shown then.
  canPreserve?: boolean;
};

export const SecretSyncPreserveFolderStructureField = ({
  destinationPrefix = "",
  canPreserve = true
}: Props) => {
  const { control, watch } = useFormContext<TSecretSyncForm>();
  const { currentProject } = useProject();

  const destination = watch("destination");
  const environment = watch("environment");
  const secretPath = watch("secretPath");
  const keySchema = watch("syncOptions.keySchema");
  const includeAllSubFolders = Boolean(watch("includeAllSubFolders"));
  const preserveFolderStructure = Boolean(watch("syncOptions.preserveFolderStructure"));

  const { conflicts, folders } = useRecursiveConflictsCheck({
    destination,
    projectId: currentProject.id,
    environment: environment?.slug,
    secretPath,
    keySchema,
    includeAllSubFolders
  });

  const { rows, keyCount, pathCount } = useMemo(() => {
    const conflictingFolders = new Set(conflicts.flatMap((conflict) => conflict.paths));
    // Rows show paths, so only the folder part of the key schema (eg "team/") belongs in them
    const names = applySecretSyncKeySchema(keySchema, "", environment?.slug ?? "");
    const schemaFolder = names.slice(0, names.lastIndexOf("/") + 1);

    const mapped = folders.map(({ path }) => {
      const folder = preserveFolderStructure ? getSecretSyncRelativeFolder(path, secretPath) : "";

      return {
        source: `${path === "/" ? "" : path}/`,
        // A Secrets Manager name in a folder starts with "/", as a Parameter Store path does.
        destination:
          `${folder ? `${destinationPrefix || "/"}${folder}/` : destinationPrefix}${schemaFolder}` ||
          "/",
        isDuplicate: conflictingFolders.has(path)
      };
    });

    return {
      rows: mapped.sort((a, b) => Number(b.isDuplicate) - Number(a.isDuplicate)),
      keyCount: folders.reduce((total, folder) => total + folder.secretCount, 0),
      pathCount: new Set(mapped.map((row) => row.destination)).size
    };
  }, [
    folders,
    conflicts,
    keySchema,
    environment?.slug,
    secretPath,
    destinationPrefix,
    preserveFolderStructure
  ]);

  if (!includeAllSubFolders) return null;

  const destinationName = SECRET_SYNC_MAP[destination].name;
  const nestedFolder = folders.find(({ path }) => getSecretSyncRelativeFolder(path, secretPath));
  const exampleFolder = nestedFolder
    ? getSecretSyncRelativeFolder(nestedFolder.path, secretPath)
    : "api";
  const sourceRoot = secretPath === "/" ? "" : secretPath;
  const rowColumns = rows.some((row) => row.isDuplicate) ? ROW_COLUMNS_WITH_BADGE : ROW_COLUMNS;

  return (
    <>
      {canPreserve && (
        <Controller
          control={control}
          name="syncOptions.preserveFolderStructure"
          render={({ field: { value, onChange } }) => (
            <Field orientation="horizontal">
              <FieldContent>
                <Label htmlFor="preserveFolderStructure">保留文件夹结构</Label>
                {destination === SecretSync.AWSParameterStore ? (
                  <FieldDescription>
                    在以下路径下重建 Infisical 文件夹树： <Code>{destinationPrefix}</Code>，因此{" "}
                    <Code>
                      {sourceRoot}/{exampleFolder}
                    </Code>{" "}
                    变为{" "}
                    <Code>
                      {destinationPrefix}
                      {exampleFolder}
                    </Code>{" "}
                    且重复的键名不会冲突。关闭后将把所有键直接写入{" "}
                    <Code>{destinationPrefix}</Code>，其中每个键名在各文件夹之间必须唯一。
                  </FieldDescription>
                ) : (
                  <FieldDescription>
                    为每个密钥名称添加其文件夹前缀，以便{" "}
                    <Code>
                      {sourceRoot}/{exampleFolder}/API_KEY
                    </Code>{" "}
                    变为 <Code>/{exampleFolder}/API_KEY</Code> 且重复的键名不会冲突。直接位于 <Code>{sourceRoot || "/"}</Code> 保留其名称。关闭此选项则仅按键名命名每个密钥，此时每个键名在所有文件夹中必须唯一。
                  </FieldDescription>
                )}
              </FieldContent>
              <Toggle
                id="preserveFolderStructure"
                variant="project"
                checked={Boolean(value)}
                onCheckedChange={onChange}
              />
            </Field>
          )}
        />
      )}
      {canPreserve && rows.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-label">
              密钥路径从 Infisical 映射至 {destinationName}
            </p>
            <p className="text-xs text-muted">
              {keyCount} {keyCount === 1 ? "密钥" : "密钥"} · {pathCount}{" "}
              {pathCount === 1 ? "路径" : "路径"}
            </p>
          </div>
          <div className="overflow-hidden rounded-md border border-border text-sm">
            <div
              className={`grid ${rowColumns} gap-3 border-b border-border px-4 py-2 text-xs text-muted`}
            >
              <span>Infisical</span>
              <span className="w-3.5" />
              <span>{destinationName}</span>
            </div>
            {rows.slice(0, MAX_DISPLAYED_ROWS).map((row) => (
              <div
                key={row.source}
                className={`grid ${rowColumns} items-center gap-3 border-b border-border px-4 py-2.5 last:border-b-0`}
              >
                <PathCell path={row.source} />
                <ArrowRight className="size-3.5 text-muted" />
                <PathCell path={row.destination} />
                {row.isDuplicate && (
                  <Badge
                    className="justify-self-end"
                    variant={preserveFolderStructure ? "success" : "danger"}
                  >
                    {preserveFolderStructure ? "无冲突" : "冲突"}
                  </Badge>
                )}
              </div>
            ))}
            {rows.length > MAX_DISPLAYED_ROWS && (
              <p className="border-b border-border px-4 py-2 text-xs text-muted last:border-b-0">
                和 {rows.length - MAX_DISPLAYED_ROWS} 更多
              </p>
            )}
            {preserveFolderStructure && (
              <p className="flex items-center gap-2 px-4 py-2.5 text-xs text-label">
                <CircleCheck className="size-4 shrink-0 text-success" />
                文件夹树将一对一重建，因此重复的密钥名称绝不会冲突。
              </p>
            )}
          </div>
        </div>
      )}
      {!preserveFolderStructure && conflicts.length > 0 && (
        <SecretSyncRecursiveConflictsAlert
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
};
