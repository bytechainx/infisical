import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertTriangleIcon,
  CircleCheckIcon,
  CircleDashedIcon,
  CircleSlashIcon,
  ClockIcon,
  CopyIcon,
  EllipsisVerticalIcon,
  InfoIcon,
  PencilIcon,
  PlusIcon,
  ShieldAlertIcon,
  ShieldOffIcon,
  Trash2Icon
} from "lucide-react";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertTitle,
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Checkbox,
  CopyButton,
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DocumentationLinkBadge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  IconButton,
  Input,
  Label,
  Pagination,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { copyToClipboard } from "@app/helpers/clipboard";
import {
  useCreateEncryptionKeyRotation,
  useDeleteExpiringEncryptionKey,
  useDeleteStagedEncryptionKey,
  useGetEncryptionKeyRotations,
  useGetEncryptionRootKey,
  useUpdateEncryptionKeyName
} from "@app/hooks/api";
import {
  RootKeyEncryptionStrategy,
  TCreatedEncryptionKeyRotation
} from "@app/hooks/api/admin/types";

const ROTATION_DOCS_URL =
  "https://infisical.com/docs/self-hosting/guides/rotating-the-encryption-key";

const MAX_KEY_NAME_LENGTH = 64;

const formatShortKeyId = (label: string) => label.slice(0, 8);

const renameKeySchema = z.object({
  name: z
    .string()
    .trim()
    .max(MAX_KEY_NAME_LENGTH, `标签不能超过 ${MAX_KEY_NAME_LENGTH} 个字符`)
});

type TRenameKeyForm = z.infer<typeof renameKeySchema>;

type TEditingKey = {
  label: string;
  name: string | null;
};

const renderKeyIdentity = (label: string | null, name: string | null) => {
  if (name) {
    return <span className="truncate text-foreground">{name}</span>;
  }

  if (label) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="font-mono text-muted">{formatShortKeyId(label)}</span>
        </TooltipTrigger>
        <TooltipContent className="font-mono text-xs">ID： {label}</TooltipContent>
      </Tooltip>
    );
  }

  return <span className="text-muted">未加标签</span>;
};

const renderKeyReference = (
  key: { label: string | null; name: string | null },
  fallback: string,
  options?: { prefixId?: boolean }
) => {
  if (key.name) {
    return <span className="font-medium text-foreground">{key.name}</span>;
  }

  if (key.label) {
    if (options?.prefixId) {
      return (
        <>
          ID 为 <span className="font-mono text-foreground">{key.label}</span>
        </>
      );
    }
    return <span className="font-mono text-foreground">{key.label}</span>;
  }

  return fallback;
};

