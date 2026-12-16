import { useEffect, useState } from "react";
import { Controller, FieldPath, FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangleIcon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  Button,
  DocumentationLinkBadge,
  Field,
  FieldContent,
  FieldDescription,
  Label,
  SheetFooter,
  Stepper,
  StepperList,
  StepperStep,
  Toggle
} from "@app/components/v3";
import {
  getCertificateDisplayName,
  isPaloAltoNetworksPkiSync,
  PALO_ALTO_NETWORKS_PRIVATE_KEY_NOTE,
  PKI_SYNC_MAP,
  IIS_BINDINGS_STEP_HELP,
  WINDOWS_CERTIFICATE_STORE_SYNC_OPTIONS_HELP
} from "@app/helpers/pkiSyncs";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { usePaloAltoNetworksConnectionListTemplates } from "@app/hooks/api/appConnections/palo-alto-networks";
import {
  PkiSync,
  TPkiSync,
  TPkiSyncRemovalOptions,
  useCanSetHealthCheckCommand,
  useCanSetPostSyncCommand,
  usePkiSyncOption,
  usePreviewPkiSyncFilters,
  useUpdatePkiSync
} from "@app/hooks/api/pkiSyncs";
import { TPkiSyncFilterPreview } from "@app/hooks/api/pkiSyncs/types";

import {
  arePkiSyncRemovalOptionsComplete,
  hasPkiSyncRemovalOptions,
  PkiSyncRemovalOptionsFields
} from "../PkiSyncRemovalOptionsFields";
import { PkiSyncCertificatesFields } from "./PkiSyncCertificatesFields";
import { PkiSyncDestinationFields } from "./PkiSyncDestinationFields";
import { PkiSyncDetailsFields } from "./PkiSyncDetailsFields";
import { PkiSyncFieldMappingsFields } from "./PkiSyncFieldMappingsFields";
import { PkiSyncHealthCheckCommandFields } from "./PkiSyncHealthCheckCommandFields";
import { PkiSyncIisBindingsFields } from "./PkiSyncIisBindingsFields";
import { PkiSyncOptionsFields } from "./PkiSyncOptionsFields";
import { PkiSyncPostSyncCommandFields } from "./PkiSyncPostSyncCommandFields";
import { PkiSyncTargetHostField } from "./PkiSyncTargetHostField";
import {
  isPaloAltoNetworksTemplateMissing,
  PALO_ALTO_NETWORKS_TEMPLATE_REQUIRED_MESSAGE
} from "./schemas/palo-alto-networks-pki-sync-destination-schema";
import {
  removeUnusedKeystoreOptions,
  TUpdatePkiSyncForm,
  UpdatePkiSyncFormSchema
} from "./schemas/pki-sync-schema";
import { StepTitle } from "./StepTitle";

type Props = {
  onComplete: (pkiSync: TPkiSync) => void;
  pkiSync: TPkiSync;
  onDirtyChange?: (isDirty: boolean) => void;
  onCancel?: () => void;
  initialStepKey?: TPkiSyncEditStepKey;
};

export type TPkiSyncEditStepKey =
  | "destination"
  | "targetHost"
  | "options"
  | "iisBindings"
  | "mappings"
  | "hostCommands"
  | "certificates"
  | "details";

type FormStep = {
  key: TPkiSyncEditStepKey;
  name: string;
  description: string;
  title: string;
  subtitle: string;
  rightLabel: string;
  rightDescription: string;
  isOptional?: boolean;
};

