import { useState } from "react";
import { useDiscardChangesGuard } from "@infisical/cipher/hooks/use-discard-changes-guard";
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
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { List, ListRow } from "@infisical/cipher/ui/list";
import { MultiStep } from "@infisical/cipher/ui/multi-step";
import { Pagination } from "@infisical/cipher/ui/pagination";
import { Snippet } from "@infisical/cipher/ui/snippet";

import type { ClientSecretData, IdentityAccessToken } from "@app/hooks/api/identities/types";
import { useResetPageHelper } from "@app/hooks/useResetPageHelper";

import { useV4Adapter } from "../../data/adapters";
import { formatDate } from "../roles";
import { failed, readableFailure, saved } from "../toast";
import { RESTRICTED } from "../ui";

const NumberField = ({
  label,
  value,
  error,
  placeholder,
  description,
  disabled,
  min = 0,
  onChange
}: {
  label: string;
  value: string;
  error?: string;
  placeholder?: string;
  description?: string;
  disabled?: boolean;
  min?: number;
  onChange: (value: string) => void;
}) => (
  <Field label={label} error={error} description={description}>
    <Input
      type="number"
      min={min}
      step={1}
      placeholder={placeholder}
      value={value}
      disabled={disabled}
      invalid={Boolean(error)}
      onChange={(event) => onChange(event.target.value)}
    />
  </Field>
);

const usesLabel = (used: number, limit: number) =>
  limit > 0 ? `${used} of ${limit} uses` : `${used} ${used === 1 ? "use" : "uses"}`;

const expiryLabel = (createdAt: string, ttlSeconds: number) => {
  if (ttlSeconds <= 0) return "never expires";
  const end = new Date(new Date(createdAt).getTime() + ttlSeconds * 1000);
  return `${end.getTime() < Date.now() ? "expired" : "expires"} ${formatDate(end)}`;
};

const CreatedSecretDialog = ({
  title,
  description,
  label,
  value,
  onClose
}: {
  title: string;
  description: string;
  label: string;
  value?: string;
  onClose: () => void;
}) => (
  <Dialog open={Boolean(value)} onOpenChange={(open) => !open && onClose()}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <Field label={label} wide>
        <Snippet label={label} value={value ?? ""} />
      </Field>
      <DialogFooter>
        <Button variant="primary" onClick={onClose}>
          完成
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);