export const EncryptionKeyRotationSection = () => {
  const { data: rootKey, isPending, isError } = useGetEncryptionRootKey();
  const { mutateAsync: createRotation, isPending: isCreating } = useCreateEncryptionKeyRotation();
  const { mutateAsync: updateKeyName, isPending: isUpdatingName } = useUpdateEncryptionKeyName();
  const { mutateAsync: deleteStagedKey, isPending: isDiscarding } = useDeleteStagedEncryptionKey();
  const { mutateAsync: deleteExpiringKey, isPending: isRemoving } =
    useDeleteExpiringEncryptionKey();

  const [generatedKey, setGeneratedKey] = useState<TCreatedEncryptionKeyRotation | null>(null);
  const [editingKey, setEditingKey] = useState<TEditingKey | null>(null);
  const [isDeactivateOpen, setIsDeactivateOpen] = useState(false);
  const [acceptsKeyReplacement, setAcceptsKeyReplacement] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [overrideStraggler, setOverrideStraggler] = useState(false);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const { data: rotationsPage } = useGetEncryptionKeyRotations({
    offset: (page - 1) * perPage,
    limit: perPage
  });

  const renameForm = useForm<TRenameKeyForm>({
    resolver: zodResolver(renameKeySchema),
    defaultValues: { name: "" }
  });

  const newKeyLabelForm = useForm<TRenameKeyForm>({
    resolver: zodResolver(renameKeySchema),
    defaultValues: { name: "" }
  });

  if (isError || (!isPending && !rootKey)) {
    return (
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>
            根加密密钥
            <DocumentationLinkBadge href={ROTATION_DOCS_URL} />
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Alert variant="warning">
            <AlertTriangleIcon />
            <AlertTitle>无法加载加密状态</AlertTitle>
            <AlertDescription>
              请重新加载页面后重试。在此不可用期间，您无法在此处生成、丢弃或移除加密密钥。
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  if (isPending || !rootKey) return null;

  const isHsmManaged = rootKey.encryptionStrategy === RootKeyEncryptionStrategy.HSM;

  const closeGeneratedDialog = () => {
    setGeneratedKey(null);
    newKeyLabelForm.reset({ name: "" });
    setAcceptsKeyReplacement(false);
  };

  const handleGenerate = async () => {
    const rotation = await createRotation({ replaceStaged: Boolean(rootKey.staged) });
    setAcceptsKeyReplacement(false);
    newKeyLabelForm.reset({ name: "" });
    setGeneratedKey(rotation);
  };

  const handleConfirmStoredKey = async ({ name }: TRenameKeyForm) => {
    if (!generatedKey) return;
    const trimmedName = name.trim();
    if (trimmedName) {
      try {
        await updateKeyName({ label: generatedKey.label, name: trimmedName });
      } catch {
        return;
      }
    }
    closeGeneratedDialog();
  };

  const openRenameDialog = (target: TEditingKey) => {
    renameForm.reset({ name: target.name ?? "" });
    setEditingKey(target);
  };

  const closeRenameDialog = () => {
    setEditingKey(null);
    renameForm.reset({ name: "" });
  };

  const handleRenameSubmit = async ({ name }: TRenameKeyForm) => {
    if (!editingKey) return;
    const normalized = name.trim() || null;
    try {
      await updateKeyName({ label: editingKey.label, name: normalized });
    } catch {
      return;
    }
    createNotification({
      type: "success",
      text: normalized ? "加密密钥标签已更新。" : "加密密钥标签已移除。"
    });
    closeRenameDialog();
  };

  const handleCopyKeyId = async (label: string) => {
    try {
      await copyToClipboard(label);
      createNotification({ type: "info", text: "密钥 ID 已复制到剪贴板。" });
    } catch {
      createNotification({ type: "error", text: "复制密钥 ID 到剪贴板失败。" });
    }
  };

  const handleDiscard = async () => {
    if (!rootKey.staged?.label) return;
    await deleteStagedKey({ label: rootKey.staged.label });
    createNotification({ type: "success", text: "已生成的加密密钥已被丢弃。" });
  };

  const closeDeactivateDialog = () => {
    setIsDeactivateOpen(false);
    setAcknowledged(false);
    setOverrideStraggler(false);
  };

  const handleRemoveExpiring = async () => {
    if (!rootKey.expiring?.label) return;
    try {
      await deleteExpiringKey({
        label: rootKey.expiring.label,
        force: overrideStraggler
      });
    } catch {
      return;
    }
    closeDeactivateDialog();
    createNotification({ type: "success", text: "先前的加密密钥已停用。" });
  };

  return (
    <>
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>
            根加密密钥
            <DocumentationLinkBadge href={ROTATION_DOCS_URL} />
          </CardTitle>
          <CardDescription>
            轮换保护此实例中所有密钥的密钥。每个密钥在移除后仍会保留在此处，以便您确定恢复的备份需要哪个归档密钥。
          </CardDescription>
          {!isHsmManaged && (
            <CardAction>
              <Button size="lg" onClick={handleGenerate} isPending={isCreating}>
                <PlusIcon />
                生成新密钥
              </Button>
            </CardAction>
          )}
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {isHsmManaged && (
            <Alert variant="warning">
              <AlertTriangleIcon />
              <AlertDescription>
                此实例使用 HSM 封装其根密钥，因此没有可轮换的环境变量。请在 HSM 本身上轮换密钥，或先将加密策略切换为软件加密。
              </AlertDescription>
            </Alert>
          )}

          {rootKey.expiring && (
            <Alert variant="warning">
              <ShieldAlertIcon />
              <AlertTitle>根加密密钥轮换进行中</AlertTitle>
              <AlertDescription>
                <p>
                  先前的密钥仍处于活动状态。将所有实例迁移至新加密密钥后，即可安全移除此密钥。{" "}
                  <button
                    type="button"
                    className="cursor-pointer underline underline-offset-4 hover:text-foreground"
                    onClick={() => setIsDeactivateOpen(true)}
                  >
                    立即停用
                  </button>
                </p>
              </AlertDescription>
            </Alert>
          )}

          {(rootKey.staged || (rotationsPage?.rotations.length ?? 0) > 0) && (
            <div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>标签</TableHead>
                    <TableHead>生效时间</TableHead>
                    <TableHead>状态</TableHead>
                    <TableHead variant="action" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {/* Pinned rather than a row of the list: a staged key has never encrypted anything,
                      so it is deliberately absent from the history the recovery path reads. */}
                  {rootKey.staged && page === 1 && (
                    <TableRow key="staged">
                      <TableCell>
                        {renderKeyIdentity(rootKey.staged.label, rootKey.staged.name)}
                      </TableCell>
                      <TableCell className="text-foreground/50">
                        已生成 {new Date(rootKey.staged.createdAt).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <Badge variant="info">
                          <CircleDashedIcon />
                          已暂存，尚未应用
                        </Badge>
                      </TableCell>
                      <TableCell variant="action">
                        <div className="flex justify-end">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <IconButton aria-label="选项" size="xs" variant="ghost">
                                <EllipsisVerticalIcon />
                              </IconButton>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent sideOffset={2} align="end">
                              {rootKey.staged.label && (
                                <>
                                  <DropdownMenuItem
                                    onClick={() =>
                                      openRenameDialog({
                                        label: rootKey.staged!.label!,
                                        name: rootKey.staged!.name
                                      })
                                    }
                                  >
                                    <PencilIcon />
                                    {rootKey.staged.name ? "编辑标签" : "添加标签"}
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => handleCopyKeyId(rootKey.staged!.label!)}
                                  >
                                    <CopyIcon />
                                    复制密钥 ID
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                </>
                              )}
                              <DropdownMenuItem
                                variant="danger"
                                isDisabled={!rootKey.staged.label || isDiscarding}
                                onClick={handleDiscard}
                              >
                                <Trash2Icon />
                                放弃密钥
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                  {rotationsPage?.rotations.map((entry) => {
                    const isExpiringRow = rootKey.expiring?.label === entry.label;
                    return (
                      <TableRow key={entry.label + entry.activatedAt}>
                        <TableCell>{renderKeyIdentity(entry.label, entry.name)}</TableCell>
                        <TableCell>{new Date(entry.activatedAt).toLocaleString()}</TableCell>
                        <TableCell>
                          {!entry.supersededAt && (
                            <Badge variant="success">
                              <CircleCheckIcon />
                              启用
                            </Badge>
                          )}
                          {entry.supersededAt &&
                            !entry.retiredAt &&
                            (isExpiringRow && rootKey.expiring ? (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Badge variant="warning">
                                    <ClockIcon />
                                    到期{" "}
                                    {new Date(rootKey.expiring.expiresAt).toLocaleDateString()}
                                  </Badge>
                                </TooltipTrigger>
                                <TooltipContent>
                                  自动移除时间：{" "}
                                  {new Date(rootKey.expiring.expiresAt).toLocaleString()}
                                </TooltipContent>
                              </Tooltip>
                            ) : (
                              <Badge variant="neutral">
                                <ClockIcon />
                                即将过期
                              </Badge>
                            ))}
                          {entry.retiredAt && (
                            <Badge variant="neutral">
                              <CircleSlashIcon />
                              已移除
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell variant="action">
                          <div className="flex justify-end">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <IconButton aria-label="选项" size="xs" variant="ghost">
                                  <EllipsisVerticalIcon />
                                </IconButton>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent sideOffset={2} align="end">
                                <DropdownMenuItem
                                  onClick={() =>
                                    openRenameDialog({ label: entry.label, name: entry.name })
                                  }
                                >
                                  <PencilIcon />
                                  {entry.name ? "编辑标签" : "添加标签"}
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleCopyKeyId(entry.label)}>
                                  <CopyIcon />
                                  复制密钥 ID
                                </DropdownMenuItem>
                                {isExpiringRow && (
                                  <>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      variant="danger"
                                      onClick={() => setIsDeactivateOpen(true)}
                                    >
                                      <ShieldOffIcon />
                                      停用密钥
                                    </DropdownMenuItem>
                                  </>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              {(rotationsPage?.totalCount ?? 0) > perPage && (
                <Pagination
                  count={rotationsPage?.totalCount ?? 0}
                  page={page}
                  perPage={perPage}
                  onChangePage={setPage}
                  onChangePerPage={(rows) => {
                    setPerPage(rows);
                    setPage(1);
                  }}
                />
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {rootKey.expiring && (
        <AlertDialog
          open={isDeactivateOpen}
          onOpenChange={(open) => {
            if (isRemoving) return;
            if (open) setIsDeactivateOpen(true);
            else closeDeactivateDialog();
          }}
        >
          <AlertDialogContent className="sm:max-w-xl!">
            <AlertDialogHeader>
              <AlertDialogTitle>停用之前的密钥</AlertDialogTitle>
              <AlertDialogDescription>
                该密钥 {renderKeyReference(rootKey.expiring, "from your last rotation")} 将无法再打开此数据库。它会保留在密钥历史记录中，以便您辨别恢复的备份需要哪个已归档的密钥。
              </AlertDialogDescription>
            </AlertDialogHeader>

            {rootKey.expiring.lastResolvedAt ? (
              <Alert variant="warning">
                <AlertTriangleIcon />
                <AlertTitle>可能仍有实例正在使用此密钥运行</AlertTitle>
                <AlertDescription>
                  上次在其上启动了一个{" "}
                  {new Date(rootKey.expiring.lastResolvedAt).toLocaleString()}。那是该密钥最后一次被使用的时间。继续前请检查您的集群实例：任何尚未重启并切换到新密钥的实例都将启动失败。
                </AlertDescription>
              </Alert>
            ) : (
              <Alert variant="success">
                <CircleCheckIcon />
                <AlertTitle>此密钥上没有正在运行的实例</AlertTitle>
                <AlertDescription>
                  自轮换以来尚无实例使用它启动。尚未重启的实例不会上报状态。
                </AlertDescription>
              </Alert>
            )}

            <div className="flex flex-col gap-3">
              {rootKey.expiring.lastResolvedAt && (
                <div className="flex items-start gap-2">
                  <Checkbox
                    id="override-straggler"
                    variant="warning"
                    isChecked={overrideStraggler}
                    onCheckedChange={(value) => setOverrideStraggler(value === true)}
                  />
                  <Label htmlFor="override-straggler" className="text-xs font-normal text-label">
                    我已确认没有 Infisical 实例仍在使用旧密钥运行，并且我理解任何未配置新密钥的实例在下次重启时都将失败。
                  </Label>
                </div>
              )}
              <div className="flex items-start gap-2">
                <Checkbox
                  id="ack-remove-old-key"
                  variant="warning"
                  isChecked={acknowledged}
                  onCheckedChange={(value) => setAcknowledged(value === true)}
                />
                <Label htmlFor="ack-remove-old-key" className="text-xs font-normal text-label">
                  我已将旧密钥归档到可恢复的位置。此轮换之前进行的数据库备份只能使用该旧密钥打开，且无法从此页面恢复。
                </Label>
              </div>
            </div>

            <AlertDialogFooter>
              <AlertDialogCancel isDisabled={isRemoving}>取消</AlertDialogCancel>
              <Button
                variant="danger"
                size="sm"
                isDisabled={
                  !acknowledged ||
                  !rootKey.expiring.label ||
                  (Boolean(rootKey.expiring.lastResolvedAt) && !overrideStraggler)
                }
                isPending={isRemoving}
                onClick={handleRemoveExpiring}
              >
                停用密钥
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}

      <Dialog
        open={Boolean(editingKey)}
        onOpenChange={(open) => {
          if (!open) closeRenameDialog();
        }}
      >
        <DialogContent isPending={isUpdatingName}>
          <DialogHeader>
            <DialogTitle>
              {editingKey?.name ? "编辑加密密钥标签" : "添加加密密钥标签"}
            </DialogTitle>
            <DialogDescription>
              为此密钥指定易于识别的标签，以便在轮换历史中加以区分。
            </DialogDescription>
          </DialogHeader>
          <form
            className="flex min-h-0 flex-1 flex-col gap-6"
            onSubmit={renameForm.handleSubmit(handleRenameSubmit)}
          >
            <DialogBody>
              <Controller
                control={renameForm.control}
                name="name"
                render={({ field, fieldState: { error } }) => (
                  <Field>
                    <FieldLabel htmlFor="encryption-key-name">标签</FieldLabel>
                    <Input
                      id="encryption-key-name"
                      placeholder="例如 Production Q4 2026"
                      maxLength={MAX_KEY_NAME_LENGTH}
                      isError={Boolean(error)}
                      {...field}
                    />
                    <FieldDescription>留空以清除标签。</FieldDescription>
                    <FieldError>{error?.message}</FieldError>
                  </Field>
                )}
              />
            </DialogBody>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="ghost" type="button">
                  取消
                </Button>
              </DialogClose>
              <Button variant="neutral" type="submit" isPending={isUpdatingName}>
                保存
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(generatedKey)}
        onOpenChange={(open) => {
          if (!open) closeGeneratedDialog();
        }}
      >
        <DialogContent className="max-w-3xl" isPending={isUpdatingName}>
          <DialogHeader>
            <DialogTitle>复制您的新加密密钥</DialogTitle>
            <DialogDescription>
              这仅会显示一次。如果在应用前丢失，请将其废弃并重新生成。
            </DialogDescription>
          </DialogHeader>
          <form
            className="flex min-h-0 flex-1 flex-col gap-6"
            onSubmit={newKeyLabelForm.handleSubmit(handleConfirmStoredKey)}
          >
            <DialogBody className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-xs text-accent">设置此环境变量</span>
                <div className="flex items-center gap-2 rounded-md border border-border bg-container p-2">
                  <p className="grow font-mono text-sm break-all text-foreground">
                    ENCRYPTION_KEY={generatedKey?.key}
                  </p>
                  <CopyButton
                    value={`ENCRYPTION_KEY=${generatedKey?.key}`}
                    ariaLabel="Copy encryption key"
                  />
                </div>
              </div>

              <Controller
                control={newKeyLabelForm.control}
                name="name"
                render={({ field, fieldState: { error } }) => (
                  <Field>
                    <FieldLabel htmlFor="new-encryption-key-name">标签（可选）</FieldLabel>
                    <Input
                      id="new-encryption-key-name"
                      placeholder="例如 Production Q4 2026"
                      maxLength={MAX_KEY_NAME_LENGTH}
                      isError={Boolean(error)}
                      {...field}
                    />
                    <FieldDescription>
                      为此密钥指定易于识别的标签，以便在轮换历史中区分。
                    </FieldDescription>
                    <FieldError>{error?.message}</FieldError>
                  </Field>
                )}
              />

              <div className="flex flex-col gap-1">
                <span className="text-xs text-accent">密钥 ID</span>
                <div className="flex items-center gap-2 rounded-md border border-border bg-container p-2">
                  <p className="grow font-mono text-sm break-all text-foreground">
                    {generatedKey?.label}
                  </p>
                  <CopyButton value={generatedKey?.label ?? ""} ariaLabel="Copy key ID" />
                </div>
                <p className="mt-1 text-xs text-accent">
                  请将此内容与密钥一同保存，用于识别数据库备份所需的密钥。
                </p>
              </div>

              {generatedKey?.removesExpiringKey && (
                <div className="flex items-start gap-2 rounded-md border border-warning/20 bg-warning/5 p-3">
                  <Checkbox
                    id="ack-replaces-expiring-key"
                    variant="warning"
                    isChecked={acceptsKeyReplacement}
                    onCheckedChange={(value) => setAcceptsKeyReplacement(value === true)}
                  />
                  <Label
                    htmlFor="ack-replaces-expiring-key"
                    className="text-xs font-normal text-label"
                  >
                    <span>
                      应用此密钥将移除密钥{" "}
                      {renderKeyReference(
                        generatedKey.removesExpiringKey,
                        "still expiring from an earlier rotation",
                        { prefixId: true }
                      )}
                      。任何基于此已移除密钥启动的实例都将失败。当前活动密钥不会被移除，它将成为新的即将过期密钥。
                    </span>
                  </Label>
                </div>
              )}

              <Alert variant="info">
                <InfoIcon />
                <AlertDescription>
                  尚未发生更改。部署此值后，轮换将在首个实例使用该值启动时生效。
                </AlertDescription>
              </Alert>
            </DialogBody>
            <DialogFooter>
              <Button
                type="submit"
                isPending={isUpdatingName}
                isDisabled={Boolean(generatedKey?.removesExpiringKey) && !acceptsKeyReplacement}
              >
                我已保存密钥
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
};
