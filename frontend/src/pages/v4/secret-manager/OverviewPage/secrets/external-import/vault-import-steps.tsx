import type { Dispatch } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Checkbox } from "@infisical/cipher/ui/checkbox";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { Field } from "@infisical/cipher/ui/field";
import { FileTree, type FileTreeNode } from "@infisical/cipher/ui/file-tree";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { MiddleTruncate } from "@infisical/cipher/ui/middle-truncate";
import { Meta, SmallText } from "@infisical/cipher/ui/text";

import type { TVaultImportPreview } from "@app/components/external-migrations/VaultImportPreview.utils";
import type {
  VaultImportSelectionAction,
  VaultImportSelectionState
} from "@app/components/external-migrations/vaultImportSelection";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import type { TAvailableAppConnection } from "@app/hooks/api/appConnections/types";

import { errorMessage } from "../../../../access/toast";
import { ConnectionCombobox } from "../../../../components/connection-combobox";
import { useV4Adapter } from "../../../../data/adapters";
import type {
  Queryable,
  TVaultMount,
  TVaultSecretPaths
} from "../../../../data/secrets/contract-external-import";
import { MAX_IMPORT_PATHS, plural } from "./external-import";

import styles from "./external-import.module.css";

const VISIBLE_SKIPPED_PATHS = 6;

const trimSlash = (path: string) => path.replace(/\/$/, "");

function PathBadges({ paths, limit }: { paths: string[]; limit?: number }) {
  const shown = limit === undefined ? paths : paths.slice(0, limit);
  return (
    <Inline gap={4} wrap>
      {shown.map((path) => (
        <Badge key={path} tone="warn" mono className={styles.pathBadge}>
          <MiddleTruncate text={path} keepEnd={24} />
        </Badge>
      ))}
      {paths.length > shown.length && (
        <Badge tone="outline" title={paths.slice(shown.length).join("\n")}>
          +{paths.length - shown.length} 更多
        </Badge>
      )}
    </Inline>
  );
}

type SelectionDispatch = Dispatch<VaultImportSelectionAction<string[]>>;

function LookupError({ what, query }: { what: string; query: Queryable<unknown> }) {
  if (!query.error) return null;
  return (
    <Alert
      tone="bad"
      title={`无法加载 ${what}`}
      actions={
        <Button variant="outline" size="sm" icon="sync" onClick={() => query.refetch?.()}>
          重试
        </Button>
      }
    >
      {errorMessage(query.error) ?? "请检查应用连接后重试。"}
    </Alert>
  );
}

function VaultMountField({
  namespace,
  mountPath,
  mounts,
  dispatch
}: {
  namespace: string | null;
  mountPath: string | null;
  mounts: Queryable<TVaultMount[]>;
  dispatch: SelectionDispatch;
}) {
  const kvMounts = (mounts.data ?? []).filter((mount) => mount.type.startsWith("kv"));
  const noKv = Boolean(namespace) && !mounts.isPending && !mounts.error && !kvMounts.length;
  return (
    <Field
      label="密钥引擎"
      description={noKv ? "此命名空间没有 KV 密钥引擎。" : undefined}
    >
      <Combobox
        label="密钥引擎"
        disabled={!namespace || !kvMounts.length}
        loading={mounts.isPending && Boolean(namespace)}
        placeholder={namespace ? "选择密钥引擎" : "请先选择一个命名空间"}
        emptyText="未找到 KV 密钥引擎"
        options={kvMounts.map((mount) => ({
          value: trimSlash(mount.path),
          label: trimSlash(mount.path),
          meta: mount.version ? `v${mount.version}` : undefined
        }))}
        value={mountPath ?? ""}
        onValueChange={(value) => dispatch({ type: "mount", value })}
      />
    </Field>
  );
}

function VaultPathsField({
  mountPath,
  selected,
  paths,
  dispatch
}: {
  mountPath: string | null;
  selected: string[];
  paths?: TVaultSecretPaths;
  dispatch: SelectionDispatch;
}) {
  const available = paths?.secretPaths ?? [];
  const skipped = paths?.skippedWildcardPaths ?? [];
  const overLimit = selected.length > MAX_IMPORT_PATHS;
  return (
    <>
      <Field
        label="密钥路径"
        description={`每次导入最多 ${MAX_IMPORT_PATHS} 个。`}
        error={
          overLimit
            ? `${selected.length} selected. Deselect ${plural(selected.length - MAX_IMPORT_PATHS, "path")} and import the rest in another run.`
            : undefined
        }
      >
        <Combobox
          multiple
          clearable
          label="密钥路径"
          disabled={!mountPath || !available.length}
          invalid={overLimit}
          placeholder={mountPath ? "选择密钥路径" : "请先选择密钥引擎"}
          emptyText="未找到 Vault 密钥路径"
          options={available.map((option) => ({ value: option, label: option }))}
          value={selected}
          onValueChange={(value) => dispatch({ type: "selection", value })}
        />
      </Field>
      {skipped.length > 0 && (
        <Alert tone="warn" title={`${plural(skipped.length, "secret path")} 不可用`}>
          <Stack gap={8}>
            <span>
              Vault 导入不支持通配符 (+) 路径。请改为授予此应用连接背后策略对绝对路径的访问权限。
            </span>
            <PathBadges paths={skipped} limit={VISIBLE_SKIPPED_PATHS} />
          </Stack>
        </Alert>
      )}
    </>
  );
}