const getFormSteps = (
  destination: PkiSync,
  canRunHostCommands: boolean,
  needsTargetHost: boolean
): FormStep[] => {
  const steps: FormStep[] = [
    {
      key: "destination",
      name: "Destination",
      description: "同步目标",
      title: "目标",
      subtitle: "选择连接并配置目标位置。",
      rightLabel: "DESTINATION",
      rightDescription:
        "Choose the connection and the destination where certificates will be pushed. The available fields depend on the selected service."
    },
    ...(needsTargetHost
      ? ([
          {
            key: "targetHost",
            name: "Target Host",
            description: "要访问的机器",
            title: "目标主机",
            subtitle: "为此同步要分发到的目标机器命名并指定访问方式。",
            rightLabel: "TARGET HOST",
            rightDescription:
              "An LDAP Connection supplies the credential for a whole domain rather than one machine, so each sync names its own host.\n\nMachines found in the directory are offered as suggestions, and you can enter one that is not listed."
          }
        ] as FormStep[])
      : []),
    {
      key: "options",
      name: "Sync Options",
      description: "同步行为",
      title: "同步选项",
      subtitle: "控制证书的写入方式及是否自动同步。",
      rightLabel: "SYNC OPTIONS",
      rightDescription:
        destination === PkiSync.WindowsCertificateStore
          ? WINDOWS_CERTIFICATE_STORE_SYNC_OPTIONS_HELP
          : "Control how certificates are synced, such as whether stale certificates are removed and whether the root CA is included. Auto-Sync pushes changes automatically as they occur."
    }
  ];

  if (destination === PkiSync.WindowsCertificateStore) {
    steps.push({
      key: "iisBindings",
      name: "IIS Bindings",
      description: "要更新的 IIS 站点",
      title: "IIS 绑定",
      subtitle: IIS_BINDINGS_STEP_HELP.subtitle,
      rightLabel: "IIS BINDINGS",
      rightDescription: IIS_BINDINGS_STEP_HELP.rightDescription,
      isOptional: true
    });
  }

  if (destination === PkiSync.Chef || destination === PkiSync.AwsSecretsManager) {
    steps.push({
      key: "mappings",
      name: "Mappings",
      description: "字段映射",
      title: "字段映射",
      subtitle: "将每个证书组件映射到目标位置使用的字段名称。",
      rightLabel: "MAPPINGS",
      rightDescription:
        "Map each certificate component (certificate, private key, and chain) to the field names used at the destination."
    });
  }

  if (canRunHostCommands) {
    steps.push({
      key: "hostCommands",
      name: "Commands",
      description: "主机上的命令",
      title: "命令",
      subtitle: "可选地在同步前检查主机，并在同步后执行相应操作。",
      rightLabel: "COMMANDS",
      rightDescription:
        "The health check runs first. If the host is not ready, the sync stops and no certificate is delivered.\n\nThe post-sync command runs after the certificates are written, so a service can reload and pick up the new one. It only runs when the sync delivers a certificate. If either command fails, the sync is marked failed.",
      isOptional: true
    });
  }

  steps.push({
    key: "certificates",
    name: "Certificates",
    description: "筛选条件与证书",
    title: "证书",
    subtitle: "描述此同步中包含的证书。",
    rightLabel: "CERTIFICATES",
    rightDescription: `Anything in the application matching these filters is synced as it is issued, and anything that stops matching is no longer synced. Nothing changes until you save.${
      isPaloAltoNetworksPkiSync(destination) ? `\n\n${PALO_ALTO_NETWORKS_PRIVATE_KEY_NOTE}` : ""
    }`
  });

  steps.push({
    key: "details",
    name: "Details",
    description: "名称和描述",
    title: "详情",
    subtitle: "为此同步指定名称和可选描述。",
    rightLabel: "DETAILS",
    rightDescription:
      "Give this sync a name and an optional description so your team can identify it later."
  });

  return steps;
};

const LDAP_TARGET_DEFAULTS = {
  host: undefined,
  port: undefined,
  sslEnabled: undefined,
  sslRejectUnauthorized: undefined,
  sslCertificate: undefined
};

