import { useId, useState } from "react";
import { useDiscardChangesGuard } from "@infisical/cipher/hooks/use-discard-changes-guard";
import { DiscardChangesAlertDialog } from "@infisical/cipher/ui/alert-dialog";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Icon } from "@infisical/cipher/ui/icon";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { RadioGroup, RadioGroupCard } from "@infisical/cipher/ui/radio-group";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import { Heading } from "@infisical/cipher/ui/text";

import { ExternalCertificateAuthoritiesUpgradeIntent } from "@app/components/license/UpgradeGate/upgrade-intents";
import { CaType } from "@app/hooks/api/ca/enums";
import { isCompositeAlgorithm } from "@app/hooks/api/certificates/constants";

import { ProviderIcon } from "../../../components/provider-icon";
import { useV4Adapter } from "../../../data/adapters";
import { useUpgradeGate } from "../../../license/useUpgradeGate";
import { useCaScope } from "../scope";
import {
  AdcsNativeInstallForm,
  AzureAdcsInstallForm,
  type InstallFormProps,
  InternalInstallForm,
  ManualInstallForm,
  VenafiInstallForm
} from "./forms";

type Method = "internal" | "manual" | "automated";
type Integration = "venafi" | "adcs" | "azure-adcs";

const METHODS: {
  value: Method;
  name: string;
  description: string;
  icon: "shield" | "file" | "link";
}[] = [
  {
    value: "internal",
    name: "Infisical CA",
    description: "使用内部根 CA 或中间 CA 进行签名。无需外部设置。",
    icon: "shield"
  },
  {
    value: "manual",
    name: "Manual",
    description: "下载 CSR，使用您自己的 CA 对其签名，然后上传已签名的证书链。",
    icon: "file"
  },
  {
    value: "automated",
    name: "External CA (automated)",
    description: "连接第三方 CA。Infisical 通过其 API 处理签名和续期。",
    icon: "link"
  }
];

const INTEGRATIONS: { value: Integration; name: string; description: string; icon: string }[] = [
  {
    value: "venafi",
    name: "Venafi TLS Protect Cloud",
    description: "自动化证书生命周期管理",
    icon: "Venafi.png"
  },
  {
    value: "adcs",
    name: "Microsoft ADCS",
    description: "Active Directory 证书服务",
    icon: "Windows.png"
  },
  {
    value: "azure-adcs",
    name: "Azure ADCS (Web Enrollment)",
    description: "通过 HTTPS Web 注册的 Active Directory Certificate Services",
    icon: "Microsoft Azure.png"
  }
];

type InstallForm = (props: InstallFormProps) => React.JSX.Element;

const METHOD_FORMS: Partial<Record<Method, InstallForm>> = {
  internal: InternalInstallForm,
  manual: ManualInstallForm
};

const INTEGRATION_FORMS: Record<Integration, InstallForm> = {
  venafi: VenafiInstallForm,
  adcs: AdcsNativeInstallForm,
  "azure-adcs": AzureAdcsInstallForm
};

type Step = "method" | "integration" | "form";

const MethodPicker = ({
  method,
  locked,
  unavailable,
  onPick
}: {
  method?: Method;
  locked: Partial<Record<Method, boolean>>;
  unavailable: Partial<Record<Method, string>>;
  onPick: (method: Method) => void;
}) => (
  <RadioGroup
    aria-label="签名方式"
    value={method ?? ""}
    onValueChange={(next) => onPick(next as Method)}
  >
    {METHODS.map((entry) => {
      const unavailableReason = unavailable[entry.value];
      return (
        <RadioGroupCard
          key={entry.value}
          value={entry.value}
          disabled={Boolean(unavailableReason)}
          media={<Icon name={entry.icon} />}
          title={
            <Inline gap={8} align="center">
              {entry.name}
              {locked[entry.value] && (
                <Badge size="sm" tone="info">
                  企业版
                </Badge>
              )}
            </Inline>
          }
          description={unavailableReason ?? entry.description}
        />
      );
    })}
  </RadioGroup>
);

const IntegrationPicker = ({
  integration,
  onPick
}: {
  integration?: Integration;
  onPick: (integration: Integration) => void;
}) => (
  <RadioGroup
    aria-label="CA 集成"
    value={integration ?? ""}
    onValueChange={(next) => onPick(next as Integration)}
  >
    {INTEGRATIONS.map((entry) => (
      <RadioGroupCard
        key={entry.value}
        value={entry.value}
        media={<ProviderIcon icon={entry.icon} alt="" />}
        title={entry.name}
        description={entry.description}
      />
    ))}
  </RadioGroup>
);

const ChosenMethod = ({
  method,
  integration,
  pending,
  onRestart
}: {
  method?: Method;
  integration?: Integration;
  pending: boolean;
  onRestart: () => void;
}) => {
  const chosenMethod = METHODS.find((entry) => entry.value === method);
  const chosenIntegration =
    method === "automated" ? INTEGRATIONS.find((entry) => entry.value === integration) : undefined;
  return (
    <Inline gap={12} align="center" justify="between">
      <Inline gap={8} align="center">
        {chosenIntegration ? (
          <ProviderIcon icon={chosenIntegration.icon} alt="" />
        ) : (
          chosenMethod && <Icon name={chosenMethod.icon} />
        )}
        <Heading level={3} size="subsection">
          {chosenIntegration?.name ?? chosenMethod?.name}
        </Heading>
      </Inline>
      <Button
        variant="link"
        disabledReason={pending ? "Wait for the install to finish" : undefined}
        onClick={onRestart}
      >
        更改方式
      </Button>
    </Inline>
  );
};

