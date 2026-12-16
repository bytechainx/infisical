import { useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@infisical/cipher/ui/alert-dialog";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { DropdownMenuItem } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { Pagination } from "@infisical/cipher/ui/pagination";
import { SecretValue } from "@infisical/cipher/ui/sensitive-editor";
import { SmallText } from "@infisical/cipher/ui/text";
import { format } from "date-fns";

import { SecretSharingAccessType, type TSharedSecret } from "@app/hooks/api/secretSharing/types";

import { failed, toast } from "../access/toast";
import { NoExpiry } from "../components/no-expiry";
import { usePageSize } from "../components/use-page-size";
import { useV4Adapter } from "../data/adapters";
import { secretRequestLink, sharedSecretLink, writeLink } from "./links";

const PAGE_SIZES = [10, 20, 50, 100];

const formatDate = (value: Date | string) => format(new Date(value), "MMM d, yyyy h:mm a");

const muted = (text: string) => <SmallText muted>{text}</SmallText>;

const isPast = (value: Date | string | null) => value !== null && new Date(value) < new Date();

const usePaging = (table: string) => {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = usePageSize(table, PAGE_SIZES[0]);
  const pagination = (label: string, total?: number) =>
    total ? (
      <Pagination
        label={label}
        variant="compact"
        page={page}
        onPageChange={setPage}
        total={total}
        pageSize={pageSize}
        pageSizeOptions={PAGE_SIZES}
        onPageSizeChange={(next) => {
          setPageSize(next);
          setPage(1);
        }}
      />
    ) : undefined;
  return { dto: { offset: (page - 1) * pageSize, limit: pageSize }, pagination };
};

const DeleteDialog = ({
  target,
  title,
  description,
  pending,
  onClose,
  onConfirm
}: {
  target?: TSharedSecret;
  title: string;
  description: string;
  pending: boolean;
  onClose: () => void;
  onConfirm: (row: TSharedSecret) => Promise<void>;
}) => (
  <AlertDialog open={Boolean(target)} onOpenChange={(open) => !open && onClose()}>
    <AlertDialogContent tone="danger" pending={pending}>
      <AlertDialogHeader>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription>{description}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>取消</AlertDialogCancel>
        <AlertDialogAction
          variant="destructive"
          onClick={async (event) => {
            event.preventDefault();
            if (target) await onConfirm(target);
            onClose();
          }}
        >
          删除
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
);

const sharedStatus = (row: TSharedSecret) => {
  if (row.expiresAfterViews !== null && row.expiresAfterViews <= 0)
    return <Badge tone="bad">已使用查看次数</Badge>;
  if (isPast(row.expiresAt)) return <Badge tone="bad">已过期</Badge>;
  return <Badge tone="ok">启用</Badge>;
};

export const SharedSecretsTable = ({ subOrganization }: { subOrganization?: string }) => {
  const sharing = useV4Adapter("secretSharing");
  const { dto, pagination } = usePaging("sharedSecretsTable");
  const { data, isPending, error } = sharing.useSharedSecrets(dto);
  const deleteSharedSecret = sharing.useDeleteSharedSecret();
  const [deleting, setDeleting] = useState<TSharedSecret>();
  const columns: DataTableColumn<TSharedSecret>[] = [
    {
      id: "name",
      header: "名称",
      primary: true,
      grow: true,
      text: (row) => row.name ?? "",
      render: (row) => row.name || muted("Unnamed secret")
    },
    { id: "created", header: "已创建", width: 176, render: (row) => formatDate(row.createdAt) },
    { id: "expires", header: "到期", width: 176, render: (row) => formatDate(row.expiresAt) },
    {
      id: "views",
      header: "剩余查看次数",
      width: 136,
      render: (row) => (row.expiresAfterViews !== null ? row.expiresAfterViews : muted("Unlimited"))
    },
    {
      id: "opened",
      header: "上次打开",
      width: 176,
      render: (row) => (row.lastViewedAt ? formatDate(row.lastViewedAt) : muted("Not opened yet"))
    },
    { id: "status", header: "状态", width: 112, render: sharedStatus }
  ];
  return (
    <>
      <DataTable
        label="已共享的密钥"
        rows={error ? [] : (data?.secrets ?? [])}
        columns={columns}
        loading={isPending}
        getRowId={(row) => row.id}
        rowLabel={(row) => row.name || "Unnamed secret"}
        rowActions={{
          inline: [
            {
              label: "复制链接",
              icon: "link",
              onSelect: (row) =>
                writeLink(sharedSecretLink(row.id, subOrganization), {
                  copied: "Shared secret link copied to clipboard"
                })
            }
          ],
          menuLabel: "Shared secret options",
          renderMenu: (row) => (
            <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(row)}>
              <Icon name="trash" />
              删除共享密钥
            </DropdownMenuItem>
          )
        }}
        empty={
          error ? (
            <EmptyState
              ghost={false}
              size="sm"
              media="bare"
              icon="alert"
              title="无法加载共享密钥"
              description="刷新页面后重试。"
            />
          ) : (
            <EmptyState
              size="sm"
              media="bare"
              icon="send"
              title="暂无共享密钥"
              description="创建安全链接以共享敏感信息。"
            />
          )
        }
        pagination={pagination("Shared secret pages", error ? 0 : data?.totalCount)}
      />
      <DeleteDialog
        target={deleting}
        title={`删除 ${deleting?.name || "this shared secret"}？`}
        description="此链接将对所有人失效。此操作无法撤销。"
        pending={deleteSharedSecret.isPending}
        onClose={() => setDeleting(undefined)}
        onConfirm={async (row) => {
          try {
            await deleteSharedSecret.mutateAsync({ sharedSecretId: row.id });
            toast({ tone: "ok", title: `已删除 ${row.name || "shared secret"}` });
          } catch (deleteError) {
            failed("Could not delete the shared secret", deleteError);
          }
        }}
      />
    </>
  );
};

