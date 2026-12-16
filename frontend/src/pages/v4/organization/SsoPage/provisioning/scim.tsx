import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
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
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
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
import { Stack } from "@infisical/cipher/ui/layout";
import { Switch } from "@infisical/cipher/ui/switch";
import { Heading } from "@infisical/cipher/ui/text";
import { Tooltip } from "@infisical/cipher/ui/tooltip";
import { z } from "zod";

import { ScimUpgradeIntent } from "@app/components/license/UpgradeGate/capability-upgrade-intents";
import {
  OrgPermissionActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import { formatDateTime } from "@app/helpers/datetime";
import type { ScimTokenData } from "@app/hooks/api/scim/types";

import { useOrgId, useOrgPermission } from "../../../access/permissions";
import { failed, saved, toast } from "../../../access/toast";
import { Gate } from "../../../access/ui";
import { copyText } from "../../../clipboard";
import { NoExpiry } from "../../../components/no-expiry";
import { useV4Adapter } from "../../../data/adapters";
import { useUpgradeGate } from "../../../license";

const schema = z.object({
  description: z.string().optional(),
  ttlDays: z.string()
});

type FormData = z.infer<typeof schema>;

const CopyField = ({
  label,
  copyLabel,
  value
}: {
  label: string;
  copyLabel: string;
  value: string;
}) => (
  <Field label={label} wide>
    <Input
      mono
      readOnly
      value={value}
      trailing={
        <Tooltip content={copyLabel} side="top">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            icon="copy"
            iconOnly
            onClick={async () => {
              if (await copyText(value))
                toast({ tone: "neutral", title: `已将 ${label} 复制到剪贴板` });
            }}
          >
            {copyLabel}
          </Button>
        </Tooltip>
      }
    />
  </Field>
);

const tokenExpiry = ({ ttlDays, createdAt }: ScimTokenData) => {
  // ttlDays above 9999 predates validation; those tokens show no expiry
  if (ttlDays <= 0 || ttlDays > 9999) return undefined;
  return new Date(new Date(createdAt).getTime() + ttlDays * 86400 * 1000);
};

const ScimTokenDialog = ({
  open,
  onOpenChange
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const orgId = useOrgId();
  const sso = useV4Adapter("sso");
  const { data: tokens = [], isPending } = sso.useScimTokens(orgId);
  const createToken = sso.useCreateScimToken();
  const deleteToken = sso.useDeleteScimToken();
  const [token, setToken] = useState("");
  const [deleting, setDeleting] = useState<ScimTokenData | null>(null);
  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting }
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { description: "", ttlDays: "365" }
  });
  const scimUrl = `${window.origin}/api/v1/scim`;

  const onSubmit = async ({ description, ttlDays }: FormData) => {
    try {
      const { scimToken } = await createToken.mutateAsync({
        organizationId: orgId,
        description,
        ttlDays: Number(ttlDays)
      });
      setToken(scimToken);
      saved("SCIM token created");
    } catch (error) {
      failed("Failed to create SCIM token", error);
    }
  };

  const columns: DataTableColumn<ScimTokenData>[] = [
    {
      id: "description",
      header: "描述",
      primary: true,
      grow: true,
      text: (row) => row.description,
      render: (row) => row.description || <span className="text-muted-foreground">无</span>
    },
    {
      id: "expiresAt",
      header: "到期时间",
      width: 190,
      render: (row) => {
        const expiresAt = tokenExpiry(row);
        return expiresAt ? formatDateTime({ timestamp: expiresAt }) : <NoExpiry />;
      }
    },
    {
      id: "createdAt",
      header: "创建时间",
      width: 190,
      render: (row) => formatDateTime({ timestamp: row.createdAt })
    }
  ];

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          onOpenChange(next);
          reset();
          setToken("");
        }}
      >
        <DialogContent pending={isSubmitting} className="sm:max-w-3xl">
          <form onSubmit={handleSubmit(onSubmit)}>
            <DialogHeader>
              <DialogTitle
                badges={
                  <DocumentationLink
                    href="https://infisical.com/docs/documentation/platform/scim/overview"
                    subject="SCIM"
                  />
                }
              >
                管理 SCIM 凭据
              </DialogTitle>
              <DialogDescription>
                生成并管理您的 SCIM 提供商用于身份验证的令牌。
              </DialogDescription>
            </DialogHeader>
            <Stack gap={16}>
              <CopyField label="SCIM URL" copyLabel="Copy SCIM URL" value={scimUrl} />
              {token ? (
                <>
                  <CopyField label="新建 SCIM 令牌" copyLabel="Copy SCIM token" value={token} />
                  <Alert tone="info">
                    <AlertTitle>立即复制此令牌</AlertTitle>
                    <AlertDescription>之后您将无法再次查看。</AlertDescription>
                  </Alert>
                </>
              ) : (
                <>
                  <Controller
                    control={control}
                    name="description"
                    render={({ field, fieldState: { error } }) => (
                      <Field label="描述" optional wide error={error?.message}>
                        <Input
                          placeholder="描述"
                          autoComplete="off"
                          invalid={Boolean(error)}
                          {...field}
                        />
                      </Field>
                    )}
                  />
                  <Controller
                    control={control}
                    name="ttlDays"
                    render={({ field, fieldState: { error } }) => (
                      <Field
                        label="TTL（天）"
                        wide
                        description="设为 0 表示令牌永不过期。"
                        error={error?.message}
                      >
                        <Input
                          type="number"
                          min="0"
                          step="1"
                          placeholder="0"
                          invalid={Boolean(error)}
                          {...field}
                        />
                      </Field>
                    )}
                  />
                  <Stack gap={8}>
                    <Heading level={3} size="subsection">
                      SCIM 令牌
                    </Heading>
                    <DataTable
                      ghost={false}
                      label="SCIM 令牌"
                      rows={tokens}
                      columns={columns}
                      loading={isPending}
                      loadingRows={3}
                      height={tokens.length > 6 ? 320 : undefined}
                      getRowId={(row) => row.id}
                      rowLabel={(row) => row.description || row.id}
                      empty={
                        <EmptyState
                          size="sm"
                          media="bare"
                          icon="key"
                          title="暂无 SCIM 令牌"
                          description="在上方创建令牌以对您的 SCIM 提供商进行身份验证。"
                        />
                      }
                      rowActions={{
                        renderMenu: (row) => (
                          <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(row)}>
                            <Icon name="trash" />
                            删除令牌
                          </DropdownMenuItem>
                        )
                      }}
                    />
                  </Stack>
                </>
              )}
            </Stack>
            <DialogFooter>
              {token ? (
                <DialogClose asChild>
                  <Button type="button">知道了</Button>
                </DialogClose>
              ) : (
                <>
                  <DialogClose asChild>
                    <Button type="button" variant="outline">
                      关闭
                    </Button>
                  </DialogClose>
                  <Button type="submit" loading={isSubmitting}>
                    创建令牌
                  </Button>
                </>
              )}
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <AlertDialog open={Boolean(deleting)} onOpenChange={(next) => !next && setDeleting(null)}>
        <AlertDialogContent tone="danger" pending={deleteToken.isPending}>
          <AlertDialogHeader>
            <AlertDialogTitle>删除 SCIM 令牌？</AlertDialogTitle>
            <AlertDialogDescription>
              使用此令牌的任何 SCIM 提供商都将无法再进行身份验证。此操作无法撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                variant="destructive"
                loading={deleteToken.isPending}
                onClick={async (event) => {
                  event.preventDefault();
                  if (!deleting) return;
                  try {
                    await deleteToken.mutateAsync({
                      organizationId: orgId,
                      scimTokenId: deleting.id
                    });
                    setDeleting(null);
                    saved("SCIM token deleted");
                  } catch (error) {
                    failed("Failed to delete SCIM token", error);
                  }
                }}
              >
                删除
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export const ScimProvisioning = () => {
  const orgId = useOrgId();
  const sso = useV4Adapter("sso");
  const org = useV4Adapter("org");
  const { permission } = useOrgPermission();
  const { data: organization } = org.useOrganization(orgId);
  const updateOrganization = org.useUpdateOrganization();
  const { data: entitlements, isPending: isSubscriptionPending } = sso.useSubscription(orgId);
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();
  const [configuring, setConfiguring] = useState(false);
  const canRead = permission.can(OrgPermissionActions.Read, OrgPermissionSubjects.Scim);
  const canEdit = permission.can(OrgPermissionActions.Edit, OrgPermissionSubjects.Scim);

  const openScimUpgrade = () =>
    openUpgradeGate({
      intent: { ...ScimUpgradeIntent, isEnterpriseFeature: true },
      paywallKey: "organization.org-scim"
    });

  return (
    <>
      <Card
        variant="framed"
        title="SCIM 预配"
        action={
          <Button
            variant="outline"
            loading={isSubscriptionPending}
            disabledReason={canRead ? undefined : "You need permission to read SCIM."}
            onClick={() => (entitlements?.scim ? setConfiguring(true) : openScimUpgrade())}
          >
            配置
          </Button>
        }
      >
        <Gate allowed={canEdit} reason="You need permission to edit SCIM.">
          <Switch
            layout="row"
            label="启用 SCIM"
            description="允许通过 SCIM 进行成员置备和取消置备。"
            checked={organization?.scimEnabled ?? false}
            disabled={!canEdit || !organization || updateOrganization.isPending}
            onChange={async (scimEnabled) => {
              if (!entitlements?.scim) {
                openScimUpgrade();
                return;
              }
              try {
                await updateOrganization.mutateAsync({ orgId, scimEnabled });
                saved(`SCIM provisioning ${scimEnabled ? "enabled" : "disabled"}`);
              } catch (error) {
                failed(`Failed to ${scimEnabled ? "enable" : "disable"} SCIM provisioning`, error);
              }
            }}
          />
        </Gate>
      </Card>
      <ScimTokenDialog open={configuring} onOpenChange={setConfiguring} />
      {upgradeGate}
    </>
  );
};
