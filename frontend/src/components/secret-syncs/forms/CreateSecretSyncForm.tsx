import { useEffect, useState } from "react";
import { Controller, FieldErrors, FieldPath, FormProvider, useForm } from "react-hook-form";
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
  DiscardChangesAlertDialog,
  DocumentationLinkBadge,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  Label,
  SheetFooter,
  Stepper,
  StepperList,
  StepperStep,
  Toggle
} from "@app/components/v3";
import { useOrganization, useProject, useProjectPermission } from "@app/context";
import { SECRET_SYNC_MAP } from "@app/helpers/secretSyncs";
import {
  AlertEventType,
  AlertResourceType,
  TChannelForm,
  toChannelInput,
  useCreateAlert
} from "@app/hooks/api/alerts";
import {
  SecretSync,
  SecretSyncInitialSyncBehavior,
  TSecretSync,
  useCreateSecretSync,
  useDuplicateDestinationCheck,
  useRecursiveConflictsCheck,
  useSecretSyncOption
} from "@app/hooks/api/secretSyncs";
import { useDiscardChangesGuard } from "@app/hooks/useDiscardChangesGuard";
import { DEFAULT_ALERT_NAMES } from "@app/views/Alerts";

import { getSecretSyncDestinationConfig, SecretSyncFormSchema, TSecretSyncForm } from "./schemas";
import {
  buildProjectAdminsChannel,
  canManageFailureAlert,
  SecretSyncAlertsFields
} from "./SecretSyncAlertsFields";
import { SecretSyncDestinationFields } from "./SecretSyncDestinationFields";
import { SecretSyncDetailsFields } from "./SecretSyncDetailsFields";
import {
  InitialSyncAlerts,
  SecretSyncInitialSyncBehaviorFields
} from "./SecretSyncInitialSyncBehaviorFields";
import { SecretSyncOptionsFields } from "./SecretSyncOptionsFields/SecretSyncOptionsFields";
import { SecretSyncReviewFields } from "./SecretSyncReviewFields";
import { SecretSyncSourceFields } from "./SecretSyncSourceFields";

type Props = {
  onComplete: (secretSync: TSecretSync) => void;
  destination: SecretSync;
  onCancel: () => void;
  onDirtyChange: (isDirty: boolean) => void;
  initialFormData?: Partial<TSecretSyncForm>;
  initialFormDataIsDirty?: boolean;
  startOnDestination?: boolean;
};

type FormTab = {
  name: string;
  key: string;
  shortDescription: string;
  title: string;
  subtitle: string;
  rightLabel: string;
  rightDescription: string;
  rightExtra?: {
    title: string;
    description: string;
  };
  fields: FieldPath<TSecretSyncForm>[];
};