export function VaultSourceStep({
  connections,
  state,
  dispatch
}: {
  connections: TAvailableAppConnection[];
  state: VaultImportSelectionState<string[]>;
  dispatch: SelectionDispatch;
}) {
  const adapter = useV4Adapter("secrets");
  const { connectionId, namespace, mountPath } = state;
  const connection = connectionId ?? undefined;
  const namespaces = adapter.useVaultNamespaces(connection);
  const mounts = adapter.useVaultMounts(
    Boolean(namespace && connection),
    namespace ?? undefined,
    connection
  );
  const secretPaths = adapter.useVaultSecretPaths(
    Boolean(namespace && mountPath && connection),
    namespace ?? undefined,
    mountPath ?? undefined,
    connection
  );

  return (
    <Stack gap={16}>
      <Field label="应用连接">
        <ConnectionCombobox
          label="应用连接"
          placeholder="选择应用连接"
          emptyText="未找到应用连接"
          connections={connections}
          app={AppConnection.HCVault}
          value={connectionId ?? ""}
          onValueChange={(value) => dispatch({ type: "connection", value })}
        />
      </Field>
      <Field label="命名空间">
        <Combobox
          label="命名空间"
          disabled={!connectionId}
          loading={namespaces.isPending && Boolean(connectionId)}
          placeholder={connectionId ? "选择命名空间" : "请先选择应用连接"}
          emptyText="未找到 Vault 命名空间"
          options={(namespaces.data ?? []).map((option) => ({
            value: option.name,
            label: option.name === "/" ? "root" : option.name
          }))}
          value={namespace ?? ""}
          onValueChange={(value) => dispatch({ type: "namespace", value })}
        />
      </Field>
      <LookupError what="Vault namespaces" query={namespaces} />
      <VaultMountField
        namespace={namespace}
        mountPath={mountPath}
        mounts={mounts}
        dispatch={dispatch}
      />
      <LookupError what="secrets engines" query={mounts} />
      <VaultPathsField
        mountPath={mountPath}
        selected={state.selection ?? []}
        paths={secretPaths.data}
        dispatch={dispatch}
      />
      <LookupError what="secret paths" query={secretPaths} />
    </Stack>
  );
}

const previewTree = (rows: TVaultImportPreview["rows"]) => {
  const roots: FileTreeNode[] = [];
  const stack: { depth: number; children: FileTreeNode[] }[] = [];
  rows.forEach((row) => {
    while (stack.length && stack[stack.length - 1].depth >= row.depth) stack.pop();
    const children: FileTreeNode[] = [];
    const folder = row.kind === "folder";
    (stack.length ? stack[stack.length - 1].children : roots).push({
      id: row.key,
      name: row.name,
      type: folder ? "folder" : "file",
      children: folder ? children : undefined,
      meta: row.source && (
        <Meta mono truncate title={row.source}>
          {row.source}
        </Meta>
      )
    });
    if (folder) stack.push({ depth: row.depth, children });
  });
  return roots;
};

export function VaultReviewStep({
  preview,
  keepStructure,
  onKeepStructureChange
}: {
  preview: TVaultImportPreview;
  keepStructure: boolean;
  onKeepStructureChange: (keep: boolean) => void;
}) {
  const folderIds = preview.rows.filter((row) => row.kind === "folder").map((row) => row.key);
  const invalid = preview.invalidPaths;
  return (
    <Stack gap={16}>
      <Checkbox
        label="保留文件夹结构"
        description="创建与各 Vault 密钥路径相匹配的文件夹。"
        checked={keepStructure}
        onChange={onKeepStructureChange}
      />
      {invalid.length > 0 && (
        <Alert
          tone="warn"
          title={
            invalid.length > 1
              ? `${invalid.length} 个密钥路径无法转换为文件夹`
              : "1 个密钥路径无法转换为文件夹"
          }
        >
          <Stack gap={8}>
            <span>文件夹名称仅允许包含字母、数字、连字符和下划线。</span>
            <PathBadges paths={invalid} />
          </Stack>
        </Alert>
      )}
      <Stack gap={8}>
        <SmallText muted>{preview.headline}</SmallText>
        <FileTree
          key={folderIds.join("|")}
          label="导入预览"
          items={previewTree(preview.rows)}
          defaultExpanded={folderIds}
          selectable="none"
          size="sm"
          truncate="middle"
          maxHeight={520}
        />
      </Stack>
    </Stack>
  );
}
