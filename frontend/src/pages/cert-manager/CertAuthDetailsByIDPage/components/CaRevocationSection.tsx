import { Controller, useFieldArray, useForm } from "react-hook-form";
import { subject } from "@casl/ability";
import { zodResolver } from "@hookform/resolvers/zod";
import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { z } from "zod";

import {
  CertificateRevocationListsUpgradeIntent,
  useUpgradeGate
} from "@app/components/license/UpgradeGate";
import { createNotification } from "@app/components/notifications";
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
  Detail,
  DetailGroup,
  DetailLabel,
  DetailValue,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  IconButton,
  Input,
  Toggle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import {
  ProjectPermissionCertificateAuthorityActions,
  ProjectPermissionSub,
  useSubscription
} from "@app/context";
import {
  CaType,
  DEFAULT_CRL_VALIDITY_DAYS,
  MAX_DISTRIBUTION_POINT_URL_LENGTH,
  MAX_INTERNAL_CA_DISTRIBUTION_POINT_URLS,
  useGetCa,
  useUpdateCa
} from "@app/hooks/api";
import { TInternalCertificateAuthority } from "@app/hooks/api/ca/types";
import { usePopUp } from "@app/hooks/usePopUp";
import {
  CrlValidityDaysField,
  crlValidityDaysSchema
} from "@app/pages/cert-manager/components/CrlValidityDaysField";

type Props = {
  caId: string;
};

const distributionPointUrlEntrySchema = z.object({
  value: z
    .string()
    .trim()
    .max(MAX_DISTRIBUTION_POINT_URL_LENGTH, "URL 过长")
    .url("必须是有效的 URL")
    .refine((url) => /^https?:\/\//i.test(url), { message: "URL 必须使用 http:// 或 https://" })
});

const editSchema = z.object({
  isOcspEnabled: z.boolean(),
  disableManagedCrlDistributionPointUrl: z.boolean(),
  crlDistributionPointUrls: z
    .array(distributionPointUrlEntrySchema)
    .max(
      MAX_INTERNAL_CA_DISTRIBUTION_POINT_URLS,
      `最多允许 ${MAX_INTERNAL_CA_DISTRIBUTION_POINT_URLS} 个 URL`
    )
    .superRefine((entries, ctx) => {
      const seen = new Set<string>();
      entries.forEach((entry, index) => {
        const normalized = entry.value.trim().replace(/\/+$/, "").toLowerCase();
        if (seen.has(normalized)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [index, "value"],
            message: "Duplicate URL"
          });
        }
        seen.add(normalized);
      });
    }),
  crlValidityDays: crlValidityDaysSchema
});

type EditFormData = z.infer<typeof editSchema>;

