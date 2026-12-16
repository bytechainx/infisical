import { useId, useState } from "react";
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
import { Card } from "@infisical/cipher/ui/card";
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
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { DataList, List, ListRow } from "@infisical/cipher/ui/list";
import { MiddleTruncate } from "@infisical/cipher/ui/middle-truncate";
import { Snippet } from "@infisical/cipher/ui/snippet";
import { Switch } from "@infisical/cipher/ui/switch";
import { format } from "date-fns";

import { CertificateRevocationListsUpgradeIntent } from "@app/components/license/UpgradeGate/upgrade-intents";
import { ProjectPermissionCertificateAuthorityActions } from "@app/context/ProjectPermissionContext/types";
import { downloadTxtFile } from "@app/helpers/download";
import { CaStatus, CaType } from "@app/hooks/api/ca/enums";
import {
  DEFAULT_CRL_VALIDITY_DAYS,
  type TInternalCertificateAuthority
} from "@app/hooks/api/ca/types";

import { failed, saved, toast } from "../../access/toast";
import { copyText } from "../../clipboard";
import { useV4Adapter } from "../../data/adapters";
import type { CaPlan } from "../../data/certificate-authorities/contract";
import { useUpgradeGate } from "../../license/useUpgradeGate";
import {
  type CrlUrl,
  crlUrlErrors,
  crlValidityIssue,
  toCrlUrls
} from "../CertificateAuthoritiesPage/crl";
import { CrlUrlsField, CrlValidityField } from "../CertificateAuthoritiesPage/crl-fields";
import { caBlock, useCaScope } from "../CertificateAuthoritiesPage/scope";

type Configuration = Partial<TInternalCertificateAuthority["configuration"]>;

const expired = (ca: TInternalCertificateAuthority) =>
  Boolean(ca.configuration.notAfter && new Date(ca.configuration.notAfter) <= new Date());

const useUpdateConfiguration = (ca: TInternalCertificateAuthority) => {
  const update = useV4Adapter("certificateAuthorities").useUpdateCa();
  const apply = async (configuration: Configuration, success: string) => {
    try {
      const { crlWarning } = await update.mutateAsync({
        id: ca.id,
        type: CaType.INTERNAL,
        configuration: configuration as TInternalCertificateAuthority["configuration"]
      });
      if (crlWarning) {
        toast({
          tone: "neutral",
          title: `${success}，未重新生成 CRL`,
          description: crlWarning
        });
        return true;
      }
      saved(success);
      return true;
    } catch (error) {
      failed("Could not update revocation settings", error);
      return false;
    }
  };
  return { apply, pending: update.isPending };
};

type CrlSetting = "urls" | "validity";

const CrlSettingsDialog = ({
  ca,
  plan,
  setting,
  onClose
}: {
  ca: TInternalCertificateAuthority;
  plan?: CaPlan;
  setting: CrlSetting;
  onClose: () => void;
}) => {
  const formId = useId();
  const { apply, pending } = useUpdateConfiguration(ca);
  const current = ca.configuration.crlDistributionPointUrls ?? [];
  const currentValidity = ca.configuration.crlValidityDays ?? DEFAULT_CRL_VALIDITY_DAYS;
  const [urls, setUrls] = useState<CrlUrl[]>(() => toCrlUrls(current));
  const [validity, setValidity] = useState(String(currentValidity));
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const isExpired = expired(ca);
  const { requestDiscard, discardDialogProps } = useDiscardChangesGuard({
    isDirty:
      JSON.stringify(urls.map((url) => url.value)) !== JSON.stringify(current) ||
      validity !== String(currentValidity),
    onDiscard: onClose
  });

  const submit = async () => {
    const next =
      setting === "urls" ? crlUrlErrors(urls) : { crlValidityDays: crlValidityIssue(validity) };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    const submitted = urls.map((url) => url.value.trim());
    const changed: Configuration =
      setting === "urls"
        ? {
            ...((submitted.length !== current.length ||
              submitted.some((url, index) => url !== current[index])) && {
              crlDistributionPointUrls: submitted
            })
          }
        : { ...(Number(validity) !== currentValidity && { crlValidityDays: Number(validity) }) };
    if (Object.keys(changed).length === 0) {
      onClose();
      return;
    }
    if (await apply(changed, "CRL settings updated")) onClose();
  };

  return (
    <>
      <Dialog open onOpenChange={(next) => !next && !pending && requestDiscard()}>
        <DialogContent pending={pending}>
          <DialogHeader>
            <DialogTitle>
              {setting === "urls" ? "编辑 CRL 镜像 URL" : "编辑 CRL 有效期"}
            </DialogTitle>
            <DialogDescription>
              {setting === "urls"
                ? "更改将应用于保存后签发的证书。"
                : "保存新的有效期将重新生成 CRL。"}
            </DialogDescription>
          </DialogHeader>
          <form
            id={formId}
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            {setting === "urls" ? (
              <CrlUrlsField
                urls={urls}
                errors={errors}
                locked={!plan?.caCrl}
                onChange={(next) => {
                  setUrls(next);
                  setErrors({});
                }}
              />
            ) : (
              <CrlValidityField
                value={validity}
                error={errors.crlValidityDays}
                locked={!plan?.caCrl}
                disabledReason={
                  isExpired
                    ? "This CA has expired. Renew it to change the CRL validity."
                    : undefined
                }
                onChange={(value) => {
                  setValidity(value);
                  setErrors((currentErrors) => ({ ...currentErrors, crlValidityDays: undefined }));
                }}
              />
            )}
          </form>
          <DialogFooter>
            <Button variant="accent" type="submit" form={formId} loading={pending}>
              保存
            </Button>
            <Button
              variant="outline"
              disabledReason={pending ? "Wait for the save to finish" : undefined}
              onClick={requestDiscard}
            >
              取消
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <DiscardChangesAlertDialog
        {...discardDialogProps}
        description="您对 CRL 设置的更改将会丢失。"
      />
    </>
  );
};

