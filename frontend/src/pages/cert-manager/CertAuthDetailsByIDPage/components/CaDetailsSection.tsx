import { useEffect, useRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { subject } from "@casl/ability";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { addDays, format } from "date-fns";
import {
  AlertTriangleIcon,
  CheckIcon,
  ClipboardListIcon,
  ExternalLinkIcon,
  InfoIcon,
  LoaderIcon,
  PencilIcon
} from "lucide-react";
import { z } from "zod";

import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import { ProjectPermissionCan } from "@app/components/permissions";
import {
  Alert,
  AlertTitle,
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CopyButton,
  Detail,
  DetailGroup,
  DetailLabel,
  DetailValue,
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DiscardChangesAlertDialog,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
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
  useOrganization,
  useProject
} from "@app/context";
import { useTimedReset } from "@app/hooks";
import {
  CaRenewalStatus,
  CaStatus,
  CaType,
  InternalCaType,
  useGetCa,
  useGetCaAutoRenewal,
  useUpdateCa,
  useUpdateCaAutoRenewal
} from "@app/hooks/api";
import { caStatusToNameMap, caTypeToNameMap } from "@app/hooks/api/ca/constants";
import { caKeys } from "@app/hooks/api/ca/queries";
import { TInternalCertificateAuthority } from "@app/hooks/api/ca/types";
import {
  certKeyAlgorithmToNameMap,
  compositeClassicalKeyNameMap
} from "@app/hooks/api/certificates/constants";
import { CertKeySource, certKeySourceLabels } from "@app/hooks/api/signers";
import { useDiscardChangesGuard } from "@app/hooks/useDiscardChangesGuard";
import { usePopUp } from "@app/hooks/usePopUp";

type Props = {
  caId: string;
};

const getStatusVariant = (status: CaStatus) => {
  switch (status) {
    case CaStatus.ACTIVE:
      return "success";
    case CaStatus.PENDING_CERTIFICATE:
      return "warning";
    case CaStatus.DISABLED:
      return "danger";
    default:
      return "neutral";
  }
};

const caSettingsSchema = z
  .object({
    hasDeleteProtection: z.boolean(),
    autoRenewalEnabled: z.boolean(),
    autoRenewalDaysBeforeExpiry: z.coerce.number()
  })
  .superRefine((data, ctx) => {
    if (
      data.autoRenewalEnabled &&
      (data.autoRenewalDaysBeforeExpiry < 1 || data.autoRenewalDaysBeforeExpiry > 30)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["autoRenewalDaysBeforeExpiry"],
        message: "Must be between 1 and 30 days"
      });
    }
  });

type CaSettingsFormData = z.infer<typeof caSettingsSchema>;