export const CaRevocationSection = ({ caId }: Props) => {
  const { popUp, handlePopUpToggle } = usePopUp(["editRevocation"] as const);
  const { subscription } = useSubscription();
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();

  const { data } = useGetCa({ caId, type: CaType.INTERNAL });
  const ca = data as TInternalCertificateAuthority | undefined;

  const { mutateAsync: updateCa } = useUpdateCa();

  const {
    control,
    handleSubmit,
    reset,
    trigger,
    formState: { isSubmitting }
  } = useForm<EditFormData>({
    resolver: zodResolver(editSchema),
    values: {
      isOcspEnabled: ca?.configuration.isOcspEnabled ?? false,
      disableManagedCrlDistributionPointUrl:
        ca?.configuration.disableManagedCrlDistributionPointUrl ?? false,
      crlDistributionPointUrls: (ca?.configuration.crlDistributionPointUrls ?? []).map((value) => ({
        value
      })),
      crlValidityDays: ca?.configuration.crlValidityDays ?? DEFAULT_CRL_VALIDITY_DAYS
    }
  });

  const crlUrls = useFieldArray({ control, name: "crlDistributionPointUrls" });

  if (!ca) return null;

  const canUseOcsp = Boolean(subscription.pkiOcsp);
  const isOcspEnabled = ca.configuration.isOcspEnabled ?? false;
  const ocspResponderUrl = `${window.origin}/api/v1/cert-manager/ocsp/${ca.id}`;
  const mirrorUrls = ca.configuration.crlDistributionPointUrls ?? [];
  const crlValidityDays = ca.configuration.crlValidityDays ?? DEFAULT_CRL_VALIDITY_DAYS;
  const isCaExpired = Boolean(
    ca.configuration.notAfter && new Date(ca.configuration.notAfter) <= new Date()
  );

  const handleAddCrlUrl = () => {
    if (!subscription.caCrl) {
      openUpgradeGate({
        intent: CertificateRevocationListsUpgradeIntent,
        paywallKey: "cert-manager.ca-distribution-points"
      });
      return;
    }
    crlUrls.append({ value: "" });
  };

  const onEditSubmit = async (values: EditFormData) => {
    const submittedMirrorUrls = values.crlDistributionPointUrls.map(({ value }) => value);
    const isMirrorUrlListChanged =
      submittedMirrorUrls.length !== mirrorUrls.length ||
      submittedMirrorUrls.some((url, index) => url !== mirrorUrls[index]);

    const changedConfiguration = {
      ...(values.isOcspEnabled !== isOcspEnabled && { isOcspEnabled: values.isOcspEnabled }),
      ...(values.disableManagedCrlDistributionPointUrl !==
        (ca.configuration.disableManagedCrlDistributionPointUrl ?? false) && {
        disableManagedCrlDistributionPointUrl: values.disableManagedCrlDistributionPointUrl
      }),
      ...(isMirrorUrlListChanged && { crlDistributionPointUrls: submittedMirrorUrls }),
      ...(values.crlValidityDays !== crlValidityDays && { crlValidityDays: values.crlValidityDays })
    };

    if (Object.keys(changedConfiguration).length === 0) {
      handlePopUpToggle("editRevocation", false);
      return;
    }

    try {
      const { crlWarning } = await updateCa({
        id: ca.id,
        type: CaType.INTERNAL,
        configuration: changedConfiguration as TInternalCertificateAuthority["configuration"]
      });
      handlePopUpToggle("editRevocation", false);
      if (crlWarning) {
        createNotification({
          title: "吊销设置已更新，CRL 未重新生成",
          text: crlWarning,
          type: "warning"
        });
        return;
      }
      createNotification({ text: "吊销设置已更新", type: "success" });
    } catch {
      handlePopUpToggle("editRevocation", true);
    }
  };

  return (
    <>
      <Card className="w-full">
        <CardHeader className="border-b">
          <CardTitle>吊销</CardTitle>
          <CardDescription>
            客户端检查此 CA 签发的证书是否已撤销的方式
          </CardDescription>
          <CardAction>
            <ProjectPermissionCan
              I={ProjectPermissionCertificateAuthorityActions.Edit}
              a={subject(ProjectPermissionSub.CertificateAuthorities, { name: ca.name })}
            >
              {(isAllowed) => (
                <IconButton
                  aria-label="编辑吊销"
                  variant="outline"
                  size="xs"
                  isDisabled={!isAllowed}
                  onClick={() => handlePopUpToggle("editRevocation", true)}
                >
                  <PencilIcon />
                </IconButton>
              )}
            </ProjectPermissionCan>
          </CardAction>
        </CardHeader>
        <CardContent>
          <DetailGroup>
            <Detail>
              <DetailLabel>OCSP</DetailLabel>
              <DetailValue>{isOcspEnabled ? "已启用" : "已禁用"}</DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>OCSP 响应程序 URL</DetailLabel>
              <DetailValue>
                {isOcspEnabled ? (
                  <span className="break-all">{ocspResponderUrl}</span>
                ) : (
                  <span className="text-muted">—</span>
                )}
              </DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>托管 CRL URL</DetailLabel>
              <DetailValue>
                {ca.configuration.disableManagedCrlDistributionPointUrl ? "已禁用" : "已启用"}
              </DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>CRL 镜像 URL</DetailLabel>
              <DetailValue>
                {mirrorUrls.length === 0 ? (
                  <span className="text-muted">—</span>
                ) : (
                  <div className="flex flex-col gap-1">
                    {mirrorUrls.map((url) => (
                      <span key={url} className="break-all">
                        {url}
                      </span>
                    ))}
                  </div>
                )}
              </DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>CRL 有效期</DetailLabel>
              <DetailValue>
                {crlValidityDays} {crlValidityDays === 1 ? "天" : "天"}
              </DetailValue>
            </Detail>
          </DetailGroup>
        </CardContent>
      </Card>

      <Dialog
        open={popUp.editRevocation.isOpen}
        onOpenChange={(isOpen) => {
          handlePopUpToggle("editRevocation", isOpen);
          if (!isOpen) reset();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>编辑吊销</DialogTitle>
            <DialogDescription>
              OCSP 和 CRL URL 更改将应用于您保存后签发的证书。更改 CRL 有效期将重新生成 CRL。
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(onEditSubmit)} className="flex flex-col gap-4">
            <FieldGroup>
              <Controller
                control={control}
                name="isOcspEnabled"
                render={({ field: { value, onChange } }) => (
                  <Field orientation="horizontal">
                    <FieldContent>
                      <FieldLabel>
                        启用 OCSP
                        {!canUseOcsp && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Badge variant="info">企业版</Badge>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-xs">
                              OCSP 在 Infisical 企业版套餐中提供。
                            </TooltipContent>
                          </Tooltip>
                        )}
                      </FieldLabel>
                      <FieldDescription>
                        由此 CA 签发的证书包含 OCSP 响应器 URL，该响应器负责应答这些证书的吊销状态查询。
                      </FieldDescription>
                    </FieldContent>
                    <Toggle
                      variant="project"
                      checked={value}
                      onCheckedChange={onChange}
                      disabled={!canUseOcsp && !isOcspEnabled}
                    />
                  </Field>
                )}
              />

              <Controller
                control={control}
                name="disableManagedCrlDistributionPointUrl"
                render={({ field: { value, onChange } }) => (
                  <Field orientation="horizontal">
                    <FieldContent>
                      <FieldLabel>禁用托管 CRL URL</FieldLabel>
                      <FieldDescription>
                        启用后，签发的证书中不会嵌入 Infisical 托管的 CRL 端点，仅包含下方的镜像 URL。
                      </FieldDescription>
                    </FieldContent>
                    <Toggle variant="project" checked={value} onCheckedChange={onChange} />
                  </Field>
                )}
              />

              <Field>
                <FieldLabel>CRL 镜像 URL</FieldLabel>
                <FieldContent>
                  <div className="flex flex-col gap-2">
                    {crlUrls.fields.map((entry, index) => (
                      <Controller
                        key={entry.id}
                        control={control}
                        name={`crlDistributionPointUrls.${index}.value`}
                        render={({ field, fieldState: { error } }) => (
                          <div className="flex items-start gap-2">
                            <div className="flex-1">
                              <Input
                                {...field}
                                placeholder="https://crl.example.com/internal-ca.crl"
                                isError={Boolean(error)}
                              />
                              <FieldError errors={[error]} />
                            </div>
                            <IconButton
                              aria-label="移除 URL"
                              variant="outline"
                              onClick={() => crlUrls.remove(index)}
                            >
                              <Trash2Icon className="h-4 w-4" />
                            </IconButton>
                          </div>
                        )}
                      />
                    ))}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="self-start"
                      isDisabled={crlUrls.fields.length >= MAX_INTERNAL_CA_DISTRIBUTION_POINT_URLS}
                      onClick={handleAddCrlUrl}
                    >
                      <PlusIcon className="h-4 w-4" />
                      添加 URL
                    </Button>
                  </div>
                  <FieldDescription>
                    嵌入在已签发证书中的备用 CRL URL。最多{" "}
                    {MAX_INTERNAL_CA_DISTRIBUTION_POINT_URLS}.
                  </FieldDescription>
                </FieldContent>
              </Field>

              <CrlValidityDaysField
                control={control}
                name="crlValidityDays"
                trigger={trigger}
                isCaExpired={isCaExpired}
              />
            </FieldGroup>

            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="ghost">
                  取消
                </Button>
              </DialogClose>
              <Button type="submit" isPending={isSubmitting} isDisabled={isSubmitting}>
                保存
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {upgradeGate}
    </>
  );
};