const OcspLabel = ({ locked }: { locked: boolean }) => (
  <Inline gap={8} align="center">
    OCSP
    {locked && (
      <Badge size="sm" tone="info">
        企业版
      </Badge>
    )}
  </Inline>
);

const CrlDetails = ({
  ca,
  editBlock,
  onEdit
}: {
  ca: TInternalCertificateAuthority;
  editBlock?: string;
  onEdit: (setting: CrlSetting) => void;
}) => {
  const mirrors = ca.configuration.crlDistributionPointUrls ?? [];
  const validity = ca.configuration.crlValidityDays ?? DEFAULT_CRL_VALIDITY_DAYS;
  const editButton = (setting: CrlSetting, label: string) => ({
    action: (
      <Button
        variant="ghost"
        size="icon"
        icon="pencil"
        iconOnly
        disabledReason={editBlock}
        onClick={() => onEdit(setting)}
      >
        {label}
      </Button>
    )
  });
  return (
    <DataList
      variant="props"
      density="compact"
      items={[
        [
          "CRL mirror URLs",
          mirrors.length ? (
            <Stack key="mirrors" gap={4}>
              {mirrors.map((url) => (
                <code key={url}>{url}</code>
              ))}
            </Stack>
          ) : (
            "None"
          ),
          editButton("urls", "Edit CRL mirror URLs")
        ],
        [
          "CRL validity",
          `${validity} ${validity === 1 ? "day" : "days"}`,
          editButton("validity", "Edit CRL validity")
        ]
      ]}
    />
  );
};

export const RevocationCard = ({
  ca,
  plan
}: {
  ca: TInternalCertificateAuthority;
  plan?: CaPlan;
}) => {
  const { permission } = useCaScope();
  const { apply, pending } = useUpdateConfiguration(ca);
  const [editing, setEditing] = useState<CrlSetting>();
  const editBlock = caBlock(permission, ProjectPermissionCertificateAuthorityActions.Edit, ca.name);
  const saveBlock = editBlock ?? (pending ? "Saving" : undefined);
  const ocspOn = ca.configuration.isOcspEnabled ?? false;
  const ocspLocked = !plan?.pkiOcsp;

  return (
    <Card
      variant="framed"
      title="吊销"
      hint="How clients check whether certificates issued by this CA are revoked. Changes apply to certificates issued afterwards."
    >
      <Stack gap={16}>
        <Switch
          layout="row"
          label={<OcspLabel locked={ocspLocked} />}
          description="已签发的证书包含用于响应吊销检查的 OCSP 响应器 URL。"
          checked={ocspOn}
          disabledReason={
            saveBlock ?? (ocspLocked && !ocspOn ? "OCSP is on the Enterprise plan" : undefined)
          }
          onCheckedChange={(checked) =>
            apply({ isOcspEnabled: checked }, checked ? "OCSP enabled" : "OCSP disabled")
          }
        />
        {ocspOn && (
          <Field label="OCSP 响应程序 URL">
            <Snippet
              label="OCSP 响应程序 URL"
              value={`${window.origin}/api/v1/cert-manager/ocsp/${ca.id}`}
              maxLines={3}
              size="sm"
            />
          </Field>
        )}
        <Switch
          layout="row"
          label="托管 CRL URL"
          description="在签发的证书中嵌入由 Infisical 管理的 CRL 端点。关闭此选项则仅包含镜像 URL。"
          checked={!ca.configuration.disableManagedCrlDistributionPointUrl}
          disabledReason={saveBlock}
          onCheckedChange={(checked) =>
            apply(
              { disableManagedCrlDistributionPointUrl: !checked },
              checked ? "Managed CRL URL enabled" : "Managed CRL URL disabled"
            )
          }
        />
        <CrlDetails ca={ca} editBlock={editBlock} onEdit={setEditing} />
      </Stack>
      {editing && (
        <CrlSettingsDialog
          ca={ca}
          plan={plan}
          setting={editing}
          onClose={() => setEditing(undefined)}
        />
      )}
    </Card>
  );
};

