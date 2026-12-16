import { useId, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@infisical/cipher/ui/alert";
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
import { Badge, type BadgeTone } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { Detail, DetailGroup, DetailLabel, DetailValue } from "@infisical/cipher/ui/detail";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { DropdownMenuItem } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { Snippet } from "@infisical/cipher/ui/snippet";
import { format } from "date-fns";
import { z } from "zod";

import {
  OrgPermissionEmailDomainActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import type { TEmailDomain } from "@app/hooks/api/emailDomains/types";

import { useOrgId, useOrgPermission } from "../../../access/permissions";
import { failed, saved, toast } from "../../../access/toast";
import { AccessRestricted, ListToolbar, orgPermission, RESTRICTED } from "../../../access/ui";
import { useV4Adapter } from "../../../data/adapters";

const addDomainFormSchema = z.object({
  domain: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "域名为必填项")
    .refine((val) => val.includes(".") && !val.startsWith(".") && !val.endsWith("."), {
      message: "请提供有效的域名（例如 company.com）"
    })
});

const STATUS_BADGE: Record<TEmailDomain["status"], { label: string; tone: BadgeTone }> = {
  pending: { label: "待处理", tone: "info" },
  verified: { label: "已验证", tone: "ok" },
  expired: { label: "已过期", tone: "bad" }
};

const formatDate = (value: string) => format(new Date(value), "MMM d, yyyy");

const VerifyEmailDomainDialog = ({
  emailDomain,
  onClose
}: {
  emailDomain: TEmailDomain | null;
  onClose: () => void;
}) => {
  const verifyDomain = useV4Adapter("sso").useVerifyEmailDomain();
  const [pending, setPending] = useState(false);
  const record = emailDomain?.verificationRecord;
  const copied = () => toast({ tone: "neutral", title: "已复制到剪贴板" });

  const handleVerify = async () => {
    if (!emailDomain) return;
    setPending(true);
    try {
      await verifyDomain.mutateAsync({ emailDomainId: emailDomain.id });
      saved("Domain verified successfully!");
      onClose();
    } catch (error) {
      failed("Failed to verify domain. Please check your DNS records and try again.", error);
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open={Boolean(emailDomain)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent pending={pending}>
        <DialogHeader>
          <DialogTitle>验证邮箱域名</DialogTitle>
          <DialogDescription>
            添加以下 DNS TXT 记录以验证所有权： {emailDomain?.domain ?? ""}.
          </DialogDescription>
        </DialogHeader>
        <Stack gap={16}>
          <DetailGroup>
            <Detail>
              <DetailLabel>记录类型</DetailLabel>
              <DetailValue>
                <Badge mono>{record?.type ?? "TXT"}</Badge>
              </DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>记录名称</DetailLabel>
              <DetailValue>
                <Snippet
                  label="记录名称"
                  copyLabel="Copy record name"
                  value={record?.name ?? ""}
                  onCopy={copied}
                />
              </DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>记录值</DetailLabel>
              <DetailValue>
                <Snippet
                  label="记录值"
                  copyLabel="Copy record value"
                  value={record?.value ?? ""}
                  onCopy={copied}
                />
              </DetailValue>
            </Detail>
          </DetailGroup>
          <Alert tone="warn">
            <AlertTitle>DNS 更改最多可能需要 48 小时才能生效</AlertTitle>
            <AlertDescription>
              大多数更新会在几分钟内生效。验证码将在创建 7 天后过期。
            </AlertDescription>
          </Alert>
        </Stack>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">关闭</Button>
          </DialogClose>
          <Button loading={pending} onClick={handleVerify}>
            验证域名
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const AddEmailDomainDialog = ({
  open,
  onOpenChange
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const createEmailDomain = useV4Adapter("sso").useCreateEmailDomain();
  const formId = useId();
  const [domain, setDomain] = useState("");
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const [verifying, setVerifying] = useState<TEmailDomain | null>(null);

  const reset = () => {
    setDomain("");
    setError(undefined);
  };

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          onOpenChange(next);
          reset();
        }}
      >
        <DialogContent pending={pending}>
          <DialogHeader>
            <DialogTitle>添加邮箱域名</DialogTitle>
            <DialogDescription>添加域名以通过 DNS 验证所有权。</DialogDescription>
          </DialogHeader>
          <form
            id={formId}
            noValidate
            onSubmit={async (event) => {
              event.preventDefault();
              const parsed = addDomainFormSchema.safeParse({ domain });
              if (!parsed.success) {
                setError(parsed.error.issues[0]?.message);
                return;
              }
              setPending(true);
              try {
                const emailDomain = await createEmailDomain.mutateAsync({
                  domain: parsed.data.domain
                });
                saved("Email domain added. Follow the DNS verification steps to complete setup.");
                onOpenChange(false);
                reset();
                setVerifying(emailDomain);
              } catch (cause) {
                failed("Failed to add email domain", cause);
              } finally {
                setPending(false);
              }
            }}
          >
            <Field label="域名" error={error}>
              <Input
                mono
                autoComplete="off"
                placeholder="company.com"
                value={domain}
                invalid={Boolean(error)}
                onChange={(event) => setDomain(event.target.value)}
              />
            </Field>
          </form>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">取消</Button>
            </DialogClose>
            <Button type="submit" form={formId} loading={pending}>
              添加域名
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <VerifyEmailDomainDialog emailDomain={verifying} onClose={() => setVerifying(null)} />
    </>
  );
};

const EmailDomainsTable = ({
  search,
  onVerify
}: {
  search: string;
  onVerify: (emailDomain: TEmailDomain) => void;
}) => {
  const orgId = useOrgId();
  const sso = useV4Adapter("sso");
  const { permission } = useOrgPermission();
  const { data: emailDomains = [], isPending } = sso.useEmailDomains(orgId);
  const deleteEmailDomain = sso.useDeleteEmailDomain();
  const [removing, setRemoving] = useState<TEmailDomain | null>(null);
  const [removePending, setRemovePending] = useState(false);
  const canVerify = permission.can(
    OrgPermissionEmailDomainActions.VerifyDomain,
    OrgPermissionSubjects.EmailDomains
  );
  const canDelete = permission.can(
    OrgPermissionEmailDomainActions.Delete,
    OrgPermissionSubjects.EmailDomains
  );

  const needle = search.toLowerCase();
  const rows = emailDomains.filter(({ domain }) => domain.toLowerCase().includes(needle));

  const columns: DataTableColumn<TEmailDomain>[] = [
    {
      id: "domain",
      header: "域名",
      primary: true,
      grow: true,
      mono: true,
      text: (row) => row.domain,
      render: (row) => row.domain
    },
    {
      id: "status",
      header: "状态",
      width: 210,
      render: (row) => {
        const badge = STATUS_BADGE[row.status] ?? STATUS_BADGE.pending;
        return (
          <Inline gap={8} wrap={false}>
            <Badge tone={badge.tone}>{badge.label}</Badge>
            {row.status === "pending" && canVerify && (
              <Button variant="link" size="xs" underline="hover" onClick={() => onVerify(row)}>
                验证域名
              </Button>
            )}
          </Inline>
        );
      }
    },
    {
      id: "verifiedAt",
      header: "验证时间",
      width: 130,
      render: (row) => (row.verifiedAt ? formatDate(row.verifiedAt) : "None")
    },
    {
      id: "expiresAt",
      header: "到期时间",
      width: 130,
      render: (row) => (row.status === "pending" ? formatDate(row.codeExpiresAt) : "None")
    }
  ];

  const handleRemove = async () => {
    if (!removing) return;
    setRemovePending(true);
    try {
      await deleteEmailDomain.mutateAsync({ emailDomainId: removing.id });
      saved("Successfully removed email domain");
      setRemoving(null);
    } catch (error) {
      failed("Failed to remove email domain", error);
    } finally {
      setRemovePending(false);
    }
  };

  return (
    <>
      {isPending || rows.length > 0 ? (
        <DataTable
          label="邮箱域名"
          rows={rows}
          columns={columns}
          loading={isPending}
          loadingRows={3}
          getRowId={(row) => row.id}
          rowLabel={(row) => row.domain}
          rowActions={{
            renderMenu: (row) => (
              <>
                {row.status === "pending" && (
                  <DropdownMenuItem
                    disabledReason={canVerify ? undefined : RESTRICTED}
                    onSelect={() => onVerify(row)}
                  >
                    <Icon name="shield-check" />
                    验证
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  variant="destructive"
                  disabledReason={canDelete ? undefined : RESTRICTED}
                  onSelect={() => setRemoving(row)}
                >
                  <Icon name="trash" />
                  删除
                </DropdownMenuItem>
              </>
            )
          }}
        />
      ) : (
        <EmptyState
          size="sm"
          icon={emailDomains.length ? "search" : "globe"}
          title="未找到邮箱域名"
          description="添加电子邮件域名以设置您的 IdP。"
        />
      )}
      <AlertDialog open={Boolean(removing)} onOpenChange={(open) => !open && setRemoving(null)}>
        <AlertDialogContent tone="danger" pending={removePending}>
          <AlertDialogHeader>
            <AlertDialogTitle>移除域名 "{removing?.domain}&quot;?</AlertDialogTitle>
            <AlertDialogDescription>
              这将从您的组织中移除该域名。与此域名关联的任何 SSO 登录都将失效。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={(event) => {
                event.preventDefault();
                handleRemove();
              }}
            >
              移除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export const EmailDomainsSection = () => {
  const orgId = useOrgId();
  const { permission } = useOrgPermission();
  const { data: subscription } = useV4Adapter("sso").useSubscription(orgId);
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const [verifying, setVerifying] = useState<TEmailDomain | null>(null);

  const hasEmailDomainVerification = Boolean(subscription?.emailDomainVerification);
  const canRead = permission.can(
    OrgPermissionEmailDomainActions.Read,
    OrgPermissionSubjects.EmailDomains
  );
  const canCreate = permission.can(
    OrgPermissionEmailDomainActions.Create,
    OrgPermissionSubjects.EmailDomains
  );

  const renderBody = () => {
    if (!hasEmailDomainVerification) {
      return (
        <EmptyState
          size="sm"
          icon="lock"
          title="您当前的套餐不包含邮箱域名验证功能。"
          description="升级您的方案以验证用于 SSO 和身份提供商强制执行的邮箱域名。"
        />
      );
    }
    if (!canRead)
      return (
        <AccessRestricted
          missing={[
            orgPermission(OrgPermissionEmailDomainActions.Read, OrgPermissionSubjects.EmailDomains)
          ]}
        />
      );
    return <EmailDomainsTable search={search} onVerify={setVerifying} />;
  };

  return (
    <>
      <Card
        variant="framed"
        title="邮箱域名"
        badges={
          <DocumentationLink
            href="https://infisical.com/docs/documentation/platform/email-domain"
            subject="email domains"
          />
        }
        action={
          <Inline gap={8} wrap={false}>
            {hasEmailDomainVerification && canRead && (
              <ListToolbar search={search} onSearch={setSearch} placeholder="搜索域名" />
            )}
            {hasEmailDomainVerification && (
              <Button
                variant="outline"
                icon="plus"
                disabledReason={canCreate ? undefined : RESTRICTED}
                onClick={() => setAdding(true)}
              >
                添加域名
              </Button>
            )}
          </Inline>
        }
      >
        {renderBody()}
      </Card>
      <AddEmailDomainDialog open={adding} onOpenChange={setAdding} />
      <VerifyEmailDomainDialog emailDomain={verifying} onClose={() => setVerifying(null)} />
    </>
  );
};
