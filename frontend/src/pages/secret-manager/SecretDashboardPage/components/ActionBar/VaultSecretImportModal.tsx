import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { TriangleAlertIcon } from "lucide-react";

import {
  buildVaultImportPreview,
  VaultConnectionAndNamespaceFields,
  VaultFieldLabel,
  VaultImportPreview
} from "@app/components/external-migrations";
import {
  createVaultImportSelection,
  vaultImportSelectionReducer
} from "@app/components/external-migrations/vaultImportSelection";
import { createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Checkbox,
  Combobox,
  DiscardChangesAlertDialog,
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useBadgeOverflow } from "@app/components/v3/generic/DataGrid/hooks/use-badge-overflow";
import { TAvailableAppConnection } from "@app/hooks/api/appConnections/types";
import { useGetVaultMounts, useGetVaultSecretPaths } from "@app/hooks/api/migration/queries";
import { showSecretWriteErrors } from "@app/hooks/api/secrets/errors";
import { useDiscardChangesGuard } from "@app/hooks/useDiscardChangesGuard";

export type TVaultSecretImportArgs = {
  vaultPaths: string[];
  namespace: string;
  mountPath: string;
  connectionId: string;
  keepVaultStructure: boolean;
};

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  appConnections: TAvailableAppConnection[];
  destinationPath: string;
  onImport: (args: TVaultSecretImportArgs) => Promise<void>;
};

type ContentProps = {
  onClose: () => void;
  appConnections: TAvailableAppConnection[];
  destinationPath: string;
  onImport: (args: TVaultSecretImportArgs) => Promise<void>;
  onDirtyChange: (isDirty: boolean) => void;
  isImporting: boolean;
  setIsImporting: (isImporting: boolean) => void;
};

const MAX_PATH_LENGTH = 30;

// keep in sync with MAX_VAULT_IMPORT_PATHS on the import endpoint
const MAX_IMPORT_PATHS = 25;

const getDisplayPath = (path: string) =>
  path.length > MAX_PATH_LENGTH ? `…${path.slice(path.length - MAX_PATH_LENGTH)}` : path;

const renderWildcardPath = (path: string) => {
  const isTruncated = path.length > MAX_PATH_LENGTH;
  const visiblePath = isTruncated ? path.slice(path.length - MAX_PATH_LENGTH) : path;
  let position = 0;

  return (
    <span title={path}>
      {isTruncated && "…"}
      {visiblePath.split(/(\+)/).map((part) => {
        const key = `${path}-${position}`;
        position += part.length;

        return part === "+" ? (
          <code key={key} className="font-semibold text-warning">
            +
          </code>
        ) : (
          part
        );
      })}
    </span>
  );
};

