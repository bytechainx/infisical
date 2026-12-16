import { useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import { Button } from "@infisical/cipher/ui/button";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { DropdownMenuItem } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { Stack } from "@infisical/cipher/ui/layout";
import { Pagination } from "@infisical/cipher/ui/pagination";
import { SettingsCard } from "@infisical/cipher/ui/settings-card";
import { StatusText } from "@infisical/cipher/ui/text";

import {
  RootKeyEncryptionStrategy,
  type TCreatedEncryptionKeyRotation,
  type TEncryptionKeyRotation,
  type TEncryptionRootKey
} from "@app/hooks/api/admin/types";

import { saved } from "../../access/toast";
import { Muted } from "../../access/ui";
import { usePageSize } from "../../components/use-page-size";
import { useV4Adapter } from "../../data/adapters";
import { DeactivateKeyDialog } from "./DeactivateKeyDialog";
import { GeneratedKeyDialog } from "./GeneratedKeyDialog";

type KeyRow =
  | { kind: "staged"; label: string | null; createdAt: string }
  | ({ kind: "rotation" } & TEncryptionKeyRotation);

const rowId = (row: KeyRow) =>
  row.kind === "staged" ? "staged" : `${row.label}-${row.activatedAt}`;

const NO_ACTIONS = "Only a staged or expiring key has actions";

const KeyStatus = ({ row, rootKey }: { row: KeyRow; rootKey: TEncryptionRootKey }) => {
  if (row.kind === "staged")
    return (
      <StatusText tone="neutral" icon="sync">
        已暂存，尚未应用
      </StatusText>
    );
  if (row.retiredAt)
    return (
      <StatusText tone="neutral" icon="x">
        已移除
      </StatusText>
    );
  if (!row.supersededAt)
    return (
      <StatusText tone="ok" icon="check-c">
        启用
      </StatusText>
    );
  if (rootKey.expiring?.label === row.label)
    return (
      <StatusText
        reason={`Removed automatically on ${new Date(rootKey.expiring.expiresAt).toLocaleString()}`}
        tone="warn"
        icon="clock"
      >
        {`过期时间：${new Date(rootKey.expiring.expiresAt).toLocaleDateString()}`}
      </StatusText>
    );
  return (
    <StatusText tone="neutral" icon="clock">
      即将过期
    </StatusText>
  );
};

export const RootKeysSection = () => {
  const admin = useV4Adapter("admin");
  const { data: rootKey, isPending, error } = admin.useEncryptionRootKey();
  const createRotation = admin.useCreateEncryptionKeyRotation();
  const deleteStagedKey = admin.useDeleteStagedEncryptionKey();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize, showPagination] = usePageSize("adminRootKeysTable", 20);
  const { data: rotationsPage, isPending: rotationsPending } = admin.useEncryptionKeyRotations({
    offset: (page - 1) * pageSize,
    limit: pageSize
  });
  const [generatedKey, setGeneratedKey] = useState<TCreatedEncryptionKeyRotation | null>(null);
  const [generating, setGenerating] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [deactivating, setDeactivating] = useState(false);

  if (error || (!isPending && !rootKey))
    return (
      <Alert tone="warn" title="无法加载加密状态">
        请重新加载页面后重试。在此不可用期间，您无法在此处生成、丢弃或移除加密密钥。
      </Alert>
    );

  const isHsmManaged = rootKey?.encryptionStrategy === RootKeyEncryptionStrategy.HSM;

  const generate = async () => {
    if (!rootKey) return;
    setGenerating(true);
    const rotation = await createRotation
      .mutateAsync({ replaceStaged: Boolean(rootKey.staged) })
      .catch(() => null);
    setGenerating(false);
    setGeneratedKey(rotation);
  };

  const discard = async () => {
    if (!rootKey?.staged?.label) return;
    setDiscarding(true);
    const done = await deleteStagedKey.mutateAsync({ label: rootKey.staged.label }).then(
      () => true,
      () => false
    );
    setDiscarding(false);
    if (done) saved("Generated encryption key discarded.");
  };

  const rows: KeyRow[] = [
    ...(rootKey?.staged && page === 1 ? [{ kind: "staged" as const, ...rootKey.staged }] : []),
    ...(rotationsPage?.rotations ?? []).map((entry) => ({ kind: "rotation" as const, ...entry }))
  ];
  const totalCount = rotationsPage?.totalCount ?? 0;

  const columns: DataTableColumn<KeyRow>[] = [
    {
      id: "label",
      header: "标签",
      primary: true,
      mono: true,
      grow: true,
      text: (row) => row.label ?? "unlabelled",
      render: (row) => row.label ?? "unlabelled"
    },
    {
      id: "activatedAt",
      header: "生效时间",
      width: 300,
      render: (row) =>
        row.kind === "staged" ? (
          <Muted>{`已生成 ${new Date(row.createdAt).toLocaleString()}`}</Muted>
        ) : (
          new Date(row.activatedAt).toLocaleString()
        )
    },
    {
      id: "status",
      header: "状态",
      width: 200,
      render: (row) => rootKey && <KeyStatus row={row} rootKey={rootKey} />
    }
  ];

  const hasAction = (row: KeyRow) =>
    row.kind === "staged" || (Boolean(rootKey?.expiring) && rootKey?.expiring?.label === row.label);

  return (
    <Stack gap={12}>
      {isHsmManaged && (
        <Alert tone="warn">
          此实例使用 HSM 封装其根密钥，因此没有可轮换的环境变量。请在 HSM 本身上轮换密钥，或先将加密策略切换为软件加密。
        </Alert>
      )}
      {rootKey?.expiring && (
        <Alert
          tone="warn"
          title="根加密密钥轮换进行中"
          actions={
            <Button variant="outline" size="sm" onClick={() => setDeactivating(true)}>
              立即停用
            </Button>
          }
        >
          先前的密钥仍处于活动状态。将所有实例迁移至新加密密钥后，即可安全移除此密钥。
        </Alert>
      )}
      <SettingsCard
        title="根加密密钥"
        description="轮换保护此实例上所有密钥的密钥。已移除的密钥仍会保留在列表中，以便您确定恢复的备份需要哪个归档密钥。"
        flush
        action={
          <Button
            icon="plus"
            loading={generating}
            disabledReason={
              (isHsmManaged && "Rotate the key on the HSM, or switch to software encryption") ||
              (isPending && "Wait for the root key to load") ||
              undefined
            }
            onClick={generate}
          >
            生成新密钥
          </Button>
        }
      >
        <DataTable
          label="根加密密钥"
          rows={rows}
          columns={columns}
          getRowId={rowId}
          rowLabel={(row) => row.label ?? "unlabelled"}
          loading={isPending || rotationsPending}
          rowActions={{
            menuDisabledReason: (row) => (hasAction(row) ? undefined : NO_ACTIONS),
            renderMenu: (row) =>
              row.kind === "staged" ? (
                <DropdownMenuItem
                  variant="destructive"
                  disabledReason={
                    (discarding && "Wait for the discard to finish") ||
                    (!row.label && "This key has no label, so it can't be discarded") ||
                    undefined
                  }
                  description="尚未使用，因此不会丢失任何内容"
                  onSelect={discard}
                >
                  <Icon name="trash" />
                  放弃生成的密钥
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem
                  description="轮换前创建的备份仍需使用它，因此请将其归档保存。"
                  onSelect={() => setDeactivating(true)}
                >
                  <Icon name="lock" />
                  停用旧密钥
                </DropdownMenuItem>
              )
          }}
          empty={<EmptyState size="sm" icon="key" title="暂无根密钥" />}
          pagination={
            showPagination(totalCount) ? (
              <Pagination
                label="根密钥页面"
                variant="compact"
                page={page}
                onPageChange={setPage}
                total={totalCount}
                pageSize={pageSize}
                pageSizeOptions={[10, 20, 50, 100]}
                onPageSizeChange={(size) => {
                  setPageSize(size);
                  setPage(1);
                }}
              />
            ) : undefined
          }
        />
      </SettingsCard>

      {rootKey?.expiring && (
        <DeactivateKeyDialog
          expiring={rootKey.expiring}
          open={deactivating}
          onOpenChange={setDeactivating}
        />
      )}
      <GeneratedKeyDialog generatedKey={generatedKey} onClose={() => setGeneratedKey(null)} />
    </Stack>
  );
};