export const EditPkiSyncForm = ({
  pkiSync,
  onComplete,
  onDirtyChange,
  onCancel,
  initialStepKey
}: Props) => {
  const updatePkiSync = useUpdatePkiSync();
  const { name: destinationName } = PKI_SYNC_MAP[pkiSync.destination];
  const { syncOption } = usePkiSyncOption(pkiSync.destination);
  const canSetPostSyncCommand = useCanSetPostSyncCommand(pkiSync.applicationId);
  const canSetHealthCheckCommand = useCanSetHealthCheckCommand(pkiSync.applicationId);
  const [selectedStepIndex, setSelectedStepIndex] = useState(() => {
    const initialSteps = getFormSteps(
      pkiSync.destination,
      Boolean(syncOption?.canRunHealthCheckCommand || syncOption?.canRunPostSyncCommand),
      pkiSync.connection.app === AppConnection.LDAP
    );
    const initialIndex = initialSteps.findIndex((step) => step.key === initialStepKey);
    return initialIndex === -1 ? 0 : initialIndex;
  });

  const formMethods = useForm<TUpdatePkiSyncForm>({
    resolver: zodResolver(UpdatePkiSyncFormSchema),
    defaultValues: {
      name: pkiSync.name,
      destination: pkiSync.destination,
      description: pkiSync.description ?? "",
      connection: {
        id: pkiSync.connectionId,
        name: pkiSync.appConnectionName,
        app: pkiSync.connection.app
      },
      syncOptions: pkiSync.syncOptions,
      destinationConfig: { ...LDAP_TARGET_DEFAULTS, ...pkiSync.destinationConfig },
      isAutoSyncEnabled: pkiSync.isAutoSyncEnabled,
      filters: pkiSync.filters ?? null
    } as Partial<TUpdatePkiSyncForm>,
    reValidateMode: "onChange"
  });

  const selectedConnectionApp = (
    formMethods.watch("connection") as { app?: AppConnection } | undefined
  )?.app;
  const steps = getFormSteps(
    pkiSync.destination,
    Boolean(syncOption?.canRunHealthCheckCommand || syncOption?.canRunPostSyncCommand),
    selectedConnectionApp === AppConnection.LDAP
  );

  const {
    handleSubmit,
    control,
    setError,
    formState: { isSubmitting, isDirty }
  } = formMethods;
  const { data: paloAltoNetworksDevice, isLoading: isDetectingPaloAltoNetworksDevice } =
    usePaloAltoNetworksConnectionListTemplates(formMethods.watch("connection.id"), {
      enabled: isPaloAltoNetworksPkiSync(pkiSync.destination)
    });

  const previewFilters = usePreviewPkiSyncFilters();
  const [unlinkRemovalOptions, setUnlinkRemovalOptions] = useState<TPkiSyncRemovalOptions>({});
  const [pendingUnlink, setPendingUnlink] = useState<{
    preview: TPkiSyncFilterPreview;
    formData: TUpdatePkiSyncForm;
  } | null>(null);

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const applyUpdate = async (
    { connection, ...formData }: TUpdatePkiSyncForm,
    removalOptions?: TPkiSyncRemovalOptions
  ) => {
    const hasNewExportPassword = Boolean(
      (formData as { credentials?: { exportPassword?: string } }).credentials?.exportPassword
    );
    try {
      const updatedPkiSync = await updatePkiSync.mutateAsync({
        syncId: pkiSync.id,
        ...removeUnusedKeystoreOptions(formData),
        ...(hasNewExportPassword ? {} : { credentials: undefined }),
        connectionId: connection.id,
        projectId: pkiSync.projectId,
        destination: pkiSync.destination,
        ...(removalOptions ? { removalOptions } : {})
      });

      createNotification({
        text: `已成功更新 ${destinationName} 证书同步`,
        type: "success"
      });
      onComplete(updatedPkiSync);
    } catch {
      /* empty */
    }
  };

  const onSubmit = async (formData: TUpdatePkiSyncForm) => {
    if (
      isPaloAltoNetworksPkiSync(pkiSync.destination) &&
      isPaloAltoNetworksTemplateMissing(
        paloAltoNetworksDevice?.isPanorama,
        formData.destinationConfig
      )
    ) {
      setError("destinationConfig.template" as FieldPath<TUpdatePkiSyncForm>, {
        type: "manual",
        message: PALO_ALTO_NETWORKS_TEMPLATE_REQUIRED_MESSAGE
      });
      setSelectedStepIndex(steps.findIndex((step) => step.key === "destination"));
      return;
    }

    const haveFiltersChanged =
      JSON.stringify(formData.filters ?? null) !== JSON.stringify(pkiSync.filters ?? null);

    if (haveFiltersChanged) {
      try {
        const preview = await previewFilters.mutateAsync({
          pkiSyncId: pkiSync.id,
          filters: formData.filters
        });

        if (preview.toUnlink.length > 0) {
          setUnlinkRemovalOptions({});
          setPendingUnlink({ preview, formData });
          return;
        }
      } catch {
        return;
      }
    }

    await applyUpdate(formData);
  };

  const needsUnlinkRemovalOptions = Boolean(
    pendingUnlink &&
    hasPkiSyncRemovalOptions(pkiSync.destination) &&
    (pendingUnlink.formData.syncOptions as { canRemoveCertificates?: boolean } | undefined)
      ?.canRemoveCertificates &&
    pendingUnlink.preview.toUnlinkAtDestinationCount > 0
  );

  const areUnlinkRemovalOptionsComplete =
    !pendingUnlink ||
    !needsUnlinkRemovalOptions ||
    arePkiSyncRemovalOptionsComplete(
      pkiSync.destination,
      { remainingCertificateCount: pendingUnlink.preview.matchedCount },
      unlinkRemovalOptions
    );

  const currentStep = steps[selectedStepIndex];

  const renderStep = () => {
    switch (currentStep.key) {
      case "destination":
        return <PkiSyncDestinationFields isUpdate />;
      case "targetHost":
        return <PkiSyncTargetHostField applicationId={pkiSync.applicationId} />;
      case "options":
        return (
          <>
            <PkiSyncOptionsFields destination={pkiSync.destination} isUpdate />
            <Controller
              control={control}
              name="isAutoSyncEnabled"
              render={({ field: { value, onChange } }) => (
                <Field className="mt-2">
                  <Field orientation="horizontal">
                    <FieldContent>
                      <Label htmlFor="auto-sync-enabled">变更时自动同步</Label>
                      <FieldDescription>
                        当所选列表中的证书发生变更时自动同步。关闭则仅支持手动同步。
                      </FieldDescription>
                    </FieldContent>
                    <Toggle
                      id="auto-sync-enabled"
                      variant="project"
                      checked={value}
                      onCheckedChange={onChange}
                    />
                  </Field>
                </Field>
              )}
            />
          </>
        );
      case "iisBindings":
        return <PkiSyncIisBindingsFields />;
      case "mappings":
        return <PkiSyncFieldMappingsFields destination={pkiSync.destination} />;
      case "hostCommands":
        return (
          <div className="flex flex-col gap-8">
            <PkiSyncHealthCheckCommandFields
              destination={pkiSync.destination}
              applicationId={pkiSync.applicationId}
              syncId={pkiSync.id}
              canEditCommand={canSetHealthCheckCommand}
            />
            <PkiSyncPostSyncCommandFields
              destination={pkiSync.destination}
              canEditCommand={canSetPostSyncCommand}
            />
          </div>
        );
      case "certificates":
        return (
          <PkiSyncCertificatesFields
            applicationId={pkiSync.applicationId ?? undefined}
            pkiSyncId={pkiSync.id}
          />
        );
      case "details":
        return <PkiSyncDetailsFields />;
      default:
        return null;
    }
  };

  return (
    <FormProvider {...formMethods}>
      <form className="flex h-full min-h-0 flex-col" onSubmit={handleSubmit(onSubmit)}>
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <aside className="flex w-60 shrink-0 flex-col border-r border-border px-5 py-6">
            <p className="mb-5 text-[11px] font-medium tracking-wider text-muted uppercase">
              部分
            </p>
            <Stepper
              activeStep={selectedStepIndex}
              orientation="vertical"
              onStepChange={setSelectedStepIndex}
              nonLinear
            >
              <StepperList>
                {steps.map((step, i) => (
                  <StepperStep
                    key={step.key}
                    index={i}
                    title={<StepTitle name={step.name} isOptional={step.isOptional} />}
                    titleText={step.isOptional ? `${step.name}（可选）` : step.name}
                    description={step.description}
                  />
                ))}
              </StepperList>
            </Stepper>
          </aside>

          <div className="flex min-w-0 flex-1 flex-col gap-y-2 overflow-y-auto px-8 py-6">
            <div className="mb-6">
              <h2 className="text-lg font-normal text-foreground">
                <StepTitle name={currentStep.title} isOptional={currentStep.isOptional} />
              </h2>
              <p className="mt-1 text-sm text-muted">{currentStep.subtitle}</p>
            </div>
            {renderStep()}
          </div>

          <aside className="hidden w-80 shrink-0 flex-col gap-4 overflow-y-auto border-l border-border px-6 py-6 lg:flex">
            <div className="mb-auto">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-medium tracking-wider text-muted uppercase">
                  步骤 {selectedStepIndex + 1} · {currentStep.rightLabel}
                </p>
                <DocumentationLinkBadge
                  href={`https://infisical.com/docs/documentation/platform/pki/applications/certificate-syncs/${pkiSync.destination}`}
                />
              </div>
              <p className="mt-4 text-sm font-semibold text-foreground">此步骤的作用</p>
              {currentStep.rightDescription.split("\n\n").map((paragraph) => (
                <p key={paragraph} className="mt-2 text-sm leading-relaxed text-muted">
                  {paragraph}
                </p>
              ))}
            </div>
          </aside>
        </div>

        <SheetFooter className="shrink-0 items-center justify-between border-t">
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              type="button"
              onClick={onCancel ?? (() => onComplete(pkiSync))}
            >
              取消
            </Button>
            <span className="text-xs text-muted">{isDirty ? "未保存的更改" : ""}</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted">
              步骤 {selectedStepIndex + 1} 共 {steps.length}
            </span>
            <Button
              variant="outline"
              type="button"
              onClick={() => setSelectedStepIndex((i) => Math.max(0, i - 1))}
              isDisabled={selectedStepIndex === 0}
            >
              返回
            </Button>
            <Button
              variant="outline"
              type="button"
              onClick={() => setSelectedStepIndex((i) => Math.min(steps.length - 1, i + 1))}
              isDisabled={selectedStepIndex === steps.length - 1}
            >
              下一步
            </Button>
            <Button
              variant="project"
              type="submit"
              isPending={isSubmitting}
              isDisabled={!isDirty || isSubmitting || isDetectingPaloAltoNetworksDevice}
            >
              保存
            </Button>
          </div>
        </SheetFooter>
      </form>

      <AlertDialog
        open={Boolean(pendingUnlink)}
        onOpenChange={(open) => {
          if (!open && !isSubmitting) setPendingUnlink(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader className="sm:grid-rows-[auto]!">
            <AlertDialogMedia className="mb-0 sm:row-span-1!">
              <AlertTriangleIcon className="text-warning" />
            </AlertDialogMedia>
            <AlertDialogTitle>
              {pendingUnlink?.preview.toUnlink.length} 证书
              {pendingUnlink?.preview.toUnlink.length === 1 ? "" : "s"} 将不再同步
            </AlertDialogTitle>
            <AlertDialogDescription asChild className="sm:col-span-2">
              <div className="flex flex-col gap-2">
                <p>
                  这些证书不再符合筛选条件，因此此同步将停止持有它们：
                </p>
                <ul className="max-h-40 overflow-y-auto font-mono text-xs">
                  {pendingUnlink?.preview.toUnlink.map((certificate) => (
                    <li key={certificate.id}>
                      {getCertificateDisplayName(certificate).originalDisplayName}
                    </li>
                  ))}
                </ul>
                {pendingUnlink?.preview.willRemoveFromDestination && (
                  <p>
                    此同步已启用移除功能，因此它们也将从以下位置删除：{" "}
                    {destinationName}.
                  </p>
                )}
              </div>
            </AlertDialogDescription>
            {needsUnlinkRemovalOptions && (
              <div className="mt-2 w-full text-wrap sm:col-span-2">
                <PkiSyncRemovalOptionsFields
                  pkiSync={pkiSync}
                  value={unlinkRemovalOptions}
                  onChange={setUnlinkRemovalOptions}
                />
              </div>
            )}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel isDisabled={isSubmitting}>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              isPending={isSubmitting}
              isDisabled={!areUnlinkRemovalOptionsComplete}
              onClick={(event) => {
                event.preventDefault();
                const pending = pendingUnlink;
                setPendingUnlink(null);
                if (pending) {
                  applyUpdate(
                    pending.formData,
                    needsUnlinkRemovalOptions ? unlinkRemovalOptions : undefined
                  ).catch(() => {});
                }
              }}
            >
              保存更改
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </FormProvider>
  );
};