const getFormTabs = (
  destination: SecretSync,
  destinationName: string,
  supportsFolderStructure: boolean
): FormTab[] => {
  const sourceFields: (keyof TSecretSyncForm)[] =
    destination === SecretSync.AzureEntraIdScim
      ? ["secretPath", "environment", "includeAllSubFolders", "syncOptions"]
      : ["secretPath", "environment", "includeAllSubFolders"];

  return [
    {
      name: "Source",
      key: "source",
      shortDescription: "Pick env and path",
      title: "源密钥",
      subtitle: "选择要同步的 Infisical 环境和路径。",
      rightLabel: "SOURCE",
      rightDescription:
        "Choose what gets synced. The environment + path together define the set of secrets this sync will push out.",
      fields: sourceFields,
      ...(supportsFolderStructure && {
        subtitle: "选择 Infisical 环境、路径以及此同步的覆盖深度。",
        rightDescription:
          "Choose what gets synced. The environment and path define the set of secrets this sync pushes out. Including nested folders sweeps every folder under the path into the same sync.",
        rightExtra: {
          title: "关于重复键",
          description:
            "同一个密钥名可以存在于多个文件夹中。重复项的处理方式由“目标”步骤中的文件夹映射决定：保留文件夹结构会将每个值保留在各自的路径中，而扁平化处理则要求每个名称唯一。"
        }
      })
    },
    {
      name: "Destination",
      key: "destination",
      shortDescription: "Connect provider",
      title: `连接到 ${destinationName}`,
      subtitle: "选择连接并配置目标位置。",
      rightLabel: "DESTINATION",
      rightDescription: `Tell Infisical where to write. Pick a ${destinationName} connection and the exact destination, like a workspace, project, namespace, or whatever this provider expects.`,
      fields: ["connection", "destinationConfig"],
      ...(supportsFolderStructure && {
        rightExtra: {
          title: "文件夹映射",
          description:
            destination === SecretSync.AWSParameterStore
              ? "保留文件夹结构会在基础路径下一对一地重建您的 Infisical 文件夹树。每个密钥都保留自身路径，因此重名密钥永不冲突。"
              : "保留文件夹结构会一对一地为每个密钥名称添加其文件夹前缀。每个密钥都保留自身名称，因此重名密钥永不冲突。"
        }
      })
    },
    {
      name: "Initial Sync",
      key: "initialSync",
      shortDescription: "How to resolve the first run",
      title: "初始同步行为",
      subtitle: `选择首次运行此同步时，Infisical 应如何协调 ${destinationName} 中的现有密钥。`,
      rightLabel: "INITIAL SYNC",
      rightDescription:
        "The first run is special. Infisical can either overwrite everything in the destination or import existing secrets back into Infisical. Subsequent runs follow your sync options.",
      // Only the field this step shows: a check on another step's sync option would otherwise block
      // the way forward to the step where it can be fixed.
      fields: ["syncOptions.initialSyncBehavior"]
    },
    {
      name: "Sync Options",
      key: "options",
      shortDescription: "Behavior + advanced",
      title: "同步选项",
      subtitle: "控制密钥的写入方式及是否自动同步。",
      rightLabel: "SYNC OPTIONS",
      rightDescription:
        "Decide how Infisical reconciles changes on every run, including auto-sync, key schema, and how conflicts are handled.",
      fields: ["syncOptions"]
    },
    {
      name: "Details",
      key: "details",
      shortDescription: "Name + description",
      title: "同步详情",
      subtitle: "为此同步指定名称和可选描述。",
      rightLabel: "DETAILS",
      rightDescription:
        "A clear name helps when you have multiple syncs. The description shows up in the sync list as a tooltip.",
      fields: ["name", "description"]
    },
    {
      name: "Alerts",
      key: "alerts",
      shortDescription: "Failure notifications",
      title: "设置失败告警",
      subtitle:
        "选择当此同步失败时，Infisical 发送通知的目标位置。您可以跳过此步骤。",
      rightLabel: "ALERTS",
      rightDescription:
        "Infisical sends a notice to every enabled channel when a sync, import or remove fails after all of its retries. You can change these channels later from the sync's edit form.",
      fields: ["isFailureAlertEnabled", "channels"]
    },
    {
      name: "Review",
      key: "review",
      shortDescription: "Confirm",
      title: "检查并创建",
      subtitle: "创建同步前请仔细核对所有配置。",
      rightLabel: "REVIEW",
      rightDescription:
        "Verify your configuration before creating the sync. You can edit these settings later if needed.",
      fields: []
    }
  ];
};