export const CaDetailsSection = ({ caId }: Props) => {
  const { currentOrg } = useOrganization();
  const { currentProject } = useProject();
  const queryClient = useQueryClient();
  const [, isCopyingId, setCopyTextId] = useTimedReset<string>({
    initialState: "Copy ID to clipboard"
  });
  const [, isCopyingKeyArn, setCopyTextKeyArn] = useTimedReset<string>({
    initialState: "Copy ARN to clipboard"
  });
  const { popUp, handlePopUpToggle } = usePopUp(["editSettings"] as const);

  const { data } = useGetCa({
    caId,
    type: CaType.INTERNAL
  });

  const ca = data as TInternalCertificateAuthority;

  const { data: parentCaData } = useGetCa({
    caId: ca?.configuration?.parentCaId || "",
    type: CaType.INTERNAL,
    options: {
      enabled: Boolean(ca?.configuration?.parentCaId)
    }
  });

  const parentCa = parentCaData as TInternalCertificateAuthority | undefined;

  const isHsmBacked = ca?.configuration?.keySource === CertKeySource.Hsm;

  const isAwsKmsBacked = ca?.configuration?.keySource === CertKeySource.AwsKms;
  const classicalKeyLabelPrefix = ca?.configuration?.postQuantumExternalKeyId
    ? `${(compositeClassicalKeyNameMap as Record<string, string>)[ca.configuration.keyAlgorithm]} `
    : "";

  const { data: autoRenewal } = useGetCaAutoRenewal(caId, {
    enabled:
      Boolean(caId) &&
      (ca?.status === CaStatus.ACTIVE || ca?.status === CaStatus.PENDING_CERTIFICATE)
  });

  const prevStatusRef = useRef(autoRenewal?.lastRenewalStatus);
  useEffect(() => {
    const prevStatus = prevStatusRef.current;
    const currentStatus = autoRenewal?.lastRenewalStatus;
    prevStatusRef.current = currentStatus;

    if (
      prevStatus === CaRenewalStatus.PENDING &&
      currentStatus &&
      currentStatus !== CaRenewalStatus.PENDING
    ) {
      queryClient.invalidateQueries({ queryKey: caKeys.getCaById(caId) });
      queryClient.invalidateQueries({ queryKey: caKeys.getCaCerts(caId) });
      queryClient.invalidateQueries({ queryKey: caKeys.getCaCert(caId) });
      queryClient.invalidateQueries({
        queryKey: caKeys.listCasByTypeAndProjectId(CaType.INTERNAL)
      });
    }
  }, [autoRenewal?.lastRenewalStatus, caId, currentProject.id, queryClient]);

  const { mutateAsync: updateAutoRenewal } = useUpdateCaAutoRenewal();
  const { mutateAsync: updateCa } = useUpdateCa();

  const {
    control,
    handleSubmit,
    reset,
    watch,
    formState: { isSubmitting, isDirty }
  } = useForm<CaSettingsFormData>({
    resolver: zodResolver(caSettingsSchema),
    values: {
      hasDeleteProtection: ca?.hasDeleteProtection ?? false,
      autoRenewalEnabled: autoRenewal?.autoRenewalEnabled ?? false,
      autoRenewalDaysBeforeExpiry: autoRenewal?.autoRenewalDaysBeforeExpiry ?? 30
    }
  });

  const watchEnabled = watch("autoRenewalEnabled");

  const closeSettings = () => {
    reset();
    handlePopUpToggle("editSettings", false);
  };

  const { confirmDiscard, isDiscardDialogOpen, requestDiscard, setIsDiscardDialogOpen } =
    useDiscardChangesGuard({ isDirty, onDiscard: closeSettings });

  if (!ca) {
    return <div />;
  }

  const showAutoRenewal =
    (ca.status === CaStatus.ACTIVE || ca.status === CaStatus.PENDING_CERTIFICATE) && autoRenewal;

  const onSettingsSubmit = async ({
    hasDeleteProtection,
    autoRenewalEnabled,
    autoRenewalDaysBeforeExpiry
  }: CaSettingsFormData) => {
    if (
      showAutoRenewal &&
      (autoRenewalEnabled !== autoRenewal.autoRenewalEnabled ||
        (autoRenewalEnabled &&
          autoRenewalDaysBeforeExpiry !== autoRenewal.autoRenewalDaysBeforeExpiry))
    ) {
      await updateAutoRenewal({
        caId,
        autoRenewalEnabled,
        ...(autoRenewalEnabled && { autoRenewalDaysBeforeExpiry })
      });
    }
    if (hasDeleteProtection !== ca.hasDeleteProtection) {
      await updateCa({ id: caId, type: CaType.INTERNAL, hasDeleteProtection });
    }
    createNotification({
      text: "证书颁发机构设置已更新",
      type: "success"
    });
    handlePopUpToggle("editSettings", false);
  };

  const getNextRenewalDate = () => {
    if (
      !autoRenewal?.autoRenewalEnabled ||
      !autoRenewal.autoRenewalDaysBeforeExpiry ||
      !ca.configuration.notAfter
    ) {
      return null;
    }
    return addDays(new Date(ca.configuration.notAfter), -autoRenewal.autoRenewalDaysBeforeExpiry);
  };

  return (
    <>
      <Card className="w-full">
        <CardHeader className="border-b">
          <CardTitle>详情</CardTitle>
          <CardDescription>证书颁发机构详情</CardDescription>
          <CardAction>
            <ProjectPermissionCan
              I={ProjectPermissionCertificateAuthorityActions.Edit}
              a={subject(ProjectPermissionSub.CertificateAuthorities, { name: ca.name })}
            >
              {(isAllowed) => (
                <IconButton
                  aria-label="编辑证书颁发机构设置"
                  variant="outline"
                  size="xs"
                  isDisabled={!isAllowed}
                  onClick={() => handlePopUpToggle("editSettings", true)}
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
              <DetailLabel>CA 类型</DetailLabel>
              <DetailValue>{caTypeToNameMap[ca.configuration.type]}</DetailValue>
            </Detail>

            <Detail>
              <DetailLabel>CA ID</DetailLabel>
              <DetailValue className="flex items-center gap-x-1">
                <span className="break-all">{ca.id}</span>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <IconButton
                      variant="ghost"
                      size="xs"
                      onClick={async () => {
                        if (!(await copyToClipboardOrNotify(ca.id))) return;
                        setCopyTextId("Copied");
                      }}
                    >
                      {isCopyingId ? <CheckIcon /> : <ClipboardListIcon className="text-label" />}
                    </IconButton>
                  </TooltipTrigger>
                  <TooltipContent>{isCopyingId ? "已复制" : "复制 ID 到剪贴板"}</TooltipContent>
                </Tooltip>
              </DetailValue>
            </Detail>

            {ca.configuration.type === InternalCaType.INTERMEDIATE &&
              ca.status !== CaStatus.PENDING_CERTIFICATE && (
                <Detail>
                  <DetailLabel>上级 CA</DetailLabel>
                  <DetailValue className="flex items-center gap-x-1">
                    {ca.configuration.parentCaId ? (
                      <Badge variant="neutral" asChild>
                        <Link
                          to="/organizations/$orgId/cert-manager/ca/$caId"
                          params={{
                            orgId: currentOrg.id,
                            caId: ca.configuration.parentCaId
                          }}
                        >
                          {parentCa?.name || ca.configuration.parentCaId}
                          <ExternalLinkIcon />
                        </Link>
                      </Badge>
                    ) : (
                      <span className="break-all">不适用 - 外部父级 CA</span>
                    )}
                  </DetailValue>
                </Detail>
              )}

            <Detail>
              <DetailLabel>名称</DetailLabel>
              <DetailValue>{ca.name}</DetailValue>
            </Detail>

            <Detail>
              <DetailLabel>状态</DetailLabel>
              <DetailValue>
                <Badge variant={getStatusVariant(ca.status)}>{caStatusToNameMap[ca.status]}</Badge>
              </DetailValue>
            </Detail>

            <Detail>
              <DetailLabel>密钥算法</DetailLabel>
              <DetailValue>{certKeyAlgorithmToNameMap[ca.configuration.keyAlgorithm]}</DetailValue>
            </Detail>

            <Detail>
              <DetailLabel>密钥来源</DetailLabel>
              <DetailValue>
                <Badge variant={isHsmBacked || isAwsKmsBacked ? "info" : "neutral"}>
                  {certKeySourceLabels[ca.configuration.keySource ?? CertKeySource.Infisical]}
                </Badge>
              </DetailValue>
            </Detail>

            {isHsmBacked && (
              <>
                <Detail>
                  <DetailLabel>HSM 连接器</DetailLabel>
                  <DetailValue className="break-all">
                    {ca.configuration.hsmConnectorName ?? ca.configuration.hsmConnectorId ?? "-"}
                  </DetailValue>
                </Detail>
                {ca.configuration.postQuantumExternalKeyId && (
                  <Detail>
                    <DetailLabel>HSM ML-DSA 密钥标签</DetailLabel>
                    <DetailValue className="font-mono break-all">
                      {ca.configuration.postQuantumExternalKeyId}
                    </DetailValue>
                  </Detail>
                )}
                {ca.configuration.externalKeyId && (
                  <Detail>
                    <DetailLabel>HSM {classicalKeyLabelPrefix}密钥标签</DetailLabel>
                    <DetailValue className="font-mono break-all">
                      {ca.configuration.externalKeyId}
                    </DetailValue>
                  </Detail>
                )}
              </>
            )}

            {isAwsKmsBacked && (
              <>
                <Detail>
                  <DetailLabel>AWS 连接</DetailLabel>
                  <DetailValue className="break-all">
                    {ca.configuration.appConnectionName ?? ca.configuration.appConnectionId ?? "-"}
                  </DetailValue>
                </Detail>
                {ca.configuration.externalKeyId && (
                  <>
                    <Detail>
                      <DetailLabel>区域</DetailLabel>
                      <DetailValue>{ca.configuration.region ?? "-"}</DetailValue>
                    </Detail>
                    {ca.configuration.postQuantumExternalKeyId && (
                      <Detail>
                        <DetailLabel>ML-DSA 密钥 ARN</DetailLabel>
                        <DetailValue className="flex items-center gap-x-1">
                          <span className="break-all">
                            {ca.configuration.postQuantumExternalKeyId}
                          </span>
                          <CopyButton
                            className="shrink-0"
                            value={ca.configuration.postQuantumExternalKeyId}
                            ariaLabel="Copy ML-DSA key ARN"
                          />
                        </DetailValue>
                      </Detail>
                    )}
                    <Detail>
                      <DetailLabel>{classicalKeyLabelPrefix}密钥 ARN</DetailLabel>
                      <DetailValue className="flex items-center gap-x-1">
                        <span className="break-all">{ca.configuration.externalKeyId}</span>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <IconButton
                              variant="ghost"
                              size="xs"
                              aria-label="复制密钥 ARN"
                              onClick={async () => {
                                const keyArn = ca.configuration.externalKeyId as string;
                                if (!(await copyToClipboardOrNotify(keyArn))) return;
                                setCopyTextKeyArn("Copied");
                              }}
                            >
                              {isCopyingKeyArn ? (
                                <CheckIcon />
                              ) : (
                                <ClipboardListIcon className="text-label" />
                              )}
                            </IconButton>
                          </TooltipTrigger>
                          <TooltipContent>
                            {isCopyingKeyArn ? "已复制" : "复制 ARN 到剪贴板"}
                          </TooltipContent>
                        </Tooltip>
                      </DetailValue>
                    </Detail>
                  </>
                )}
              </>
            )}

            <Detail>
              <DetailLabel>删除保护</DetailLabel>
              <DetailValue>
                <Badge variant={ca.hasDeleteProtection ? "success" : "neutral"}>
                  {ca.hasDeleteProtection ? "已启用" : "已禁用"}
                </Badge>
              </DetailValue>
            </Detail>

            {showAutoRenewal && (
              <>
                <Detail>
                  <DetailLabel>自动续期</DetailLabel>
                  <DetailValue>
                    <Badge variant={autoRenewal.autoRenewalEnabled ? "success" : "neutral"}>
                      {autoRenewal.autoRenewalEnabled ? "已启用" : "已禁用"}
                    </Badge>
                  </DetailValue>
                </Detail>

                {autoRenewal.lastRenewalAt && (
                  <Detail>
                    <DetailLabel>上次续期</DetailLabel>
                    <DetailValue>
                      {format(new Date(autoRenewal.lastRenewalAt), "MMM d, yyyy 'at' h:mm a")}
                    </DetailValue>
                  </Detail>
                )}

                {autoRenewal.lastRenewalStatus && (
                  <Detail>
                    <DetailLabel>上次安装状态</DetailLabel>
                    <DetailValue>
                      {autoRenewal.lastRenewalStatus === CaRenewalStatus.FAILED &&
                      autoRenewal.lastRenewalMessage ? (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Badge variant="danger">失败</Badge>
                          </TooltipTrigger>
                          <TooltipContent side="right" className="max-w-md break-words">
                            {autoRenewal.lastRenewalMessage}
                          </TooltipContent>
                        </Tooltip>
                      ) : (
                        <Badge
                          variant={(() => {
                            if (autoRenewal.lastRenewalStatus === CaRenewalStatus.SUCCESS)
                              return "success";
                            if (autoRenewal.lastRenewalStatus === CaRenewalStatus.PENDING)
                              return "info";
                            return "danger";
                          })()}
                        >
                          {autoRenewal.lastRenewalStatus === CaRenewalStatus.PENDING
                            ? "Installing..."
                            : autoRenewal.lastRenewalStatus.charAt(0).toUpperCase() +
                              autoRenewal.lastRenewalStatus.slice(1)}
                        </Badge>
                      )}
                    </DetailValue>
                  </Detail>
                )}
              </>
            )}
          </DetailGroup>

          {showAutoRenewal && autoRenewal.lastRenewalStatus === CaRenewalStatus.PENDING && (
            <Alert variant="info" className="mt-2">
              <LoaderIcon className="animate-spin" />
              <AlertTitle>证书正在安装中...</AlertTitle>
            </Alert>
          )}

          {showAutoRenewal &&
            autoRenewal.lastRenewalStatus !== CaRenewalStatus.PENDING &&
            autoRenewal.autoRenewalEnabled &&
            (autoRenewal.lastRenewalStatus === CaRenewalStatus.FAILED &&
            autoRenewal.lastRenewalMessage ? (
              <Alert className="mt-2 border-warning/20 bg-warning/5 text-warning">
                <AlertTriangleIcon />
                <AlertTitle>上次续期失败： {autoRenewal.lastRenewalMessage}</AlertTitle>
              </Alert>
            ) : (
              (() => {
                const nextRenewalDate = getNextRenewalDate();
                if (!nextRenewalDate) return null;
                return (
                  <Alert variant="info" className="mt-2">
                    <InfoIcon />
                    <AlertTitle>
                      下次自动续期： {format(nextRenewalDate, "MMM d, yyyy")}
                    </AlertTitle>
                  </Alert>
                );
              })()
            ))}
        </CardContent>
      </Card>

      <Dialog
        open={popUp.editSettings.isOpen}
        onOpenChange={(isOpen) => {
          if (isOpen) handlePopUpToggle("editSettings", true);
          else requestDiscard();
        }}
      >
        <DialogContent isPending={isSubmitting}>
          <DialogHeader>
            <DialogTitle>编辑设置</DialogTitle>
          </DialogHeader>
          <form className="flex flex-col gap-6" onSubmit={handleSubmit(onSettingsSubmit)}>
            <Controller
              control={control}
              name="hasDeleteProtection"
              render={({ field: { value, onChange } }) => (
                <Field orientation="horizontal">
                  <FieldContent>
                    <FieldLabel htmlFor="delete-protection-enabled">删除保护</FieldLabel>
                    <FieldDescription>
                      在关闭此选项前，防止此证书颁发机构被删除。
                    </FieldDescription>
                  </FieldContent>
                  <Toggle
                    id="delete-protection-enabled"
                    variant="project"
                    checked={value}
                    onCheckedChange={onChange}
                  />
                </Field>
              )}
            />
            {showAutoRenewal && (
              <Controller
                control={control}
                name="autoRenewalEnabled"
                render={({ field: { value, onChange } }) => (
                  <Field orientation="horizontal">
                    <FieldLabel htmlFor="auto-renewal-enabled">自动续期</FieldLabel>
                    <Toggle
                      id="auto-renewal-enabled"
                      variant="project"
                      checked={value}
                      onCheckedChange={onChange}
                    />
                  </Field>
                )}
              />
            )}
            {showAutoRenewal && watchEnabled && (
              <Controller
                control={control}
                name="autoRenewalDaysBeforeExpiry"
                render={({ field, fieldState: { error } }) => (
                  <Field>
                    <FieldLabel htmlFor="auto-renewal-days-before-expiry">
                      过期前天数
                    </FieldLabel>
                    <Input
                      {...field}
                      id="auto-renewal-days-before-expiry"
                      type="number"
                      min={1}
                      max={30}
                      isError={Boolean(error)}
                    />
                    <FieldDescription>
                      触发证书自动续订的到期前天数
                    </FieldDescription>
                    <FieldError>{error?.message}</FieldError>
                  </Field>
                )}
              />
            )}
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="ghost">取消</Button>
              </DialogClose>
              <Button type="submit" variant="project" isPending={isSubmitting}>
                保存
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <DiscardChangesAlertDialog
        open={isDiscardDialogOpen}
        onOpenChange={setIsDiscardDialogOpen}
        onDiscard={confirmDiscard}
        title="放弃更改？"
        description="您对此证书颁发机构设置的更改将会丢失。"
      />
    </>
  );
};
