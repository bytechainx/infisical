import { useCallback, useEffect, useState } from "react";
import { Controller, FieldErrors, FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { createNotification } from "@app/components/notifications";
import {
  Button,
  DocumentationLinkBadge,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  Label,
  SheetFooter,
  Spinner,
  Stepper,
  StepperList,
  StepperStep,
  Toggle
} from "@app/components/v3";
import { useOrganization, useProjectPermission } from "@app/context";
import { SECRET_SYNC_MAP } from "@app/helpers/secretSyncs";
import {
  AlertEventType,
  AlertResourceType,
  TAlert,
  TChannelForm,
  toChannelForm,
  toChannelInput,
  useCreateAlert,
  useListAlerts,
  useUpdateAlert
} from "@app/hooks/api/alerts";
import {
  TSecretSync,
  useCheckDuplicateDestination,
  useUpdateSecretSync
} from "@app/hooks/api/secretSyncs";
import { DEFAULT_ALERT_NAMES } from "@app/views/Alerts";

import { DuplicateDestinationConfirmationModal } from "./DuplicateDestinationConfirmationModal";
import {
  serializeFailureAlertChannels,
  TSecretSyncForm,
  UpdateSecretSyncFormSchema
} from "./schemas";
import {
  buildProjectAdminsChannel,
  canManageFailureAlert,
  SecretSyncAlertsFields
} from "./SecretSyncAlertsFields";
import { SecretSyncDestinationFields } from "./SecretSyncDestinationFields";
import { SecretSyncDetailsFields } from "./SecretSyncDetailsFields";
import { SecretSyncInitialSyncBehaviorFields } from "./SecretSyncInitialSyncBehaviorFields";
import { SecretSyncOptionsFields } from "./SecretSyncOptionsFields/SecretSyncOptionsFields";
import { SecretSyncSourceFields } from "./SecretSyncSourceFields";

type Props = {
  onComplete: (secretSync: TSecretSync) => void;
  secretSync: TSecretSync;
  onDirtyChange?: (isDirty: boolean) => void;
  onCancel?: () => void;
};

type ContentProps = Props & {
  failureAlert?: TAlert;
  isFailureAlertUnavailable: boolean;
};

type FormStep = {
  key: string;
  name: string;
  description: string;
  title: string;
  subtitle: string;
  rightLabel: string;
  rightDescription: string;
};

const getFormSteps = (secretSync: TSecretSync, destinationName: string): FormStep[] => {
  const steps: FormStep[] = [
    {
      key: "source",
      name: "Source",
      description: "选择环境和路径",
      title: "源密钥",
      subtitle: "选择要同步的 Infisical 环境和路径。",
      rightLabel: "SOURCE",
      rightDescription:
        "Choose what gets synced. The environment + path together define the set of secrets this sync will push out."
    },
    {
      key: "destination",
      name: "Destination",
      description: "连接提供商",
      title: `连接到 ${destinationName}`,
      subtitle: "选择连接并配置目标位置。",
      rightLabel: "DESTINATION",
      rightDescription: `Tell Infisical where to write. Pick a ${destinationName} connection and the exact destination, like a workspace, project, namespace, or whatever this provider expects.`
    }
  ];

  if (!secretSync.lastSyncedAt) {
    steps.push({
      key: "initialSync",
      name: "Initial Sync",
      description: "首次运行行为",
      title: "初始同步行为",
      subtitle: `选择首次运行此同步时，Infisical 应如何协调 ${destinationName} 中的现有密钥。`,
      rightLabel: "INITIAL SYNC",
      rightDescription:
        "The first run is special. Infisical can either overwrite everything in the destination or import existing secrets back into Infisical. Subsequent runs follow your sync options."
    });
  }

  steps.push({
    key: "options",
    name: "Sync Options",
    description: "行为与高级设置",
    title: "同步选项",
    subtitle: "控制密钥的写入方式及是否自动同步。",
    rightLabel: "SYNC OPTIONS",
    rightDescription:
      "Decide how Infisical reconciles changes on every run, including auto-sync, key schema, and how conflicts are handled."
  });

  steps.push({
    key: "details",
    name: "Details",
    description: "名称 + 描述",
    title: "同步详情",
    subtitle: "为此同步指定名称和可选描述。",
    rightLabel: "DETAILS",
    rightDescription:
      "A clear name helps when you have multiple syncs. The description shows up in the sync list as a tooltip."
  });

  steps.push({
    key: "alerts",
    name: "Alerts",
    description: "失败通知",
    title: "设置失败告警",
    subtitle: "选择当此同步失败时，Infisical 发送通知的目标位置。",
    rightLabel: "ALERTS",
    rightDescription:
      "Infisical sends a notice to every enabled channel when a sync, import or remove fails after all of its retries."
  });

  return steps;
};

const normalizeConfig = (config: unknown): unknown => {
  if (config === null || config === undefined || typeof config !== "object") {
    return config;
  }
  if (Array.isArray(config)) {
    return config.map(normalizeConfig);
  }
  const normalized: Record<string, unknown> = {};
  Object.keys(config as Record<string, unknown>)
    .sort()
    .forEach((key) => {
      normalized[key] = normalizeConfig((config as Record<string, unknown>)[key]);
    });
  return normalized;
};

const EditSecretSyncFormContent = ({
  secretSync,
  onComplete,
  onDirtyChange,
  onCancel,
  failureAlert,
  isFailureAlertUnavailable
}: ContentProps) => {
  const updateSecretSync = useUpdateSecretSync();
  const createAlert = useCreateAlert();
  const updateAlert = useUpdateAlert();
  const { permission } = useProjectPermission();
  const { name: destinationName } = SECRET_SYNC_MAP[secretSync.destination];
  const { currentOrg } = useOrganization();
  const steps = getFormSteps(secretSync, destinationName);

  const [selectedStepIndex, setSelectedStepIndex] = useState(0);
  const [showDuplicateConfirmation, setShowDuplicateConfirmation] = useState(false);
  const [pendingFormData, setPendingFormData] = useState<TSecretSyncForm | null>(null);
  const [destinationConfigToCheck, setDestinationConfigToCheck] = useState<unknown>(null);
  const [checkDuplicateEnabled, setCheckDuplicateEnabled] = useState(false);
  const [storedDuplicateProjectId, setStoredDuplicateProjectId] = useState<string | undefined>();
  // Fixed at open: a later refetch must not change what a save compares against, or saving an unrelated
  // sync change could write over alert changes made elsewhere.
  const [savedFailureAlert] = useState(
    () =>
      failureAlert && {
        id: failureAlert.id,
        enabled: failureAlert.enabled,
        channels: failureAlert.channels.map(toChannelForm)
      }
  );

  const formMethods = useForm<TSecretSyncForm>({
    resolver: zodResolver(UpdateSecretSyncFormSchema(savedFailureAlert)),
    defaultValues: {
      ...secretSync,
      environment: secretSync.environment ?? undefined,
      secretPath: secretSync.folder?.path,
      description: secretSync.description ?? "",
      isFailureAlertEnabled: savedFailureAlert?.enabled ?? false,
      channels: savedFailureAlert?.channels ?? [buildProjectAdminsChannel(secretSync.projectId)]
    } as Partial<TSecretSyncForm>,
    reValidateMode: "onChange"
  });

  const { data: duplicateData, isLoading: isCheckingDuplicate } = useCheckDuplicateDestination(
    secretSync.destination,
    destinationConfigToCheck,
    secretSync.projectId,
    secretSync.id,
    formMethods.watch("connection")?.id,
    { enabled: checkDuplicateEnabled && Boolean(destinationConfigToCheck) }
  );

  const saveFailureAlert = useCallback(
    async (isFailureAlertEnabled: boolean, channels: TChannelForm[], canManage: boolean) => {
      if (isFailureAlertUnavailable || !canManage) return;

      if (savedFailureAlert) {
        if (isFailureAlertEnabled) {
          const hasChannelChanges =
            serializeFailureAlertChannels(channels) !==
            serializeFailureAlertChannels(savedFailureAlert.channels);
          if (savedFailureAlert.enabled && !hasChannelChanges) return;
          await updateAlert.mutateAsync({
            alertId: savedFailureAlert.id,
            enabled: true,
            channels: channels.map(toChannelInput)
          });
        } else if (savedFailureAlert.enabled) {
          await updateAlert.mutateAsync({ alertId: savedFailureAlert.id, enabled: false });
        }
        return;
      }

      if (!isFailureAlertEnabled) return;
      await createAlert.mutateAsync({
        name: DEFAULT_ALERT_NAMES[AlertEventType.SecretSyncFailed],
        resourceType: AlertResourceType.SecretSync,
        resourceId: secretSync.id,
        eventType: AlertEventType.SecretSyncFailed,
        projectId: secretSync.projectId,
        enabled: true,
        condition: null,
        channels: channels.map(toChannelInput)
      });
    },
    [
      isFailureAlertUnavailable,
      savedFailureAlert,
      updateAlert,
      createAlert,
      secretSync.id,
      secretSync.projectId
    ]
  );

  const performUpdate = useCallback(
    async (formData: TSecretSyncForm) => {
      const { environment, connection, isFailureAlertEnabled, channels, ...updateData } = formData;
      const updatedSecretSync = await updateSecretSync.mutateAsync({
        syncId: secretSync.id,
        ...updateData,
        environment: environment?.slug,
        connectionId: connection.id,
        projectId: secretSync.projectId
      });

      try {
        await saveFailureAlert(
          isFailureAlertEnabled,
          channels,
          canManageFailureAlert(permission, {
            environment: environment?.slug,
            secretPath: updateData.secretPath,
            connectionId: connection.id
          })
        );
      } catch {
        // MutationCache reports why the alert request failed. The sync itself is saved either way.
      }

      createNotification({
        text: `已成功更新 ${destinationName} 同步`,
        type: "success"
      });
      onComplete(updatedSecretSync);
    },
    [
      updateSecretSync,
      saveFailureAlert,
      permission,
      secretSync.id,
      secretSync.projectId,
      destinationName,
      onComplete
    ]
  );

  useEffect(() => {
    if (checkDuplicateEnabled && !isCheckingDuplicate && destinationConfigToCheck) {
      if (duplicateData?.hasDuplicate) {
        setStoredDuplicateProjectId(duplicateData.duplicateProjectId);
        setShowDuplicateConfirmation(true);
      } else if (pendingFormData) {
        performUpdate(pendingFormData);
        setPendingFormData(null);
      }
      setCheckDuplicateEnabled(false);
      setDestinationConfigToCheck(null);
    }
  }, [
    checkDuplicateEnabled,
    isCheckingDuplicate,
    duplicateData?.hasDuplicate,
    duplicateData?.duplicateProjectId,
    destinationConfigToCheck,
    pendingFormData,
    performUpdate
  ]);

  const hasDestinationConfigChanged = (formData: TSecretSyncForm) => {
    const originalConfig = normalizeConfig(secretSync.destinationConfig);
    const currentConfig = normalizeConfig(formData.destinationConfig);
    return JSON.stringify(originalConfig) !== JSON.stringify(currentConfig);
  };

  const onSubmit = async (formData: TSecretSyncForm) => {
    if (hasDestinationConfigChanged(formData)) {
      setDestinationConfigToCheck(formData.destinationConfig);
      setPendingFormData(formData);
      setCheckDuplicateEnabled(true);
      return;
    }
    await performUpdate(formData);
  };

  const handleConfirmDuplicate = async () => {
    if (pendingFormData) {
      await performUpdate(pendingFormData);
      setPendingFormData(null);
    }
    setShowDuplicateConfirmation(false);
    setCheckDuplicateEnabled(false);
    setDestinationConfigToCheck(null);
  };

  const {
    handleSubmit,
    control,
    formState: { isSubmitting, isDirty }
  } = formMethods;

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const isLoading = isSubmitting || isCheckingDuplicate;
  const currentStep = steps[selectedStepIndex];

  const goToFirstErrorStep = (errors: FieldErrors<TSecretSyncForm>) => {
    if (errors.channels || errors.isFailureAlertEnabled) {
      setSelectedStepIndex(steps.findIndex((step) => step.key === "alerts"));
    }
  };

  const renderStep = () => {
    switch (currentStep.key) {
      case "details":
        return <SecretSyncDetailsFields />;
      case "source":
        return <SecretSyncSourceFields />;
      case "destination":
        return <SecretSyncDestinationFields />;
      case "initialSync":
        return <SecretSyncInitialSyncBehaviorFields />;
      case "alerts":
        return (
          <SecretSyncAlertsFields
            projectId={secretSync.projectId}
            syncId={secretSync.id}
            isAlertUnavailable={isFailureAlertUnavailable}
          />
        );
      case "options":
        return (
          <SecretSyncOptionsFields hideInitialSync>
            <Controller
              control={control}
              name="isAutoSyncEnabled"
              render={({ field: { value, onChange }, fieldState: { error } }) => (
                <Field className="mb-4">
                  <Field orientation="horizontal">
                    <FieldContent>
                      <Label htmlFor="auto-sync-enabled">变更时自动同步</Label>
                      <FieldDescription>
                        当源中的密钥发生变更时，同步至 {destinationName} 自动同步。关闭后将仅支持手动同步。
                      </FieldDescription>
                    </FieldContent>
                    <Toggle
                      id="auto-sync-enabled"
                      variant="project"
                      checked={value}
                      onCheckedChange={onChange}
                    />
                  </Field>
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
          </SecretSyncOptionsFields>
        );
      default:
        return null;
    }
  };

  return (
    <FormProvider {...formMethods}>
      <form
        className="flex h-full min-h-0 flex-col"
        onSubmit={handleSubmit(onSubmit, goToFirstErrorStep)}
      >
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
                    title={step.name}
                    description={step.description}
                  />
                ))}
              </StepperList>
            </Stepper>
          </aside>

          <div className="flex min-w-0 flex-1 flex-col gap-y-2 overflow-y-auto px-8 py-6">
            <div className="mb-6">
              <h2 className="text-lg font-normal text-foreground">{currentStep.title}</h2>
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
                  href={`https://infisical.com/docs/integrations/secret-syncs/${secretSync.destination}`}
                />
              </div>
              <p className="mt-4 text-sm font-semibold text-foreground">此步骤的作用</p>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {currentStep.rightDescription}
              </p>
            </div>
          </aside>
        </div>

        <SheetFooter className="shrink-0 items-center justify-between border-t">
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              type="button"
              onClick={onCancel ?? (() => onComplete(secretSync))}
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
              isPending={isLoading}
              isDisabled={!isDirty || isLoading}
            >
              {isCheckingDuplicate ? "Checking..." : "保存"}
            </Button>
          </div>
        </SheetFooter>
      </form>

      <DuplicateDestinationConfirmationModal
        isOpen={showDuplicateConfirmation}
        onOpenChange={(open) => {
          setShowDuplicateConfirmation(open);
          if (!open) {
            setStoredDuplicateProjectId(undefined);
          }
        }}
        onConfirm={handleConfirmDuplicate}
        isLoading={updateSecretSync.isPending}
        duplicateProjectId={storedDuplicateProjectId}
        isDisabled={currentOrg?.blockDuplicateSecretSyncDestinations}
      />
    </FormProvider>
  );
};

export const EditSecretSyncForm = (props: Props) => {
  const { secretSync } = props;

  const {
    data: alerts,
    isFetchedAfterMount,
    isError
  } = useListAlerts(
    {
      resourceType: AlertResourceType.SecretSync,
      resourceId: secretSync.id,
      projectId: secretSync.projectId
    },
    // A cached list can predate a change made elsewhere, and the form starts from this read.
    { refetchOnMount: "always" }
  );

  // The alert goes into the default values rather than a later resetField, which ignores fields
  // that aren't registered yet, and the Alerts step mounts last.
  if (!isFetchedAfterMount) {
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner size="lg" label="正在加载密钥同步" />
      </div>
    );
  }

  return (
    <EditSecretSyncFormContent
      {...props}
      failureAlert={alerts?.find((alert) => alert.eventType === AlertEventType.SecretSyncFailed)}
      isFailureAlertUnavailable={isError}
    />
  );
};