export const CrlList = ({ ca, plan }: { ca: TInternalCertificateAuthority; plan?: CaPlan }) => {
  const { permission } = useCaScope();
  const adapter = useV4Adapter("certificateAuthorities");
  const { data: crls = [], isPending } = adapter.useCaCrls(ca.id);
  const regenerate = adapter.useRegenerateCaCrl();
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();
  const [confirming, setConfirming] = useState(false);
  const regenerateBlock =
    caBlock(permission, ProjectPermissionCertificateAuthorityActions.Edit, ca.name) ??
    (ca.status === CaStatus.PENDING_CERTIFICATE
      ? "This CA has no certificate yet. Add one before regenerating the CRL"
      : undefined) ??
    (expired(ca) ? "Renew this expired CA to regenerate the CRL" : undefined);

  return (
    <>
      <List
        label="证书吊销列表"
        title="证书吊销列表"
        loading={isPending}
        loadingRows={2}
        action={
          crls.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              icon="sync"
              disabledReason={regenerateBlock}
              onClick={() => {
                if (plan?.caCrl) {
                  setConfirming(true);
                  return;
                }
                openUpgradeGate({
                  intent: {
                    ...CertificateRevocationListsUpgradeIntent,
                    upgradeLabel: "Unlock CRL regeneration",
                    title: "重新生成 CRL",
                    description:
                      "按需重新生成 CRL 包含在企业版套餐中。请查看套餐以继续。"
                  },
                  paywallKey: "cert-manager.ca-crl-regenerate"
                });
              }}
            >
              重新生成 CRL
            </Button>
          )
        }
        empty={
          <EmptyState
            size="sm"
            media="bare"
            icon="file"
            title="暂无 CRL"
            description="一旦此 CA 拥有证书，即会发布 CRL。"
          />
        }
      >
        {crls.map((crl) => {
          const url = `${window.origin}/api/v1/cert-manager/crl/${crl.id}/der`;
          return (
            <ListRow
              key={crl.id}
              value={crl.id}
              label={url}
              media={<Icon name="file" />}
              title={<MiddleTruncate text={url} mono />}
              description={`已更新 ${format(new Date(crl.thisUpdate), "yyyy-MM-dd")}，下次更新 ${format(new Date(crl.nextUpdate), "yyyy-MM-dd")}`}
              meta={crl.crlNumber === null ? undefined : `CRL ${crl.crlNumber}`}
              actions={
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon-row" icon="more" iconOnly>
                      CRL 选项
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onSelect={async () => {
                        if (await copyText(url)) saved("CRL URL copied");
                      }}
                    >
                      <Icon name="copy" />
                      复制 CRL URL
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() =>
                        downloadTxtFile(
                          crl.crlNumber === null
                            ? `${ca.name}-crl.pem`
                            : `${ca.name}-crl-${crl.crlNumber}.pem`,
                          crl.crl
                        )
                      }
                    >
                      <Icon name="download" />
                      下载 CRL
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              }
            />
          );
        })}
      </List>
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent pending={regenerate.isPending}>
          <AlertDialogHeader>
            <AlertDialogTitle>确定要重新生成 CRL 吗？</AlertDialogTitle>
            <AlertDialogDescription>
              包含当前已吊销证书列表的新 CRL 将替换同一 URL 处的旧列表。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              loading={regenerate.isPending}
              onClick={async () => {
                try {
                  await regenerate.mutateAsync({ caId: ca.id });
                  saved("CRL regenerated");
                  setConfirming(false);
                } catch (error) {
                  failed("Could not regenerate the CRL", error);
                }
              }}
            >
              重新生成 CRL
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {upgradeGate}
    </>
  );
};