export const CreateSecretSyncForm = ({
  destination,
  onComplete,
  onCancel,
  onDirtyChange,
  initialFormData,
  initialFormDataIsDirty = Boolean(initialFormData),
  startOnDestination = Boolean(initialFormData)
}: Props) => {
  const createSecretSync = useCreateSecretSync();
  const createAlert = useCreateAlert();
  const { currentProject } = useProject();
  const { permission } = useProjectPermission();
  const { currentOrg } = useOrganization();
  const { name: destinationName } = SECRET_SYNC_MAP[destination];
  const { syncOption } = useSecretSyncOption(destination);
  const supportsFolderStructure = Boolean(syncOption?.supportsPreserveFolderStructure);

  const [showConfirmation, setShowConfirmation] = useState(false);

  const [selectedTabIndex, setSelectedTabIndex] = useState(startOnDestination ? 1 : 0);

  const formMethods = useForm<TSecretSyncForm>({
    resolver: zodResolver(SecretSyncFormSchema()),
    defaultValues: {
      destination,
      isAutoSyncEnabled: true,
      isFailureAlertEnabled: true,
      channels: [buildProjectAdminsChannel(currentProject.id)],
      syncOptions: {
        initialSyncBehavior: syncOption?.canImportSecrets
          ? SecretSyncInitialSyncBehavior.ImportPrioritizeSource
          : SecretSyncInitialSyncBehavior.OverwriteDestination,
        disableSecretDeletion: true
      },
      ...initialFormData
    } as Partial<TSecretSyncForm>,
    // Step validation uses trigger(), which does not put the form into its submitted state.
    // Validate changes from the start so a field's error clears as soon as it is corrected.
    mode: "onChange",
    reValidateMode: "onChange"
  });

  const { handleSubmit, trigger, control, watch, formState } = formMethods;
  const preservesFolderStructure = Boolean(watch("syncOptions.preserveFolderStructure"));
  const formTabs = getFormTabs(destination, destinationName, supportsFolderStructure);
  const hasUnsavedChanges = formState.isDirty || initialFormDataIsDirty;
  const {
    confirmDiscard,
    isDiscardDialogOpen,
    requestDiscard: requestCancel,
    setIsDiscardDialogOpen
  } = useDiscardChangesGuard({ isDirty: hasUnsavedChanges, onDiscard: onCancel });

  useEffect(() => {
    onDirtyChange(hasUnsavedChanges);
    return () => onDirtyChange(false);
  }, [hasUnsavedChanges, onDirtyChange]);

  const saveFailureAlert = async (
    secretSync: TSecretSync,
    isFailureAlertEnabled: boolean,
    channels: TChannelForm[],
    canManage: boolean
  ) => {
    if (!isFailureAlertEnabled || !canManage) return;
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
  };

  const onSubmit = async ({
    environment,
    connection,
    isFailureAlertEnabled,
    channels,
    ...formData
  }: TSecretSyncForm) => {
    try {
      const secretSync = await createSecretSync.mutateAsync({
        ...formData,
        connectionId: connection.id,
        environment: environment.slug,
        projectId: currentProject.id
      });

      try {
        await saveFailureAlert(
          secretSync,
          isFailureAlertEnabled,
          channels,
          canManageFailureAlert(permission, {
            environment: environment.slug,
            secretPath: formData.secretPath,
            connectionId: connection.id
          })
        );
      } catch {
        // MutationCache reports why the alert request failed. The sync itself is created either way.
      }

      createNotification({
        text: `已成功添加 ${destinationName} 同步`,
        type: "success"
      });
      onComplete(secretSync);
    } catch {
      setShowConfirmation(false);
    }
  };

  const handlePrev = () => {
    if (selectedTabIndex === 0) {
      requestCancel();
      return;
    }

    setSelectedTabIndex((prev) => prev - 1);
  };

  const { hasDuplicate } = useDuplicateDestinationCheck({
    destination,
    projectId: currentProject?.id || "",
    connectionId: watch("connection")?.id,
    enabled: true,
    destinationConfig: getSecretSyncDestinationConfig(destination, watch("destinationConfig"))
  });

  const disableSecretDeletion = watch("syncOptions.disableSecretDeletion");
  const keySchema = watch("syncOptions.keySchema");
  const initialSyncBehavior = watch("syncOptions.initialSyncBehavior");
  const willDeleteUnmatchedSecrets =
    initialSyncBehavior === SecretSyncInitialSyncBehavior.OverwriteDestination &&
    !disableSecretDeletion &&
    !keySchema;
  const importsFromDestination =
    initialSyncBehavior === SecretSyncInitialSyncBehavior.ImportPrioritizeSource ||
    initialSyncBehavior === SecretSyncInitialSyncBehavior.ImportPrioritizeDestination;

  const { conflicts: recursiveConflicts } = useRecursiveConflictsCheck({
    destination,
    projectId: currentProject?.id || "",
    environment: watch("environment")?.slug,
    secretPath: watch("secretPath"),
    keySchema,
    includeAllSubFolders: Boolean(watch("includeAllSubFolders")) && !importsFromDestination
  });

  const isStepValid = async (index: number) => trigger(formTabs[index].fields);

  // Duplicate names block a flattened sync. Where the destination can keep folders instead, that
  // choice is made in the Destination step, so the block moves there and lifts once folders are kept.
  const isSourceBlocked = !supportsFolderStructure && recursiveConflicts.length > 0;
  const isDestinationBlocked =
    supportsFolderStructure && !preservesFolderStructure && recursiveConflicts.length > 0;

  const goToFirstErrorStep = (errors: FieldErrors<TSecretSyncForm>) => {
    setShowConfirmation(false);
    const erroredFields = Object.keys(errors);
    const errorStepIndex = formTabs.findIndex((tab) =>
      tab.fields.some((field) => erroredFields.includes(field))
    );
    if (errorStepIndex >= 0) setSelectedTabIndex(errorStepIndex);
  };

  const isFinalStep = selectedTabIndex === formTabs.length - 1;
  const isSourceStep = selectedTabIndex === 0;
  const isDestinationStep = selectedTabIndex === 1;
  const isNextButtonDisabled =
    (isFinalStep && hasDuplicate && currentOrg?.blockDuplicateSecretSyncDestinations) ||
    (isSourceStep && isSourceBlocked) ||
    (isDestinationStep && isDestinationBlocked);

  const handleNext = async () => {
    if (isFinalStep) {
      setShowConfirmation(true);
      return;
    }

    if ((isSourceStep && isSourceBlocked) || (isDestinationStep && isDestinationBlocked)) return;

    const isValid = await isStepValid(selectedTabIndex);

    if (!isValid) return;

    setSelectedTabIndex((prev) => prev + 1);
  };

  const handleStepperChange = async (stepperIndex: number) => {
    // Provider step (index 0) jumps directly back to the provider selection screen,
    // regardless of which form tab the user is currently on.
    if (stepperIndex === 0) {
      requestCancel();
      return;
    }

    const targetTab = stepperIndex - 1;
    if (targetTab === selectedTabIndex) return;

    // Allow jumping backwards freely; for forward jumps, validate every step in between
    if (targetTab < selectedTabIndex) {
      setSelectedTabIndex(targetTab);
      return;
    }

    // The Source step (index 0) is always behind a forward jump, since targetTab > selectedTabIndex
    // here, so a conflict there must block the jump the same way it blocks handleNext. The same goes
    // for the Destination step (index 1) when the jump passes it.
    if (isSourceBlocked) return;
    if (isDestinationBlocked && selectedTabIndex <= 1 && targetTab > 1) return;

    let canJump = true;
    for (let i = selectedTabIndex; i < targetTab; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      canJump = canJump && (await isStepValid(i));
    }
    if (canJump) setSelectedTabIndex(targetTab);
  };

  const currentTab = formTabs[selectedTabIndex];
  // Stepper has Provider at index 0; form tabs start at stepper index 1.
  const stepperActiveStep = selectedTabIndex + 1;
  const totalSteps = formTabs.length + 1;
  const displayedStepNumber = stepperActiveStep + 1;

  return (
    <FormProvider {...formMethods}>
      <form className="flex h-full min-h-0 flex-col" onSubmit={(e) => e.preventDefault()}>
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <aside className="flex w-60 shrink-0 flex-col border-r border-border px-5 py-6">
            <p className="mb-5 text-[11px] font-medium tracking-wider text-muted uppercase">
              设置步骤
            </p>
            <Stepper
              activeStep={stepperActiveStep}
              orientation="vertical"
              onStepChange={handleStepperChange}
            >
              <StepperList>
                <StepperStep
                  index={0}
                  title="提供商"
                  description={SECRET_SYNC_MAP[destination].name}
                />
                {formTabs.map((tab, i) => (
                  <StepperStep
                    key={tab.key}
                    index={i + 1}
                    title={tab.name}
                    description={tab.shortDescription}
                  />
                ))}
              </StepperList>
            </Stepper>
          </aside>

          <div className="flex min-w-0 flex-1 flex-col gap-y-2 overflow-y-auto px-8 py-6">
            <div className="mb-6">
              <h2 className="text-lg font-normal text-foreground">{currentTab.title}</h2>
              <p className="mt-1 text-sm text-muted">{currentTab.subtitle}</p>
            </div>

            {selectedTabIndex === 0 && <SecretSyncSourceFields />}
            {selectedTabIndex === 1 && <SecretSyncDestinationFields />}
            {selectedTabIndex === 2 && <SecretSyncInitialSyncBehaviorFields />}
            {selectedTabIndex === 3 && (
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
                            当源中的密钥发生变更时，同步至 {destinationName}{" "}
                            自动同步。关闭后将仅支持手动同步。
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
            )}
            {selectedTabIndex === 4 && <SecretSyncDetailsFields />}
            {selectedTabIndex === 5 && (
              <SecretSyncAlertsFields projectId={currentProject.id} isAlertUnavailable={false} />
            )}
            {selectedTabIndex === 6 && <SecretSyncReviewFields />}
          </div>

          <aside className="hidden w-80 shrink-0 flex-col gap-4 overflow-y-auto border-l border-border px-6 py-6 lg:flex">
            <div className="mb-auto">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-medium tracking-wider text-muted uppercase">
                  步骤 {displayedStepNumber} · {currentTab.rightLabel}
                </p>
                <DocumentationLinkBadge
                  href={`https://infisical.com/docs/integrations/secret-syncs/${destination}`}
                />
              </div>
              <p className="mt-4 text-sm font-semibold text-foreground">此步骤的作用</p>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {currentTab.rightDescription}
              </p>
              {currentTab.rightExtra && (
                <>
                  <p className="mt-6 text-sm font-semibold text-foreground">
                    {currentTab.rightExtra.title}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-muted">
                    {currentTab.rightExtra.description}
                  </p>
                </>
              )}
            </div>
            {selectedTabIndex >= 2 && (
              <InitialSyncAlerts
                onGoToInitialSync={() =>
                  setSelectedTabIndex(formTabs.findIndex((t) => t.key === "initialSync"))
                }
                onGoToOptions={() =>
                  setSelectedTabIndex(formTabs.findIndex((t) => t.key === "options"))
                }
              />
            )}
          </aside>
        </div>

        <SheetFooter className="shrink-0 items-center justify-between border-t">
          <span className="text-xs text-muted">{hasUnsavedChanges ? "未保存的更改" : ""}</span>
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted">
              步骤 {displayedStepNumber} 共 {totalSteps}
            </span>
            <Button variant="outline" onClick={handlePrev}>
              返回
            </Button>
            <Button variant="project" onClick={handleNext} isDisabled={isNextButtonDisabled}>
              {isFinalStep ? "创建同步" : "继续"}
            </Button>
          </div>
        </SheetFooter>
      </form>
      <AlertDialog
        open={showConfirmation}
        onOpenChange={(open) => {
          if (!createSecretSync.isPending) setShowConfirmation(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia>
              <AlertTriangleIcon className="text-warning" />
            </AlertDialogMedia>
            <AlertDialogTitle>密钥同步行为</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="flex flex-col gap-2">
                <p>Infisical 是同步目标的唯一可信来源。</p>
                <p>
                  目标位置中的密钥将被覆盖，且在该处进行的任何直接编辑都可能在后续同步中被覆盖。
                </p>
                {willDeleteUnmatchedSecrets && (
                  <p>
                    密钥位于 {destinationName} 在 Infisical 中不存在的将被删除。
                  </p>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel isDisabled={createSecretSync.isPending}>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="project"
              isDisabled={createSecretSync.isPending}
              onClick={handleSubmit(onSubmit, goToFirstErrorStep)}
            >
              我已了解
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <DiscardChangesAlertDialog
        open={isDiscardDialogOpen}
        onOpenChange={setIsDiscardDialogOpen}
        onDiscard={confirmDiscard}
        title="放弃同步设置？"
        description="配置此同步的进度将会丢失。"
      />
    </FormProvider>
  );
};