const PrimaryStepButton = ({
  step,
  method,
  integration,
  pending,
  formId,
  onStep
}: {
  step: Step;
  method?: Method;
  integration?: Integration;
  pending: boolean;
  formId: string;
  onStep: (step: Step) => void;
}) => {
  if (step === "form")
    return (
      <Button key="install" variant="accent" type="submit" form={formId} loading={pending}>
        安装
      </Button>
    );
  if (step === "integration")
    return (
      <Button
        variant="primary"
        disabledReason={integration ? undefined : "Choose an integration"}
        onClick={() => onStep("form")}
      >
        继续
      </Button>
    );
  const automated = method === "automated";
  return (
    <Button
      variant="primary"
      disabledReason={method ? undefined : "Choose a signing method"}
      iconRight={automated ? "chev-right" : undefined}
      onClick={() => onStep(automated ? "integration" : "form")}
    >
      {automated ? "选择集成" : "继续"}
    </Button>
  );
};

const formFor = (method?: Method, integration?: Integration) => {
  if (method === "automated") return integration && INTEGRATION_FORMS[integration];
  return method && METHOD_FORMS[method];
};

const InstallFlow = ({
  caId,
  open,
  onClose
}: {
  caId: string;
  open: boolean;
  onClose: () => void;
}) => {
  const { orgId, projectId } = useCaScope();
  const adapter = useV4Adapter("certificateAuthorities");
  const { data: plan } = adapter.useCaPlan(orgId);
  const { data: ca } = adapter.useCa({ caId, type: CaType.INTERNAL });
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();
  const formId = useId();
  const [step, setStep] = useState<Step>("method");
  const [method, setMethod] = useState<Method>();
  const [integration, setIntegration] = useState<Integration>();
  const [pending, setPending] = useState(false);
  const isCompositeCa = Boolean(
    ca?.type === CaType.INTERNAL && isCompositeAlgorithm(ca.configuration.keyAlgorithm)
  );
  const locked: Partial<Record<Method, boolean>> = {
    manual: !plan?.pkiExternalIntermediateCa,
    automated: !plan?.pkiEnterpriseCaIntegrations
  };
  const unavailable: Partial<Record<Method, string>> = {
    automated: isCompositeCa
      ? "External CA providers can't sign composite certificates. Use Infisical CA or Manual."
      : undefined
  };
  const Form = formFor(method, integration);

  const pick = (next: Method) => {
    if (unavailable[next]) return;
    if (!locked[next]) {
      setMethod(next);
      return;
    }
    openUpgradeGate({
      intent: ExternalCertificateAuthoritiesUpgradeIntent,
      paywallKey: "cert-manager.intermediate-ca-signing"
    });
  };

  const restart = () => {
    setStep("method");
    setMethod(undefined);
    setIntegration(undefined);
  };

  const close = () => {
    restart();
    onClose();
  };

  const { requestDiscard, discardDialogProps } = useDiscardChangesGuard({
    isDirty: Boolean(method),
    onDiscard: close
  });

  return (
    <>
      <Sheet open={open} onOpenChange={(next) => !next && !pending && requestDiscard()}>
        <SheetContent size="md" pending={pending}>
          <SheetHeader>
            <SheetTitle>
              {step === "integration"
                ? "选择 CA 集成"
                : "安装中间 CA 证书"}
            </SheetTitle>
            {step === "method" && (
              <SheetDescription>
                选择此 CA 签名证书的签发方式。
              </SheetDescription>
            )}
          </SheetHeader>
          <SheetBody>
            {step === "method" && (
              <MethodPicker
                method={method}
                locked={locked}
                unavailable={unavailable}
                onPick={pick}
              />
            )}
            {step === "integration" && (
              <IntegrationPicker integration={integration} onPick={setIntegration} />
            )}
            {step === "form" && Form && (
              <Stack gap={24}>
                <ChosenMethod
                  method={method}
                  integration={integration}
                  pending={pending}
                  onRestart={restart}
                />
                <Form
                  caId={caId}
                  projectId={projectId}
                  formId={formId}
                  onPendingChange={setPending}
                  onDone={close}
                />
              </Stack>
            )}
          </SheetBody>
          <SheetFooter>
            <PrimaryStepButton
              step={step}
              method={method}
              integration={integration}
              pending={pending}
              formId={formId}
              onStep={setStep}
            />
            {step === "integration" ? (
              <Button
                variant="outline"
                onClick={() => {
                  setStep("method");
                  setIntegration(undefined);
                }}
              >
                返回
              </Button>
            ) : (
              <Button
                variant="outline"
                disabledReason={pending ? "Wait for the install to finish" : undefined}
                onClick={requestDiscard}
              >
                取消
              </Button>
            )}
          </SheetFooter>
        </SheetContent>
      </Sheet>
      <DiscardChangesAlertDialog
        {...discardDialogProps}
        description="您选择的签名方式将会丢失。"
      />
      {upgradeGate}
    </>
  );
};

export const InstallCaCertificateSheet = ({
  caId,
  open,
  onOpenChange
}: {
  caId?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) =>
  caId ? (
    <InstallFlow key={caId} caId={caId} open={open} onClose={() => onOpenChange(false)} />
  ) : null;
