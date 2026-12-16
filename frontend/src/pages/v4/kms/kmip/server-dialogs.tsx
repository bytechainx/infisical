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
import { Button } from "@infisical/cipher/ui/button";
import { Combobox } from "@infisical/cipher/ui/combobox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { Select } from "@infisical/cipher/ui/select";

import { CertKeyAlgorithm } from "@app/hooks/api/certificates/enums";
import { IdentityAuthMethod } from "@app/hooks/api/identities/enums";
import type { TKmipServer, TKmipServerWithAuthMethod } from "@app/hooks/api/kmipServers/types";

import { failed, saved } from "../../access/toast";
import { providerMedia } from "../../components/provider-label";
import { useV4Adapter } from "../../data/adapters";
import { HOSTNAMES_HINT, hostnamesError, keyAlgorithmOptions } from "./shared";

export const DeleteKmipServerDialog = ({
  server,
  detail = false,
  onClose,
  onDeleted
}: {
  server: TKmipServer;
  detail?: boolean;
  onClose: () => void;
  onDeleted?: () => void;
}) => {
  const remove = useV4Adapter("kmip").useDeleteServer();
  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent tone="danger" confirmText="删除">
        <AlertDialogHeader>
          <AlertDialogTitle>{`删除 KMIP 服务器 ${server.name}？`}</AlertDialogTitle>
          <AlertDialogDescription>
            {detail
              ? "已部署的实例将失去访问权限，且 KMIP 客户端将无法再连接到它。此操作无法撤销。"
              : "此操作将从您的组织中永久移除该 KMIP 服务器。此操作无法撤销。"}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            loading={remove.isPending}
            onClick={async () => {
              try {
                await remove.mutateAsync(server.id);
                saved("Successfully deleted KMIP server");
                onClose();
                onDeleted?.();
              } catch (error) {
                failed("Failed to delete KMIP server", error);
              }
            }}
          >
            删除 KMIP 服务器
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export const RevokeKmipServerDialog = ({
  server,
  onClose,
  onRevoked
}: {
  server: TKmipServer;
  onClose: () => void;
  onRevoked: () => void;
}) => {
  const revoke = useV4Adapter("kmip").useRevokeServerAccess();
  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent tone="danger">
        <AlertDialogHeader>
          <AlertDialogTitle>{`确定要吊销 KMIP 服务器 ${server.name} 的访问权限吗？`}</AlertDialogTitle>
          <AlertDialogDescription>
            服务器已断开连接，其活动令牌已失效。必须重新进行身份验证才能重新连接。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            loading={revoke.isPending}
            onClick={async () => {
              try {
                await revoke.mutateAsync({ kmipServerId: server.id });
                onRevoked();
                saved("KMIP server access revoked");
                onClose();
              } catch (error) {
                failed("Failed to revoke KMIP server access", error);
              }
            }}
          >
            撤销访问
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

const methodOptions = [
  { value: "token", label: "令牌认证" },
  {
    value: "aws",
    label: "AWS 认证",
    media: providerMedia("identity-auth", IdentityAuthMethod.AWS_AUTH)
  }
];

export const AuthMethodDialog = ({
  server,
  onClose,
  onChanged
}: {
  server: TKmipServerWithAuthMethod;
  onClose: () => void;
  onChanged: () => void;
}) => {
  const update = useV4Adapter("kmip").useUpdateServer();
  const aws = server.authMethod.method === "aws" ? server.authMethod.config : undefined;
  const initial = {
    method: aws ? "aws" : "token",
    arns: aws?.allowedPrincipalArns ?? "",
    accounts: aws?.allowedAccountIds ?? ""
  };
  const [method, setMethod] = useState(initial.method);
  const [arns, setArns] = useState(initial.arns);
  const [accounts, setAccounts] = useState(initial.accounts);
  const [errors, setErrors] = useState<{ arns?: string; accounts?: string }>({});
  const [pending, setPending] = useState(false);
  const dirty = method !== initial.method || arns !== initial.arns || accounts !== initial.accounts;

  const submit = async () => {
    const next: { arns?: string; accounts?: string } = {};
    if (method === "aws") {
      if (arns.length > 4096) next.arns = "Allowed principal ARNs must be at most 4096 characters";
      if (accounts.length > 2048)
        next.accounts = "Allowed account IDs must be at most 2048 characters";
      if (!arns.trim() && !accounts.trim()) {
        const message = "Set at least one of allowed principal ARNs or allowed account IDs";
        next.arns = message;
        next.accounts = message;
      }
    }
    setErrors(next);
    if (next.arns || next.accounts) return;
    setPending(true);
    try {
      await update.mutateAsync({
        kmipServerId: server.id,
        authMethod:
          method === "aws"
            ? { method: "aws", allowedPrincipalArns: arns, allowedAccountIds: accounts }
            : { method: "token" }
      });
      onChanged();
      saved("Auth method updated");
      onClose();
    } catch (error) {
      failed("Failed to update auth method", error);
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent pending={pending}>
        <DialogHeader>
          <DialogTitle>编辑身份验证方式</DialogTitle>
        </DialogHeader>
        <form
          id="kmip-server-auth"
          autoComplete="off"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <Stack gap={16}>
            <Field label="方式">
              <Select label="方式" value={method} options={methodOptions} onChange={setMethod} />
            </Field>
            {method === "aws" && (
              <>
                <Field
                  label="允许的主体 ARN"
                  description="以英文逗号分隔。请设置此项、允许的账户 ID，或同时设置两者。"
                  error={errors.arns}
                >
                  <Input
                    placeholder="arn:aws:iam::123456789012:role/MyRoleName"
                    value={arns}
                    invalid={Boolean(errors.arns)}
                    onChange={(event) => setArns(event.target.value)}
                  />
                </Field>
                <Field label="允许的账户 ID" error={errors.accounts}>
                  <Input
                    placeholder="123456789012, 210987654321"
                    value={accounts}
                    invalid={Boolean(errors.accounts)}
                    onChange={(event) => setAccounts(event.target.value)}
                  />
                </Field>
              </>
            )}
          </Stack>
        </form>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            取消
          </Button>
          <Button
            variant="accent"
            type="submit"
            form="kmip-server-auth"
            loading={pending}
            disabledReason={dirty ? undefined : "No changes to save"}
          >
            更新认证方式
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const CertConfigDialog = ({
  server,
  onClose
}: {
  server: TKmipServerWithAuthMethod;
  onClose: () => void;
}) => {
  const update = useV4Adapter("kmip").useUpdateServer();
  const initial = {
    hostnames: server.hostnamesOrIps ?? "",
    keyAlgorithm: (server.keyAlgorithm as CertKeyAlgorithm) ?? CertKeyAlgorithm.RSA_2048
  };
  const [hostnames, setHostnames] = useState(initial.hostnames);
  const [keyAlgorithm, setKeyAlgorithm] = useState<string>(initial.keyAlgorithm);
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const dirty = hostnames !== initial.hostnames || keyAlgorithm !== initial.keyAlgorithm;

  const submit = async () => {
    const next = hostnamesError(hostnames);
    setError(next);
    if (next) return;
    setPending(true);
    try {
      await update.mutateAsync({
        kmipServerId: server.id,
        hostnamesOrIps: hostnames.trim(),
        keyAlgorithm: keyAlgorithm as CertKeyAlgorithm
      });
      saved(
        "Certificate configuration updated. It applies at the next automatic renewal; restart the KMIP server to apply it now."
      );
      onClose();
    } catch (failure) {
      failed("Failed to update certificate configuration", failure);
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent pending={pending}>
        <DialogHeader>
          <DialogTitle>编辑证书配置</DialogTitle>
          <DialogDescription>
            更改将在服务器下次续期证书时生效。如需立即生效，请重启服务器。
          </DialogDescription>
        </DialogHeader>
        <form
          id="kmip-server-cert"
          autoComplete="off"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <Stack gap={16}>
            <Field label="主机名或 IP" description={HOSTNAMES_HINT} error={error}>
              <Input
                autoFocus
                placeholder="kmip.example.com, 10.0.0.5"
                value={hostnames}
                invalid={Boolean(error)}
                onChange={(event) => setHostnames(event.target.value)}
              />
            </Field>
            <Field label="密钥算法" description="签发服务器证书。">
              <Combobox
                label="密钥算法"
                value={keyAlgorithm}
                options={keyAlgorithmOptions}
                onChange={setKeyAlgorithm}
              />
            </Field>
          </Stack>
        </form>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            取消
          </Button>
          <Button
            variant="accent"
            type="submit"
            form="kmip-server-cert"
            loading={pending}
            disabledReason={dirty ? undefined : "No changes to save"}
          >
            更新证书配置
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