const requestStatus = (row: TSharedSecret) => {
  if (row.encryptedSecret) return <Badge tone="ok">已提供密钥</Badge>;
  if (isPast(row.expiresAt)) return <Badge tone="bad">已过期</Badge>;
  return <Badge tone="warn">待处理密钥</Badge>;
};

export const SecretRequestsTable = ({ subOrganization }: { subOrganization?: string }) => {
  const sharing = useV4Adapter("secretSharing");
  const { dto, pagination } = usePaging("secretRequestsTable");
  const { data, isPending, error } = sharing.useSecretRequests(dto);
  const deleteSecretRequest = sharing.useDeleteSecretRequest();
  const revealSecretValue = sharing.useRevealSecretRequestValue();
  const [deleting, setDeleting] = useState<TSharedSecret>();
  const [revealed, setRevealed] = useState<{ name: string | null; value: string }>();
  const columns: DataTableColumn<TSharedSecret>[] = [
    {
      id: "name",
      header: "名称",
      primary: true,
      grow: true,
      text: (row) => row.name ?? "",
      render: (row) => row.name || muted("Unnamed request")
    },
    {
      id: "access",
      header: "谁可以响应",
      width: 152,
      render: (row) =>
        row.accessType === SecretSharingAccessType.Anyone ? (
          <Badge tone="soft">
            <Icon name="globe" />
            任何人
          </Badge>
        ) : (
          <Badge tone="soft">
            <Icon name="building" />
            组织
          </Badge>
        )
    },
    { id: "created", header: "已创建", width: 176, render: (row) => formatDate(row.createdAt) },
    {
      id: "expires",
      header: "到期",
      width: 176,
      render: (row) => (row.expiresAt ? formatDate(row.expiresAt) : <NoExpiry />)
    },
    { id: "status", header: "状态", width: 136, render: requestStatus }
  ];
  return (
    <>
      <DataTable
        label="密钥请求"
        rows={error ? [] : (data?.secrets ?? [])}
        columns={columns}
        loading={isPending}
        getRowId={(row) => row.id}
        rowLabel={(row) => row.name || "Unnamed request"}
        rowActions={{
          inline: [
            {
              label: "显示密钥",
              icon: "eye",
              disabledReason: (row) =>
                row.encryptedSecret ? undefined : "No secret has been submitted yet",
              onSelect: async (row) => {
                try {
                  const request = await revealSecretValue.mutateAsync({ id: row.id });
                  setRevealed({ name: request.name, value: request.secretValue });
                } catch (revealError) {
                  failed("Could not reveal the secret", revealError);
                }
              }
            },
            {
              label: "复制请求链接",
              icon: "link",
              disabledReason: (row) => {
                if (row.encryptedSecret) return "A secret was already submitted";
                if (isPast(row.expiresAt)) return "This request has expired";
                return undefined;
              },
              onSelect: (row) =>
                writeLink(secretRequestLink(row.id, subOrganization), {
                  copied: "Secret request link copied to clipboard"
                })
            }
          ],
          menuLabel: "Secret request options",
          renderMenu: (row) => (
            <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(row)}>
              <Icon name="trash" />
              删除请求
            </DropdownMenuItem>
          )
        }}
        empty={
          error ? (
            <EmptyState
              ghost={false}
              size="sm"
              media="bare"
              icon="alert"
              title="无法加载密钥请求"
              description="刷新页面后重试。"
            />
          ) : (
            <EmptyState
              size="sm"
              media="bare"
              icon="inbox"
              title="暂无密钥请求"
              description="创建一个链接，让他人可以安全地向您发送密钥。"
            />
          )
        }
        pagination={pagination("Secret request pages", error ? 0 : data?.totalCount)}
      />
      <DeleteDialog
        target={deleting}
        title={`删除 ${deleting?.name || "this secret request"}？`}
        description="此链接将停止接收密钥。此操作无法撤销。"
        pending={deleteSecretRequest.isPending}
        onClose={() => setDeleting(undefined)}
        onConfirm={async (row) => {
          try {
            await deleteSecretRequest.mutateAsync({ secretRequestId: row.id });
            toast({ tone: "ok", title: `已删除 ${row.name || "secret request"}` });
          } catch (deleteError) {
            failed("Could not delete the secret request", deleteError);
          }
        }}
      />
      <Dialog open={Boolean(revealed)} onOpenChange={(open) => !open && setRevealed(undefined)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{revealed?.name || "请求的密钥"}</DialogTitle>
          </DialogHeader>
          <SecretValue
            value={revealed?.value ?? ""}
            label="请求的密钥值"
            onCopy={() => toast({ tone: "ok", title: "密钥值已复制到剪贴板" })}
          />
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">关闭</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