const RevokeDialog = ({
  title,
  description,
  open,
  onCancel,
  onConfirm
}: {
  title: string;
  description: string;
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) => (
  <AlertDialog open={open} onOpenChange={(next) => !next && onCancel()}>
    <AlertDialogContent tone="danger">
      <AlertDialogHeader>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription>{description}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>取消</AlertDialogCancel>
        <AlertDialogAction variant="destructive" onClick={onConfirm}>
          撤销
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
);

const CreateButton = ({ allowed, onClick }: { allowed: boolean; onClick: () => void }) => (
  <Button
    variant="outline"
    size="sm"
    icon="plus"
    disabledReason={allowed ? undefined : RESTRICTED}
    onClick={onClick}
  >
    创建
  </Button>
);

const RevokeMenu = ({
  allowed,
  renameAllowed,
  label,
  onClick,
  onRename
}: {
  allowed: boolean;
  renameAllowed?: boolean;
  label: string;
  onClick: () => void;
  onRename?: () => void;
}) => (
  <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button variant="ghost" size="icon-sm" icon="more" iconOnly>
        {`${label} 的更多操作`}
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end">
      {onRename && (
        <DropdownMenuItem
          disabledReason={renameAllowed ? undefined : RESTRICTED}
          onSelect={onRename}
        >
          <Icon name="pencil" />
          重命名
        </DropdownMenuItem>
      )}
      <DropdownMenuItem
        variant="destructive"
        disabledReason={allowed ? undefined : RESTRICTED}
        onSelect={onClick}
      >
        <Icon name="trash" />
        撤销
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
);

export const ClientSecrets = ({
  identityId,
  canCreate,
  canRevoke
}: {
  identityId: string;
  canCreate: boolean;
  canRevoke: boolean;
}) => {
  const access = useV4Adapter("access");
  const { data: secrets = [], isPending } =
    access.useIdentityUniversalAuthClientSecrets(identityId);
  const create = access.useCreateIdentityUniversalAuthClientSecret();
  const revoke = access.useRevokeIdentityUniversalAuthClientSecret();
  const empty = { description: "", ttl: "", numUsesLimit: "" };
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState<{ ttl?: string; numUsesLimit?: string }>({});
  const [pending, setPending] = useState(false);
  const [created, setCreated] = useState<string>();
  const [revoking, setRevoking] = useState<ClientSecretData>();

  const close = () => {
    setCreating(false);
    setForm(empty);
    setErrors({});
  };

  const submit = async () => {
    const next = {
      ttl: form.ttl && !/^\d+$/.test(form.ttl) ? "Enter a whole number" : undefined,
      numUsesLimit:
        form.numUsesLimit && !/^\d+$/.test(form.numUsesLimit) ? "Enter a whole number" : undefined
    };
    setErrors(next);
    if (next.ttl || next.numUsesLimit) return;
    setPending(true);
    try {
      const result = await create.mutateAsync({
        identityId,
        description: form.description.trim(),
        ttl: Number(form.ttl || 0),
        numUsesLimit: Number(form.numUsesLimit || 0)
      });
      close();
      setCreated(result.clientSecret);
    } catch (error) {
      failed("Failed to create client secret", error);
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <List
        label="客户端密钥"
        title="客户端密钥"
        loading={isPending}
        loadingRows={2}
        action={<CreateButton allowed={canCreate} onClick={() => setCreating(true)} />}
        empty={
          <EmptyState
            size="sm"
            media="bare"
            icon="key"
            title="尚未生成任何客户端密钥"
          />
        }
      >
        {secrets.map((secret) => (
          <ListRow
            key={secret.id}
            value={secret.id}
            label={secret.description || secret.clientSecretPrefix}
            title={secret.description || "暂无描述"}
            description={
              <>
                开头为 <code>{secret.clientSecretPrefix}</code>,{" "}
                {usesLabel(secret.clientSecretNumUses, secret.clientSecretNumUsesLimit)},{" "}
                {expiryLabel(secret.createdAt, secret.clientSecretTTL)}
              </>
            }
            actions={
              <RevokeMenu
                allowed={canRevoke}
                label={secret.description || secret.clientSecretPrefix}
                onClick={() => setRevoking(secret)}
              />
            }
          />
        ))}
      </List>
      <Dialog open={creating} onOpenChange={(open) => !open && close()}>
        <DialogContent pending={pending}>
          <DialogHeader>
            <DialogTitle>创建客户端密钥</DialogTitle>
          </DialogHeader>
          <form
            id="create-client-secret"
            onSubmit={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            <Stack gap={16}>
              <Field label="描述（可选）">
                <Input
                  autoFocus
                  placeholder="描述"
                  value={form.description}
                  onChange={(event) => setForm({ ...form, description: event.target.value })}
                />
              </Field>
              <NumberField
                label="TTL（秒，可选）"
                placeholder="0"
                description="留空或设为 0 表示永不过期。"
                value={form.ttl}
                error={errors.ttl}
                onChange={(ttl) => setForm({ ...form, ttl })}
              />
              <NumberField
                label="最大使用次数（可选）"
                placeholder="无限次使用"
                value={form.numUsesLimit}
                error={errors.numUsesLimit}
                onChange={(numUsesLimit) => setForm({ ...form, numUsesLimit })}
              />
            </Stack>
          </form>
          <DialogFooter>
            <Button variant="ghost" onClick={close}>
              取消
            </Button>
            <Button variant="primary" type="submit" form="create-client-secret" loading={pending}>
              创建
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <CreatedSecretDialog
        title="已创建客户端密钥"
        description="请立即复制。之后将无法再次查看。"
        label="客户端密钥"
        value={created}
        onClose={() => setCreated(undefined)}
      />
      <RevokeDialog
        open={Boolean(revoking)}
        title={`确定要吊销以 ${revoking?.clientSecretPrefix ?? ""} 开头的客户端密钥吗？`}
        description="所有使用此客户端密钥的内容都将无法继续进行身份验证。"
        onCancel={() => setRevoking(undefined)}
        onConfirm={async () => {
          if (!revoking) return;
          setRevoking(undefined);
          try {
            await revoke.mutateAsync({ identityId, clientSecretId: revoking.id });
            saved("Successfully deleted client secret");
          } catch (error) {
            failed("Failed to delete client secret", error);
          }
        }}
      />
    </>
  );
};

const RenameTokenDialog = ({
  identityId,
  token,
  onClose
}: {
  identityId: string;
  token: IdentityAccessToken;
  onClose: () => void;
}) => {
  const update = useV4Adapter("access").useUpdateIdentityTokenAuthToken();
  const [name, setName] = useState(token.name ?? "");
  const [completed, setCompleted] = useState(false);
  const { requestDiscard, discardDialogProps } = useDiscardChangesGuard({
    isDirty: !completed && name !== (token.name ?? ""),
    onDiscard: onClose
  });
  return (
    <>
      <MultiStep
        variant="dialog"
        open
        title="重命名访问令牌"
        completeLabel="Save"
        onOpenChange={(open) => !open && requestDiscard()}
        onComplete={async () => {
          await update
            .mutateAsync({ identityId, tokenId: token.id, name: name.trim() })
            .catch(readableFailure("Couldn't rename access token"));
          saved("Access token renamed");
          setCompleted(true);
          onClose();
        }}
        steps={[
          {
            title: "名称",
            validate: () => (name.trim() ? true : { fields: { name: "Enter a name" } }),
            content: (
              <Field label="名称" name="name">
                <Input
                  placeholder="我的令牌"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </Field>
            )
          }
        ]}
      />
      <DiscardChangesAlertDialog {...discardDialogProps} title="确定要放弃新名称吗？" />
    </>
  );
};

export const AccessTokens = ({
  identityId,
  canCreate,
  canRevoke
}: {
  identityId: string;
  canCreate: boolean;
  canRevoke: boolean;
}) => {
  const access = useV4Adapter("access");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const offset = (page - 1) * perPage;
  const { data, isPending } = access.useIdentityTokenAuthTokens({
    identityId,
    offset,
    limit: perPage
  });
  const tokens = data?.tokens ?? [];
  const totalCount = data?.totalCount ?? 0;
  useResetPageHelper({ totalCount, offset, setPage });
  const create = access.useCreateIdentityTokenAuthToken();
  const revoke = access.useRevokeIdentityTokenAuthToken();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const [created, setCreated] = useState<string>();
  const [revoking, setRevoking] = useState<IdentityAccessToken>();
  const [renaming, setRenaming] = useState<IdentityAccessToken>();

  const close = () => {
    setCreating(false);
    setName("");
    setError(undefined);
  };

  const submit = async () => {
    if (!name.trim()) {
      setError("Required");
      return;
    }
    setPending(true);
    try {
      const result = await create.mutateAsync({ identityId, name: name.trim() });
      close();
      setCreated(result.accessToken);
    } catch (cause) {
      failed("Failed to create access token", cause);
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <List
        label="访问令牌"
        title="访问令牌"
        loading={isPending}
        loadingRows={2}
        action={<CreateButton allowed={canCreate} onClick={() => setCreating(true)} />}
        empty={
          <EmptyState
            size="sm"
            media="bare"
            icon="key"
            title="尚未生成任何访问令牌"
          />
        }
        footer={
          !isPending && totalCount > Math.min(perPage, 10) ? (
            <Pagination
              label="访问令牌页面"
              variant="compact"
              page={page}
              total={totalCount}
              pageSize={perPage}
              pageSizeOptions={[10, 20, 50, 100]}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPerPage(size);
                setPage(1);
              }}
            />
          ) : undefined
        }
      >
        {tokens.map((token) => (
          <ListRow
            key={token.id}
            value={token.id}
            label={token.name || token.id}
            title={<code>{token.name || "Unnamed token"}</code>}
            description={`${usesLabel(token.accessTokenNumUses, token.accessTokenNumUsesLimit)}, ${expiryLabel(token.createdAt, token.accessTokenTTL)}`}
            badge={token.isAccessTokenRevoked ? <Badge tone="outline">已撤销</Badge> : undefined}
            actions={
              token.isAccessTokenRevoked ? undefined : (
                <RevokeMenu
                  allowed={canRevoke}
                  renameAllowed={canCreate}
                  label={token.name || token.id}
                  onClick={() => setRevoking(token)}
                  onRename={() => setRenaming(token)}
                />
              )
            }
          />
        ))}
      </List>
      <Dialog open={creating} onOpenChange={(open) => !open && close()}>
        <DialogContent pending={pending}>
          <DialogHeader>
            <DialogTitle>创建访问令牌</DialogTitle>
          </DialogHeader>
          <form
            id="create-access-token"
            onSubmit={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            <Field label="名称" error={error}>
              <Input
                autoFocus
                placeholder="我的令牌"
                value={name}
                invalid={Boolean(error)}
                onChange={(event) => {
                  setName(event.target.value);
                  setError(undefined);
                }}
              />
            </Field>
          </form>
          <DialogFooter>
            <Button variant="ghost" onClick={close}>
              取消
            </Button>
            <Button variant="primary" type="submit" form="create-access-token" loading={pending}>
              创建
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <CreatedSecretDialog
        title="访问令牌已创建"
        description="请立即复制。之后将无法再次查看。"
        label="访问令牌"
        value={created}
        onClose={() => setCreated(undefined)}
      />
      <RevokeDialog
        open={Boolean(revoking)}
        title={`确定要吊销 ${revoking?.name || "this access token"} 吗？`}
        description="所有使用此访问令牌的内容都将无法继续进行身份验证。"
        onCancel={() => setRevoking(undefined)}
        onConfirm={async () => {
          if (!revoking) return;
          setRevoking(undefined);
          try {
            await revoke.mutateAsync({ identityId, tokenId: revoking.id });
            saved(`Successfully revoked token ${revoking.name ?? ""}`.trim());
          } catch (cause) {
            failed("Failed to revoke access token", cause);
          }
        }}
      />
      {renaming && (
        <RenameTokenDialog
          identityId={identityId}
          token={renaming}
          onClose={() => setRenaming(undefined)}
        />
      )}
    </>
  );
};