const Content = ({
  onClose,
  appConnections,
  destinationPath,
  onImport,
  onDirtyChange,
  isImporting,
  setIsImporting
}: ContentProps) => {
  const hasAppConnections = appConnections.length > 0;
  const [keepVaultStructure, setKeepVaultStructure] = useState(false);
  const [state, dispatch] = useReducer(
    vaultImportSelectionReducer<string[]>,
    appConnections.map(({ id }) => id),
    createVaultImportSelection<string[]>
  );
  const { connectionId, mountPath, namespace } = state;
  const selectedPaths = useMemo(() => state.selection ?? [], [state.selection]);
  const initialConnectionIdRef = useRef(connectionId);
  const isDirty =
    connectionId !== initialConnectionIdRef.current ||
    Boolean(namespace) ||
    Boolean(mountPath) ||
    selectedPaths.length > 0 ||
    keepVaultStructure;

  useEffect(() => {
    onDirtyChange(isDirty);
    return () => onDirtyChange(false);
  }, [isDirty, onDirtyChange]);

  const activeConnectionId = hasAppConnections ? (connectionId ?? undefined) : undefined;
  const shouldFetchMounts = Boolean(namespace && activeConnectionId);
  const shouldFetchPaths = Boolean(namespace && mountPath && activeConnectionId);

  const vaultSecretPathsQuery = useGetVaultSecretPaths(
    shouldFetchPaths,
    namespace ?? undefined,
    mountPath ?? undefined,
    activeConnectionId
  );
  const secretPaths = vaultSecretPathsQuery.data?.secretPaths ?? [];
  const skippedWildcardPaths = vaultSecretPathsQuery.data?.skippedWildcardPaths ?? [];
  const mountsQuery = useGetVaultMounts(
    shouldFetchMounts,
    namespace ?? undefined,
    activeConnectionId
  );
  const kvMounts =
    mountsQuery.data?.filter((mount) => mount.type === "kv" || mount.type.startsWith("kv")) ?? [];
  const pathOptions = secretPaths.map((path) => ({ path }));
  const selectedPathOptions = selectedPaths.map((path) => ({ path }));

  const badgeContainerRef = useRef<HTMLDivElement>(null);
  const { visibleItems: visibleSkippedPaths, hiddenCount } = useBadgeOverflow({
    items: skippedWildcardPaths,
    getLabel: (path) => getDisplayPath(path),
    containerRef: badgeContainerRef,
    lineCount: 3,
    className: "font-mono",
    overflowBadgeWidth: 60
  });
  const hiddenSkippedPaths = skippedWildcardPaths.slice(visibleSkippedPaths.length);

  const preview = useMemo(
    () =>
      buildVaultImportPreview({
        selectedPaths,
        destinationPath,
        mountPath: mountPath ?? "",
        keepVaultStructure
      }),
    [selectedPaths, destinationPath, mountPath, keepVaultStructure]
  );
  const { invalidPaths } = preview;
  const isOverPathLimit = selectedPaths.length > MAX_IMPORT_PATHS;

  const handleImport = async () => {
    if (isOverPathLimit) {
      createNotification({
        type: "error",
        text: `每次导入最多选择 ${MAX_IMPORT_PATHS} 个 Vault 路径`
      });
      return;
    }
    if (!selectedPaths.length) {
      createNotification({
        type: "error",
        text: "请至少选择一个要导入的 Vault 密钥路径"
      });
      return;
    }
    if (!connectionId) {
      createNotification({ type: "error", text: "请选择应用连接" });
      return;
    }
    if (!namespace) {
      createNotification({ type: "error", text: "请选择一个命名空间" });
      return;
    }
    if (!kvMounts.length) {
      createNotification({
        type: "error",
        text: "未找到 Vault 挂载点。请确保已配置 KV 密钥引擎。"
      });
      return;
    }
    if (!mountPath) {
      createNotification({ type: "error", text: "请选择一个密钥引擎" });
      return;
    }

    setIsImporting(true);
    try {
      await onImport({
        vaultPaths: selectedPaths,
        namespace,
        mountPath,
        connectionId,
        keepVaultStructure
      });
      onClose();
    } catch (error) {
      showSecretWriteErrors([{ error }]);
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col space-y-5 overflow-y-auto p-4">
        <VaultConnectionAndNamespaceFields
          appConnections={appConnections}
          connectionId={connectionId}
          onConnectionIdChange={(value) => dispatch({ type: "connection", value })}
          namespace={namespace}
          onNamespaceChange={(value) => dispatch({ type: "namespace", value })}
          namespaceTooltip="Select the Vault namespace containing the secrets you want to import."
          namespaceHelpText="Select the Vault namespace to fetch available mounts"
          idPrefix="vault-secret-import"
        />

        <Field>
          <VaultFieldLabel
            htmlFor="vault-secret-import-mount"
            tooltip="选择 KV 密钥引擎以缩小密钥路径范围。"
            tooltipLabel="Secrets Engine"
          >
            密钥引擎
          </VaultFieldLabel>
          <Combobox
            id="vault-secret-import-mount"
            value={kvMounts.find((mount) => mount.path.replace(/\/$/, "") === mountPath) ?? null}
            onValueChange={(mount) =>
              dispatch({ type: "mount", value: mount.path.replace(/\/$/, "") })
            }
            onClear={() => dispatch({ type: "mount", value: null })}
            options={kvMounts}
            getOptionValue={(mount) => mount.path}
            getOptionLabel={(mount) => mount.path.replace(/\/$/, "")}
            isDisabled={!namespace || mountsQuery.isLoading || !kvMounts.length}
            isLoading={mountsQuery.isLoading}
            isError={mountsQuery.isError}
            placeholder={namespace ? "选择密钥引擎..." : "请先选择命名空间..."}
            searchPlaceholder="搜索密钥引擎..."
            searchAriaLabel="Search Secrets Engine"
            clearAriaLabel="Clear Secrets Engine"
            emptyMessage="未找到 KV 密钥引擎。"
            modal
          />
          <FieldDescription>
            选择 KV 密钥引擎以筛选可用的密钥路径
          </FieldDescription>
        </Field>

        <Field>
          <VaultFieldLabel
            htmlFor="vault-secret-import-paths"
            tooltip="从所选挂载点中选择一个或多个密钥路径导入到 Infisical。"
            tooltipLabel="Vault Secret Path"
          >
            Vault 密钥路径
          </VaultFieldLabel>
          <Combobox
            id="vault-secret-import-paths"
            multiple
            isSelectAll
            value={selectedPathOptions}
            onValueChange={(options) =>
              dispatch({ type: "selection", value: options.map(({ path }) => path) })
            }
            onClear={() => dispatch({ type: "selection", value: [] })}
            options={pathOptions}
            getOptionValue={(option) => option.path}
            getOptionLabel={(option) => option.path}
            isDisabled={!mountPath || vaultSecretPathsQuery.isLoading || !secretPaths.length}
            isLoading={vaultSecretPathsQuery.isLoading}
            isError={vaultSecretPathsQuery.isError}
            placeholder={
              mountPath ? "选择要导入的 Vault 路径..." : "请先选择挂载路径..."
            }
            searchPlaceholder="搜索 Vault 密钥路径..."
            searchAriaLabel="Search Vault secret paths"
            clearAriaLabel="Clear Vault secret paths"
            emptyMessage="未找到 Vault 密钥路径。"
            modal
          />
          <FieldDescription>
            最多选择 {MAX_IMPORT_PATHS} 来自所选挂载点的密钥路径，以导入到 Infisical
          </FieldDescription>
        </Field>

        <Field
          orientation="horizontal"
          className="rounded-md border border-border bg-container px-3.5 py-3"
        >
          <Checkbox
            id="vault-secret-import-keep-structure"
            variant="project"
            isChecked={keepVaultStructure}
            onCheckedChange={(checked) => setKeepVaultStructure(checked === true)}
          />
          <FieldContent>
            <FieldLabel htmlFor="vault-secret-import-keep-structure" className="cursor-pointer">
              保留文件夹结构
            </FieldLabel>
            <FieldDescription>
              在 Infisical 中创建与所选 Vault 密钥路径相匹配的文件夹。
            </FieldDescription>
          </FieldContent>
        </Field>

        {isOverPathLimit && (
          <Alert variant="warning">
            <TriangleAlertIcon />
            <AlertTitle>
              {selectedPaths.length} 个已选密钥路径， {MAX_IMPORT_PATHS} 为最大值
            </AlertTitle>
            <AlertDescription>
              单次导入最多可处理 {MAX_IMPORT_PATHS} 个 Vault 路径。取消选择{" "}
              {selectedPaths.length - MAX_IMPORT_PATHS} 路径
              {selectedPaths.length - MAX_IMPORT_PATHS > 1 ? "s" : ""} 并在另一次运行中导入其余部分。
            </AlertDescription>
          </Alert>
        )}

        {invalidPaths.length > 0 && (
          <Alert variant="warning">
            <TriangleAlertIcon />
            <AlertTitle>
              {invalidPaths.length} 密钥路径
              {invalidPaths.length > 1 ? "无法转为文件夹" : "不能成为文件夹"}
            </AlertTitle>
            <AlertDescription>
              <p>
                Infisical 文件夹名称仅允许使用字母、数字、连字符和下划线。请重命名以下内容 {invalidPaths.length > 1 ? "路径" : "路径"} 在 Vault 中，或在导入时不保留文件夹结构。
              </p>
              <div className="mt-2 flex flex-wrap items-start gap-1">
                {invalidPaths.map((path) => (
                  <Badge
                    isTruncatable
                    key={path}
                    variant="warning"
                    className="font-mono text-foreground/80"
                  >
                    {path}
                  </Badge>
                ))}
              </div>
            </AlertDescription>
          </Alert>
        )}

        {selectedPaths.length > 0 && <VaultImportPreview preview={preview} />}

        {skippedWildcardPaths.length > 0 && (
          <Alert variant="warning">
            <TriangleAlertIcon />
            <AlertTitle>
              {skippedWildcardPaths.length} 密钥路径
              {skippedWildcardPaths.length > 1 ? "为" : "是"} 不可用
            </AlertTitle>
            <AlertDescription>
              <p>
                {skippedWildcardPaths.length} 密钥路径
                {skippedWildcardPaths.length > 1 ? "为" : "是"} 不可选择。Vault 导入不支持通配符（
                <code className="text-warning/80">+</code>）路径。请在 Vault 中更新此应用连接所关联的 AppRole 或令牌的策略，改为授予绝对路径的访问权限。
              </p>
              <div ref={badgeContainerRef} className="mt-2 flex flex-wrap items-start gap-1">
                {visibleSkippedPaths.map((path) => (
                  <Badge key={path} variant="warning" className="font-mono text-foreground/80">
                    {renderWildcardPath(path)}
                  </Badge>
                ))}
                {hiddenCount > 0 && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        aria-label={`再显示 ${hiddenCount} 个不可用的密钥路径`}
                        className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Badge variant="warning" className="cursor-default font-mono">
                          +{hiddenCount} 更多
                        </Badge>
                      </button>
                    </TooltipTrigger>
                    <TooltipContent className="max-w-sm p-2">
                      <div className="flex flex-wrap gap-1">
                        {hiddenSkippedPaths.map((path) => (
                          <Badge
                            isTruncatable
                            key={path}
                            variant="warning"
                            className="font-mono text-foreground/80"
                          >
                            {renderWildcardPath(path)}
                          </Badge>
                        ))}
                      </div>
                    </TooltipContent>
                  </Tooltip>
                )}
              </div>
            </AlertDescription>
          </Alert>
        )}
      </div>

      <SheetFooter className="justify-end border-t">
        <SheetClose asChild>
          <Button variant="ghost">取消</Button>
        </SheetClose>
        <Button
          variant="project"
          onClick={handleImport}
          isPending={isImporting}
          isDisabled={
            !selectedPaths.length ||
            isOverPathLimit ||
            invalidPaths.length > 0 ||
            mountsQuery.isLoading ||
            vaultSecretPathsQuery.isLoading
          }
        >
          导入密钥
        </Button>
      </SheetFooter>
    </>
  );
};

