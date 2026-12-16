import { ReactNode, useEffect, useRef, useState } from "react";
import {
  CheckIcon,
  ChevronDownIcon,
  CircleCheckIcon,
  CircleXIcon,
  CopyIcon,
  DownloadIcon,
  EllipsisIcon,
  FileSignatureIcon,
  GlobeIcon,
  GlobeLockIcon,
  ImportIcon,
  InfoIcon,
  KeyIcon,
  LinkIcon,
  LockIcon,
  PencilIcon,
  RotateCwIcon,
  SearchIcon,
  TrashIcon,
  UnlockIcon
} from "lucide-react";
import { motion } from "motion/react";
import { twMerge } from "tailwind-merge";

import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import { ProjectPermissionCan } from "@app/components/permissions";
import {
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Checkbox,
  DocumentationLinkBadge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  IconButton,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Pagination,
  SelectedActionBar,
  Skeleton,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TBadgeProps,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import {
  ProjectPermissionActions,
  ProjectPermissionCmekActions,
  ProjectPermissionSub,
  useProject,
  useProjectPermission
} from "@app/context";
import { copyToClipboard } from "@app/helpers/clipboard";
import { formatKmsKeyAlgorithm, kmsKeyUsageOptions } from "@app/helpers/kms";
import {
  getUserTablePreference,
  PreferenceKey,
  setUserTablePreference
} from "@app/helpers/userTablePreferences";
import {
  usePagination,
  usePopUp,
  useResetPageHelper,
  useSlashFocusSearch,
  useTimedReset
} from "@app/hooks";
import {
  useBulkExportCmekPrivateKeys,
  useGetCmeksByProjectId,
  useUpdateCmek
} from "@app/hooks/api/cmeks";
import {
  AsymmetricKeyAlgorithm,
  CmekOrderBy,
  KmsKeyUsage,
  TCmek
} from "@app/hooks/api/cmeks/types";
import { OrderByDirection } from "@app/hooks/api/generic/types";

import { CmekBulkImportModal } from "./CmekBulkImportModal";
import { CmekDecryptModal } from "./CmekDecryptModal";
import { CmekEncryptModal } from "./CmekEncryptModal";
import { CmekExportKeyModal } from "./CmekExportKeyModal";
import { CmekGenerateMacModal } from "./CmekGenerateMacModal";
import { CmekModal } from "./CmekModal";
import { CmekSignModal } from "./CmekSignModal";
import { CmekVerifyMacModal } from "./CmekVerifyMacModal";
import { CmekVerifyModal } from "./CmekVerifyModal";
import { DeleteCmekModal } from "./DeleteCmekModal";
import { cmekKeysToExportJSON, downloadJSON } from "./jsonExport";
import { RotateCmekModal } from "./RotateCmekModal";

const getStatusBadgeProps = (
  isDisabled: boolean
): { variant: TBadgeProps["variant"]; label: string } => {
  if (isDisabled) {
    return { variant: "danger", label: "已禁用" };
  }
  return { variant: "success", label: "启用" };
};

const copyWithNotification = async (value: string, label: string) => {
  try {
    await copyToClipboard(value);
    createNotification({ type: "info", text: `已将 ${label} 复制到剪贴板` });
  } catch {
    createNotification({
      type: "error",
      text: `无法复制 ${label}。请在浏览器中允许剪贴板访问后重试。`
    });
  }
};

const KeyAction = ({
  children,
  onClick,
  disabledReason,
  variant
}: {
  children: ReactNode;
  onClick: () => void;
  disabledReason?: string;
  variant?: "danger";
}) => (
  <Tooltip open={disabledReason ? undefined : false}>
    <TooltipTrigger asChild>
      <DropdownMenuItem
        onClick={onClick}
        isDisabled={Boolean(disabledReason)}
        isDisabledFocusable={Boolean(disabledReason)}
        variant={variant}
      >
        {children}
      </DropdownMenuItem>
    </TooltipTrigger>
    <TooltipContent side="left">{disabledReason}</TooltipContent>
  </Tooltip>
);

export const CmekTable = () => {
  const { currentProject } = useProject();
  const { permission } = useProjectPermission();

  const projectId = currentProject?.id ?? "";

  const {
    offset,
    limit,
    orderBy,
    orderDirection,
    setOrderDirection,
    search,
    debouncedSearch,
    setPage,
    setSearch,
    perPage,
    page,
    setPerPage
  } = usePagination(CmekOrderBy.Name, {
    initPerPage: getUserTablePreference("cmekClientTable", PreferenceKey.PerPage, 20)
  });
  const searchInputRef = useRef<HTMLInputElement>(null);
  useSlashFocusSearch(searchInputRef);

  const handlePerPageChange = (newPerPage: number) => {
    setPerPage(newPerPage);
    setUserTablePreference("cmekClientTable", PreferenceKey.PerPage, newPerPage);
  };

  const { data, isPending, isFetching } = useGetCmeksByProjectId({
    projectId,
    offset,
    limit,
    search: debouncedSearch,
    orderBy,
    orderDirection
  });

  const { keys = [], totalCount = 0 } = data ?? {};
  useResetPageHelper({ totalCount, offset, setPage });

  const [selectedKeyIds, setSelectedKeyIds] = useState<string[]>([]);

  useEffect(() => {
    setSelectedKeyIds([]);
  }, [page]);

  const selectableKeys = keys.filter((k) => !k.isDisabled && k.isExportable);
  const isPageSelected =
    selectableKeys.length > 0 && selectableKeys.every((k) => selectedKeyIds.includes(k.id));
  const isPageIndeterminate =
    !isPageSelected && selectableKeys.some((k) => selectedKeyIds.includes(k.id));

  const [, isCopyingCiphertext, setCopyCipherText] = useTimedReset<string>({
    initialState: "",
    delay: 1000
  });

  const { popUp, handlePopUpOpen, handlePopUpToggle } = usePopUp([
    "upsertKey",
    "deleteKey",
    "rotateKey",
    "encryptData",
    "decryptData",
    "signData",
    "verifyData",
    "generateMac",
    "verifyMac",
    "exportKey",
    "importKeys"
  ] as const);

  const handleSort = () => {
    setOrderDirection((prev) =>
      prev === OrderByDirection.ASC ? OrderByDirection.DESC : OrderByDirection.ASC
    );
  };

  const updateCmek = useUpdateCmek();
  const bulkExportMutation = useBulkExportCmekPrivateKeys();

  const handleDisableCmek = async ({ id: keyId, isDisabled }: TCmek) => {
    await updateCmek.mutateAsync({ keyId, projectId, isDisabled: !isDisabled });
    if (!isDisabled) {
      setSelectedKeyIds((prev) => prev.filter((id) => id !== keyId));
    }
    createNotification({
      text: `密钥已成功${isDisabled ? "enabled" : "disabled"}`,
      type: "success"
    });
  };

  const handleTogglePublicKeyPublished = async ({
    id: keyId,
    name,
    isPublicKeyPublished
  }: TCmek) => {
    await updateCmek.mutateAsync({
      keyId,
      projectId,
      isPublicKeyPublished: !isPublicKeyPublished
    });
    createNotification({
      text: `“${name}”的公钥 ${isPublicKeyPublished ? "unpublished" : "published"}`,
      type: "success"
    });
  };

  const handleBulkExport = async () => {
    if (selectedKeyIds.length > 100) {
      createNotification({ text: "单次最多只能导出 100 个密钥", type: "error" });
      return;
    }

    const { keys: exportedKeys } = await bulkExportMutation.mutateAsync({
      keyIds: selectedKeyIds
    });

    try {
      const exportData = cmekKeysToExportJSON(exportedKeys);
      downloadJSON(exportData, `kms-keys-export-${new Date().toISOString().slice(0, 10)}.json`);
      setSelectedKeyIds([]);
      createNotification({
        text: `已成功导出 ${exportedKeys.length} 个密钥`,
        type: "success"
      });
    } catch {
      createNotification({ text: "导出密钥失败", type: "error" });
    }
  };

  const cannotEditKey = permission.cannot(
    ProjectPermissionCmekActions.Edit,
    ProjectPermissionSub.Cmek
  );
  const cannotDeleteKey = permission.cannot(
    ProjectPermissionCmekActions.Delete,
    ProjectPermissionSub.Cmek
  );
  const cannotEncryptData = permission.cannot(
    ProjectPermissionCmekActions.Encrypt,
    ProjectPermissionSub.Cmek
  );
  const cannotDecryptData = permission.cannot(
    ProjectPermissionCmekActions.Decrypt,
    ProjectPermissionSub.Cmek
  );
  const cannotSignData = permission.cannot(
    ProjectPermissionCmekActions.Sign,
    ProjectPermissionSub.Cmek
  );
  const cannotVerifyData = permission.cannot(
    ProjectPermissionCmekActions.Verify,
    ProjectPermissionSub.Cmek
  );
  const cannotGenerateMac = permission.cannot(
    ProjectPermissionCmekActions.GenerateMac,
    ProjectPermissionSub.Cmek
  );
  const cannotVerifyMac = permission.cannot(
    ProjectPermissionCmekActions.VerifyMac,
    ProjectPermissionSub.Cmek
  );
  const cannotRotateKey = permission.cannot(
    ProjectPermissionCmekActions.Rotate,
    ProjectPermissionSub.Cmek
  );
  const cannotExportPrivateKey = permission.cannot(
    ProjectPermissionCmekActions.ExportPrivateKey,
    ProjectPermissionSub.Cmek
  );
  const cannotPublishPublicKey =
    cannotEditKey ||
    permission.cannot(ProjectPermissionCmekActions.PublishPublicKey, ProjectPermissionSub.Cmek);
  const cannotReadKey = permission.cannot(
    ProjectPermissionCmekActions.Read,
    ProjectPermissionSub.Cmek
  );

  return (
    <motion.div
      key="kms-keys-tab"
      transition={{ duration: 0.15 }}
      initial={{ opacity: 0, translateX: 30 }}
      animate={{ opacity: 1, translateX: 0 }}
      exit={{ opacity: 0, translateX: 30 }}
    >
      <SelectedActionBar
        selectedCount={selectedKeyIds.length}
        onClearSelection={() => setSelectedKeyIds([])}
      >
        <ProjectPermissionCan
          I={ProjectPermissionCmekActions.ExportPrivateKey}
          a={ProjectPermissionSub.Cmek}
          renderTooltip
        >
          {(isAllowed) => (
            <Tooltip>
              <TooltipTrigger asChild>
                <span>
                  <Button
                    variant="project"
                    size="xs"
                    onClick={handleBulkExport}
                    isDisabled={!isAllowed}
                    isPending={bulkExportMutation.isPending}
                  >
                    <DownloadIcon className="mr-1 size-4" />
                    导出
                  </Button>
                </span>
              </TooltipTrigger>
              <TooltipContent>
                {isAllowed
                  ? "将所有选中的密钥导出为 JSON 文件"
                  : "您无权导出密钥"}
              </TooltipContent>
            </Tooltip>
          )}
        </ProjectPermissionCan>
      </SelectedActionBar>

      <Card>
        <CardHeader>
          <CardTitle>
            密钥
            <DocumentationLinkBadge href="https://infisical.com/docs/documentation/platform/kms/keys" />
          </CardTitle>
          <CardDescription>管理密钥并执行加密操作。</CardDescription>
          <CardAction>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="project">
                  <ChevronDownIcon />
                  添加密钥
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <ProjectPermissionCan
                  I={ProjectPermissionActions.Create}
                  a={ProjectPermissionSub.Cmek}
                >
                  {(isAllowed) => (
                    <Tooltip open={!isAllowed ? undefined : false}>
                      <TooltipTrigger className="block w-full">
                        <DropdownMenuItem
                          onClick={() => handlePopUpOpen("upsertKey", null)}
                          isDisabled={!isAllowed}
                        >
                          <KeyIcon className="size-4" />
                          创建密钥
                        </DropdownMenuItem>
                      </TooltipTrigger>
                      <TooltipContent side="left">访问受限</TooltipContent>
                    </Tooltip>
                  )}
                </ProjectPermissionCan>
                <ProjectPermissionCan
                  I={ProjectPermissionActions.Create}
                  a={ProjectPermissionSub.Cmek}
                >
                  {(isAllowed) => (
                    <Tooltip open={!isAllowed ? undefined : false}>
                      <TooltipTrigger className="block w-full">
                        <DropdownMenuItem
                          onClick={() => handlePopUpOpen("importKeys")}
                          isDisabled={!isAllowed}
                        >
                          <ImportIcon className="size-4" />
                          导入密钥
                        </DropdownMenuItem>
                      </TooltipTrigger>
                      <TooltipContent side="left">访问受限</TooltipContent>
                    </Tooltip>
                  )}
                </ProjectPermissionCan>
              </DropdownMenuContent>
            </DropdownMenu>
          </CardAction>
        </CardHeader>
        <CardContent>
          <div className="mb-4 flex items-center gap-2">
            <InputGroup className="flex-1">
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
              <InputGroupInput
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                }}
                ref={searchInputRef}
                placeholder="按名称或 ID 搜索密钥..."
              />
            </InputGroup>
            {isFetching && <Spinner size="xs" label="正在加载密钥" />}
          </div>

          {!isPending && keys.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>
                  {debouncedSearch.trim().length > 0
                    ? "没有匹配搜索筛选条件的密钥"
                    : "此项目尚未添加任何密钥"}
                </EmptyTitle>
                <EmptyDescription>
                  {debouncedSearch.trim().length > 0
                    ? "试试其他搜索词。"
                    : "添加密钥以开始使用。"}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-5">
                    <Checkbox
                      id="cmek-page-select"
                      isChecked={isPageSelected || isPageIndeterminate}
                      isIndeterminate={isPageIndeterminate}
                      isDisabled={selectableKeys.length === 0}
                      variant="project"
                      onCheckedChange={() => {
                        if (isPageSelected) {
                          setSelectedKeyIds((prev) =>
                            prev.filter((id) => !selectableKeys.find((k) => k.id === id))
                          );
                        } else {
                          setSelectedKeyIds((prev) => {
                            const merged = [
                              ...new Set([...prev, ...selectableKeys.map((k) => k.id)])
                            ];
                            return merged.slice(0, 100);
                          });
                        }
                      }}
                    />
                  </TableHead>
                  <TableHead onClick={handleSort} className="cursor-pointer">
                    名称
                    <ChevronDownIcon
                      className={twMerge(
                        "ml-1 inline-block size-4 transition-transform",
                        orderDirection === OrderByDirection.DESC && "rotate-180"
                      )}
                    />
                  </TableHead>
                  <TableHead>密钥 ID</TableHead>
                  <TableHead>密钥用途</TableHead>
                  <TableHead>算法</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead>版本</TableHead>
                  <TableHead className="w-5" />
                  <TableHead variant="action" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {isPending &&
                  Array.from({ length: 5 }).map((_, i) => (
                    // eslint-disable-next-line react/no-array-index-key
                    <TableRow key={`skeleton-${i}`}>
                      {Array.from({ length: 9 }).map((__, j) => (
                        // eslint-disable-next-line react/no-array-index-key
                        <TableCell key={j}>
                          <Skeleton className="h-4 w-full" />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                {!isPending &&
                  keys.map((cmek) => {
                    const {
                      name,
                      id,
                      version,
                      description,
                      algorithm,
                      isDisabled,
                      isExportable,
                      hasDeleteProtection,
                      keyUsage,
                      isPublicKeyPublished,
                      kid,
                      jwksUrl
                    } = cmek;
                    // A disabled key's URL returns 404, so it isn't shown as public
                    const isPublicKeyServed = isPublicKeyPublished && !isDisabled;
                    const { variant, label } = getStatusBadgeProps(isDisabled);
                    const isSelected = selectedKeyIds.includes(id);

                    const isAsymmetricKey = Object.values(AsymmetricKeyAlgorithm).includes(
                      algorithm as AsymmetricKeyAlgorithm
                    );
                    // unexportable asymmetric keys can still surface their public key in the export modal
                    const cannotExportKey = isAsymmetricKey
                      ? (cannotExportPrivateKey || !isExportable) && cannotReadKey
                      : cannotExportPrivateKey || !isExportable;
                    const disabledKeyReason = isDisabled ? "This key is disabled" : undefined;
                    let exportDisabledReason = disabledKeyReason;
                    if (cannotExportKey) {
                      exportDisabledReason =
                        cannotExportPrivateKey && (!isAsymmetricKey || cannotReadKey)
                          ? "Access Restricted"
                          : "This key was created as non-exportable";
                    }
                    let deleteDisabledReason: string | undefined;
                    if (cannotDeleteKey) {
                      deleteDisabledReason = "Access Restricted";
                    } else if (hasDeleteProtection) {
                      deleteDisabledReason =
                        "Disable delete protection on this key before deleting it";
                    }

                    return (
                      <TableRow
                        key={`cmek-${id}`}
                        className="group"
                        data-state={isSelected ? "selected" : undefined}
                        onMouseLeave={() => setCopyCipherText("")}
                      >
                        <TableCell>
                          {isDisabled || !isExportable ? (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="inline-flex">
                                  <Checkbox
                                    id={`select-cmek-${id}`}
                                    isChecked={false}
                                    isDisabled
                                    variant="project"
                                  />
                                </span>
                              </TooltipTrigger>
                              <TooltipContent>
                                {isDisabled
                                  ? "无法导出已禁用的密钥"
                                  : "此密钥创建时设为不可导出"}
                              </TooltipContent>
                            </Tooltip>
                          ) : (
                            <Checkbox
                              id={`select-cmek-${id}`}
                              isChecked={isSelected}
                              variant="project"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!isSelected && selectedKeyIds.length >= 100) {
                                  createNotification({
                                    text: "单次最多只能选择 100 个密钥",
                                    type: "error"
                                  });
                                  return;
                                }
                                setSelectedKeyIds((prev) =>
                                  isSelected ? prev.filter((k) => k !== id) : [...prev, id]
                                );
                              }}
                            />
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {name}
                            {description && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <InfoIcon className="size-3.5 text-muted opacity-0 transition-all group-hover:opacity-100" />
                                </TooltipTrigger>
                                <TooltipContent>{description}</TooltipContent>
                              </Tooltip>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center">
                            <span className="font-mono text-xs">{id}</span>
                            <IconButton
                              aria-label="复制密钥 ID"
                              variant="ghost"
                              size="xs"
                              className="invisible ml-2 group-hover:visible"
                              onClick={async () => {
                                if (!(await copyToClipboardOrNotify(id))) return;
                                setCopyCipherText("Copied");
                              }}
                            >
                              {isCopyingCiphertext ? (
                                <CheckIcon className="size-4" />
                              ) : (
                                <CopyIcon className="size-4" />
                              )}
                            </IconButton>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {kmsKeyUsageOptions[keyUsage].label}
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <InfoIcon className="size-3.5 text-muted opacity-0 transition-all group-hover:opacity-100" />
                              </TooltipTrigger>
                              <TooltipContent>
                                {kmsKeyUsageOptions[keyUsage].tooltip}
                              </TooltipContent>
                            </Tooltip>
                          </div>
                        </TableCell>
                        <TableCell>{formatKmsKeyAlgorithm(algorithm)}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Badge variant={variant}>{label}</Badge>
                            {isPublicKeyServed && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Badge variant="info">公开</Badge>
                                </TooltipTrigger>
                                <TooltipContent>
                                  {jwksUrl
                                    ? `公钥已发布于 ${jwksUrl}`
                                    : "公钥已发布"}
                                </TooltipContent>
                              </Tooltip>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>{version}</TableCell>
                        <TableCell>
                          {!isExportable && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <LockIcon className="size-4 text-muted" />
                              </TooltipTrigger>
                              <TooltipContent>
                                此密钥创建时设为不可导出
                              </TooltipContent>
                            </Tooltip>
                          )}
                        </TableCell>
                        <TableCell variant="action">
                          <div className="flex justify-end">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <IconButton variant="ghost" size="sm" aria-label="更多选项">
                                  <EllipsisIcon className="size-4" />
                                </IconButton>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="min-w-[160px]">
                                {keyUsage === KmsKeyUsage.ENCRYPT_DECRYPT && (
                                  <>
                                    <KeyAction
                                      onClick={() => handlePopUpOpen("encryptData", cmek)}
                                      disabledReason={
                                        cannotEncryptData ? "Access Restricted" : disabledKeyReason
                                      }
                                    >
                                      <LockIcon className="mr-2 size-4" />
                                      加密数据
                                    </KeyAction>
                                    <KeyAction
                                      onClick={() => handlePopUpOpen("decryptData", cmek)}
                                      disabledReason={
                                        cannotDecryptData ? "Access Restricted" : disabledKeyReason
                                      }
                                    >
                                      <UnlockIcon className="mr-2 size-4" />
                                      解密数据
                                    </KeyAction>
                                  </>
                                )}
                                {keyUsage === KmsKeyUsage.SIGN_VERIFY && (
                                  <>
                                    <KeyAction
                                      onClick={() => handlePopUpOpen("signData", cmek)}
                                      disabledReason={
                                        cannotSignData ? "Access Restricted" : disabledKeyReason
                                      }
                                    >
                                      <FileSignatureIcon className="mr-2 size-4" />
                                      签名数据
                                    </KeyAction>
                                    <KeyAction
                                      onClick={() => handlePopUpOpen("verifyData", cmek)}
                                      disabledReason={
                                        cannotVerifyData ? "Access Restricted" : disabledKeyReason
                                      }
                                    >
                                      <CircleCheckIcon className="mr-2 size-4" />
                                      验证数据
                                    </KeyAction>
                                    {kid && (
                                      <KeyAction
                                        onClick={() => handleTogglePublicKeyPublished(cmek)}
                                        disabledReason={
                                          cannotPublishPublicKey ? "Access Restricted" : undefined
                                        }
                                      >
                                        {isPublicKeyPublished ? (
                                          <GlobeLockIcon className="mr-2 size-4" />
                                        ) : (
                                          <GlobeIcon className="mr-2 size-4" />
                                        )}
                                        {isPublicKeyPublished ? "取消发布" : "发布"} 公钥
                                      </KeyAction>
                                    )}
                                    {isPublicKeyServed && jwksUrl && (
                                      <KeyAction
                                        onClick={() => copyWithNotification(jwksUrl, "JWKS URL")}
                                      >
                                        <LinkIcon className="mr-2 size-4" />
                                        复制 JWKS URL
                                      </KeyAction>
                                    )}
                                    {isPublicKeyServed && kid && (
                                      <KeyAction onClick={() => copyWithNotification(kid, "kid")}>
                                        <CopyIcon className="mr-2 size-4" />
                                        复制 kid
                                      </KeyAction>
                                    )}
                                  </>
                                )}
                                {keyUsage === KmsKeyUsage.GENERATE_VERIFY_MAC && (
                                  <>
                                    <KeyAction
                                      onClick={() => handlePopUpOpen("generateMac", cmek)}
                                      disabledReason={
                                        cannotGenerateMac ? "Access Restricted" : disabledKeyReason
                                      }
                                    >
                                      <FileSignatureIcon className="mr-2 size-4" />
                                      生成 MAC
                                    </KeyAction>
                                    <KeyAction
                                      onClick={() => handlePopUpOpen("verifyMac", cmek)}
                                      disabledReason={
                                        cannotVerifyMac ? "Access Restricted" : disabledKeyReason
                                      }
                                    >
                                      <CircleCheckIcon className="mr-2 size-4" />
                                      验证 MAC
                                    </KeyAction>
                                  </>
                                )}
                                <KeyAction
                                  onClick={() => handlePopUpOpen("exportKey", cmek)}
                                  disabledReason={exportDisabledReason}
                                >
                                  <DownloadIcon className="mr-2 size-4" />
                                  导出密钥
                                </KeyAction>
                                <KeyAction
                                  onClick={() => handlePopUpOpen("upsertKey", cmek)}
                                  disabledReason={cannotEditKey ? "Access Restricted" : undefined}
                                >
                                  <PencilIcon className="mr-2 size-4" />
                                  编辑密钥
                                </KeyAction>
                                {keyUsage === KmsKeyUsage.ENCRYPT_DECRYPT && (
                                  <KeyAction
                                    onClick={() => handlePopUpOpen("rotateKey", cmek)}
                                    disabledReason={
                                      cannotRotateKey ? "Access Restricted" : disabledKeyReason
                                    }
                                  >
                                    <RotateCwIcon className="mr-2 size-4" />
                                    轮换密钥
                                  </KeyAction>
                                )}
                                <KeyAction
                                  onClick={() => handleDisableCmek(cmek)}
                                  disabledReason={cannotEditKey ? "Access Restricted" : undefined}
                                >
                                  {isDisabled ? (
                                    <CircleCheckIcon className="mr-2 size-4" />
                                  ) : (
                                    <CircleXIcon className="mr-2 size-4" />
                                  )}
                                  {isDisabled ? "启用" : "禁用"} 密钥
                                </KeyAction>
                                <KeyAction
                                  onClick={() => handlePopUpOpen("deleteKey", cmek)}
                                  disabledReason={deleteDisabledReason}
                                  variant="danger"
                                >
                                  <TrashIcon className="mr-2 size-4" />
                                  删除密钥
                                </KeyAction>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
              </TableBody>
            </Table>
          )}

          {!isPending && totalCount > 0 && (
            <Pagination
              className="mt-4"
              count={totalCount}
              page={page}
              perPage={perPage}
              onChangePage={setPage}
              onChangePerPage={handlePerPageChange}
            />
          )}
        </CardContent>
      </Card>

      <DeleteCmekModal
        isOpen={popUp.deleteKey.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("deleteKey", isOpen)}
        cmek={popUp.deleteKey.data as TCmek}
        onDeleted={(deletedKeyId) =>
          setSelectedKeyIds((prev) => prev.filter((id) => id !== deletedKeyId))
        }
      />
      <CmekModal
        isOpen={popUp.upsertKey.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("upsertKey", isOpen)}
        cmek={popUp.upsertKey.data as TCmek | null}
      />
      <RotateCmekModal
        isOpen={popUp.rotateKey.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("rotateKey", isOpen)}
        cmek={popUp.rotateKey.data as TCmek}
      />
      <CmekEncryptModal
        isOpen={popUp.encryptData.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("encryptData", isOpen)}
        cmek={popUp.encryptData.data as TCmek}
      />
      <CmekDecryptModal
        isOpen={popUp.decryptData.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("decryptData", isOpen)}
        cmek={popUp.decryptData.data as TCmek}
      />
      <CmekSignModal
        isOpen={popUp.signData.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("signData", isOpen)}
        cmek={popUp.signData.data as TCmek}
      />
      <CmekVerifyModal
        isOpen={popUp.verifyData.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("verifyData", isOpen)}
        cmek={popUp.verifyData.data as TCmek}
      />
      <CmekGenerateMacModal
        isOpen={popUp.generateMac.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("generateMac", isOpen)}
        cmek={popUp.generateMac.data as TCmek}
      />
      <CmekVerifyMacModal
        isOpen={popUp.verifyMac.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("verifyMac", isOpen)}
        cmek={popUp.verifyMac.data as TCmek}
      />
      <CmekExportKeyModal
        isOpen={popUp.exportKey.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("exportKey", isOpen)}
        cmek={popUp.exportKey.data as TCmek}
      />
      <CmekBulkImportModal
        isOpen={popUp.importKeys.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("importKeys", isOpen)}
        projectId={projectId}
      />
    </motion.div>
  );
};
