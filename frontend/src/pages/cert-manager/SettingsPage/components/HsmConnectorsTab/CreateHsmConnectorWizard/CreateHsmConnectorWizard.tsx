import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { createNotification } from "@app/components/notifications";
import {
  Button,
  DiscardChangesAlertDialog,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Stepper,
  StepperList,
  StepperStep
} from "@app/components/v3";
import { THsmConnector, useCreateHsmConnector } from "@app/hooks/api/hsmConnectors";
import { useDiscardChangesGuard } from "@app/hooks/useDiscardChangesGuard";

import { AccessStep } from "./AccessStep";
import { BasicsStep } from "./BasicsStep";
import { HostStep } from "./HostStep";
import {
  AccessForm,
  accessSchema,
  BasicsForm,
  basicsSchema,
  HostForm,
  hostSchema
} from "./schemas";
import { INITIAL_WIZARD_STATE, STEPS, WizardState } from "./types";

type Props = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (connector: THsmConnector) => void;
};

export const CreateHsmConnectorWizard = ({ isOpen, onOpenChange, onCreated }: Props) => {
  const [step, setStep] = useState(0);
  const [state, setState] = useState<WizardState>(INITIAL_WIZARD_STATE);
  const [submitting, setSubmitting] = useState(false);

  const createMutation = useCreateHsmConnector();

  const basicsForm = useForm<BasicsForm>({
    resolver: zodResolver(basicsSchema),
    values: { name: state.name, description: state.description.trim() || undefined }
  });
  const hostForm = useForm<HostForm>({
    resolver: zodResolver(hostSchema),
    values: { reachedFrom: state.reachedFrom }
  });
  const accessForm = useForm<AccessForm>({
    resolver: zodResolver(accessSchema),
    values: {
      slotLabel: state.slotLabel,
      pin: state.pin,
      keyNamePrefix: state.keyNamePrefix || undefined
    }
  });

  const reset = () => {
    setStep(0);
    setState(INITIAL_WIZARD_STATE);
    basicsForm.reset({ name: "", description: undefined });
    hostForm.reset({ reachedFrom: "" });
    accessForm.reset({ slotLabel: "", pin: "", keyNamePrefix: "infisical-" });
  };

  const dirty =
    step > 0 ||
    basicsForm.formState.isDirty ||
    hostForm.formState.isDirty ||
    accessForm.formState.isDirty ||
    JSON.stringify(state) !== JSON.stringify(INITIAL_WIZARD_STATE);
  const { isDiscardDialogOpen, setIsDiscardDialogOpen, requestDiscard, confirmDiscard } =
    useDiscardChangesGuard({
      isDirty: dirty,
      onDiscard: () => {
        reset();
        onOpenChange(false);
      }
    });
  const handleClose = (open: boolean) => {
    if (submitting) return;
    if (open) onOpenChange(true);
    else requestDiscard();
  };

  const onCreate = async (finalState: WizardState) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const [kind, id] = finalState.reachedFrom.split(":");
      const connector = await createMutation.mutateAsync({
        name: finalState.name,
        description: finalState.description.trim() || undefined,
        gatewayId: kind === "gateway" ? id : undefined,
        gatewayPoolId: kind === "pool" ? id : undefined,
        credentials: {
          slotLabel: finalState.slotLabel,
          pin: finalState.pin,
          keyNamePrefix: finalState.keyNamePrefix?.trim() || undefined
        }
      });
      createNotification({
        type: "success",
        text: `HSM 连接器“${finalState.name}”已创建并验证。`
      });
      reset();
      onOpenChange(false);
      onCreated?.(connector);
      // eslint-disable-next-line no-empty
    } catch {
    } finally {
      setSubmitting(false);
    }
  };

  const goNext = async () => {
    if (submitting) return;
    if (step === 0) {
      const ok = await basicsForm.trigger();
      if (!ok) return;
      const values = basicsForm.getValues();
      setState((prev) => ({
        ...prev,
        name: values.name,
        description: values.description ?? ""
      }));
      setStep(1);
      return;
    }
    if (step === 1) {
      const ok = await hostForm.trigger();
      if (!ok) return;
      const values = hostForm.getValues();
      setState((prev) => ({ ...prev, reachedFrom: values.reachedFrom }));
      setStep(2);
      return;
    }
    if (step === 2) {
      const ok = await accessForm.trigger();
      if (!ok) return;
      const values = accessForm.getValues();
      const finalState: WizardState = {
        ...state,
        slotLabel: values.slotLabel,
        pin: values.pin,
        keyNamePrefix: values.keyNamePrefix ?? ""
      };
      setState(finalState);
      await onCreate(finalState);
    }
  };

  const goBack = () => {
    if (step > 0 && !submitting) setStep((s) => s - 1);
  };

  const currentStep = STEPS[step];
  const isLast = step === STEPS.length - 1;
  const ctaLabel = isLast ? "Add HSM Connector" : "Continue";

  return (
    <>
      <Sheet open={isOpen} onOpenChange={handleClose}>
        <SheetContent size="workspace" isPending={submitting}>
          <SheetHeader>
            <SheetTitle>添加 HSM 连接器</SheetTitle>
            <SheetDescription>
              注册硬件安全模块，以便 Infisical 通过其路由密钥操作。
            </SheetDescription>
          </SheetHeader>

          <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex min-h-0 flex-1 overflow-hidden">
              <aside className="flex w-60 shrink-0 flex-col border-r border-border px-5 py-6">
                <p className="mb-5 text-[11px] font-medium tracking-wider text-muted uppercase">
                  设置步骤
                </p>
                <Stepper
                  activeStep={step}
                  orientation="vertical"
                  onStepChange={(i) => {
                    if (i < step && !submitting) setStep(i);
                  }}
                >
                  <StepperList>
                    {STEPS.map((s, i) => (
                      <StepperStep
                        key={s.name}
                        index={i}
                        title={s.name}
                        description={s.shortDescription}
                      />
                    ))}
                  </StepperList>
                </Stepper>
              </aside>

              <fieldset
                disabled={submitting}
                className="flex min-w-0 flex-1 flex-col gap-y-2 overflow-y-auto px-8 py-6"
              >
                <div className="mb-6">
                  <h2 className="text-lg font-normal text-foreground">{currentStep.title}</h2>
                  <p className="mt-1 text-sm text-muted">{currentStep.subtitle}</p>
                </div>

                {step === 0 && <BasicsStep form={basicsForm} />}
                {step === 1 && <HostStep form={hostForm} />}
                {step === 2 && <AccessStep form={accessForm} />}
              </fieldset>

              <aside className="hidden w-80 shrink-0 flex-col gap-4 overflow-y-auto border-l border-border px-6 py-6 lg:flex">
                <div>
                  <p className="text-[11px] font-medium tracking-wider text-muted uppercase">
                    步骤 {step + 1} · {currentStep.rightLabel}
                  </p>
                  <p className="mt-4 text-sm font-semibold text-foreground">此步骤的作用</p>
                  <p className="mt-2 text-sm leading-relaxed text-muted">
                    {currentStep.rightDescription}
                  </p>
                </div>

                <div className="mt-auto space-y-3">
                  {isLast && (
                    <p className="text-xs leading-relaxed text-muted">
                      Infisical 会在保存前对您的 HSM 运行验证。错误的 PIN、插槽或无法访问的网关都会在此处显示。
                    </p>
                  )}
                </div>
              </aside>
            </div>

            <SheetFooter className="items-center justify-end border-t">
              {step > 0 && (
                <Button
                  variant="outline"
                  className="mr-auto"
                  onClick={goBack}
                  isDisabled={submitting}
                >
                  返回
                </Button>
              )}
              <span className="text-xs text-muted">
                步骤 {step + 1} 共 {STEPS.length}
              </span>
              <Button variant="ghost" onClick={() => handleClose(false)} isDisabled={submitting}>
                取消
              </Button>
              <Button variant="project" onClick={goNext} isPending={submitting}>
                {ctaLabel}
              </Button>
            </SheetFooter>
          </div>
        </SheetContent>
      </Sheet>
      <DiscardChangesAlertDialog
        open={isDiscardDialogOpen}
        onOpenChange={setIsDiscardDialogOpen}
        onDiscard={confirmDiscard}
        title="放弃更改？"
        description="您对 HSM 连接器设置的更改将会丢失。"
      />
    </>
  );
};