export const VaultSecretImportModal = ({
  isOpen,
  onOpenChange,
  appConnections,
  destinationPath,
  onImport
}: Props) => {
  const [isDirty, setIsDirty] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  const closeSheet = useCallback(() => {
    setIsDirty(false);
    onOpenChange(false);
  }, [onOpenChange]);

  const { confirmDiscard, isDiscardDialogOpen, requestDiscard, setIsDiscardDialogOpen } =
    useDiscardChangesGuard({ isDirty, onDiscard: closeSheet });

  const handleSheetOpenChange = (open: boolean) => {
    if (!open) {
      requestDiscard();
      return;
    }
    onOpenChange(true);
  };

  return (
    <>
      <Sheet open={isOpen} onOpenChange={handleSheetOpenChange}>
        {isOpen && (
          <SheetContent
            className="sm:max-w-2xl"
            isPending={isImporting}
            onOpenAutoFocus={(event) => event.preventDefault()}
          >
            <SheetHeader>
              <SheetTitle className="flex items-center gap-2">
                <div className="flex size-5 items-center justify-center rounded-full bg-foreground/75">
                  <img src="/images/integrations/Vault.png" alt="" className="mt-0.5 size-4" />
                </div>
                从 HashiCorp Vault 导入
              </SheetTitle>
              <SheetDescription>
                选择一个 Vault 命名空间以及一个或多个密钥路径，以将密钥导入当前环境和文件夹。
              </SheetDescription>
            </SheetHeader>
            <Content
              onClose={closeSheet}
              appConnections={appConnections}
              destinationPath={destinationPath}
              onImport={onImport}
              onDirtyChange={setIsDirty}
              isImporting={isImporting}
              setIsImporting={setIsImporting}
            />
          </SheetContent>
        )}
      </Sheet>

      <DiscardChangesAlertDialog
        open={isDiscardDialogOpen}
        onOpenChange={setIsDiscardDialogOpen}
        onDiscard={confirmDiscard}
        title="放弃 Vault 导入？"
        description="您所选的 Vault 命名空间和密钥路径将丢失。"
      />
    </>
  );
};
