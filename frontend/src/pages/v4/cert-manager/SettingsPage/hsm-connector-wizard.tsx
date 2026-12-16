import { useRef, useState } from "react";
import { DiscardChangesAlertDialog } from "@infisical/cipher/ui/alert-dialog";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { MultiStep } from "@infisical/cipher/ui/multi-step";
import { SecretInput } from "@infisical/cipher/ui/secret-input";
import { Textarea } from "@infisical/cipher/ui/textarea";

import { saved } from "../../access/toast";
import { useMultiStepClose } from "../../components/use-multi-step-close";
import { useV4Adapter } from "../../data/adapters";
import type { HsmPlan } from "../../data/cert-manager-settings/contract-hsm";
import { stepAside } from "../components/step-aside";
import {
  DEFAULT_KEY_PREFIX,
  descriptionSchema,
  firstIssue,
  HsmRoutePicker,
  keyPrefixSchema,
  nameSchema,
  NoHsmRouteNotice,
  pinSchema,
  routeIds,
  routeSchema,
  slotLabelSchema,
  useHsmRoutes,
  verifyFailure
} from "./hsm-shared";

const INITIAL = {
  name: "",
  description: "",
  route: "",
  slotLabel: "",
  pin: "",
  keyNamePrefix: DEFAULT_KEY_PREFIX
};

type Draft = typeof INITIAL;
type Errors = Partial<Record<keyof Draft, string>>;

export const AddHsmConnectorSheet = ({
  orgId,
  plan,
  open,
  onOpenChange
}: {
  orgId: string;
  plan: HsmPlan;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const create = useV4Adapter("certManagerSettings").useCreateHsmConnector();
  const [draft, setDraft] = useState<Draft>(INITIAL);
  const [errors, setErrors] = useState<Errors>({});
  const [step, setStep] = useState(0);
  const [discarding, setDiscarding] = useState(false);
  const completed = useRef(false);
  const { isPending: routesPending, hasUsableRoute } = useHsmRoutes(plan, draft.route);
  const dirty =
    step > 0 ||
    (Object.keys(INITIAL) as (keyof Draft)[]).some((key) => draft[key] !== INITIAL[key]);

  const set = (key: keyof Draft) => (value: string) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const check = (next: Errors) => {
    setErrors(next);
    return !Object.values(next).some(Boolean);
  };

  const close = () => {
    setDraft(INITIAL);
    setErrors({});
    setStep(0);
    onOpenChange(false);
  };

  const stepClose = useMultiStepClose();

  return (
    <>
      <MultiStep
        onCancel={stepClose.onCancel}
        variant="sheet"
        completeVariant="accent"
        layout="aside"
        title="添加 HSM 连接器"
        open={open}
        step={step}
        onStepChange={stepClose.step(setStep)}
        onOpenChange={stepClose.open((next) => {
          if (next) {
            onOpenChange(true);
            return;
          }
          if (completed.current) {
            completed.current = false;
            close();
            return;
          }
          if (dirty) {
            setStep(step);
            setDiscarding(true);
            return;
          }
          close();
        })}
        completeLabel="Add HSM connector"
        onComplete={async () => {
          try {
            await create.mutateAsync({
              name: draft.name,
              description: draft.description.trim() || undefined,
              ...routeIds(draft.route),
              credentials: {
                slotLabel: draft.slotLabel,
                pin: draft.pin,
                keyNamePrefix: draft.keyNamePrefix.trim() || undefined
              }
            });
          } catch (error) {
            const { field, message } = verifyFailure(error, "Could not add the HSM connector.");
            if (!field) throw new Error(message);
            setErrors((current) => ({ ...current, [field]: message }));
            return false;
          }
          saved(`HSM connector ${draft.name} created and verified`);
          completed.current = true;
          return true;
        }}
        steps={[
          {
            title: "基础",
            summary: draft.name || undefined,
            validate: () =>
              check({
                name: firstIssue(nameSchema, draft.name),
                description: firstIssue(descriptionSchema, draft.description)
              }),
            content: (
              <Stack gap={16}>
                <Field
                  label="名称"
                  description="小写字母、数字和短横线。"
                  error={errors.name}
                  wide
                >
                  <Input
                    value={draft.name}
                    invalid={Boolean(errors.name)}
                    placeholder="fortanix-prod"
                    autoComplete="off"
                    onChange={(event) => set("name")(event.target.value)}
                  />
                </Field>
                <Field label="描述" optional error={errors.description} wide>
                  <Textarea
                    rows={3}
                    value={draft.description}
                    placeholder="此 HSM 的用途，例如生产环境"
                    aria-invalid={Boolean(errors.description) || undefined}
                    onChange={(event) => set("description")(event.target.value)}
                  />
                </Field>
              </Stack>
            )
          },
          {
            title: "连接",
            aside: stepAside("Only gateways with PKCS#11 support are listed."),
            validate: () => check({ route: firstIssue(routeSchema, draft.route) }),
            content: (
              <Stack gap={16}>
                <Field
                  label="网关"
                  description="在您的网络内部运行，并与您的 HSM 协同处理密钥操作。"
                  error={errors.route}
                  wide
                >
                  <HsmRoutePicker
                    plan={plan}
                    value={draft.route}
                    invalid={Boolean(errors.route)}
                    onChange={set("route")}
                  />
                </Field>
                {!routesPending && !hasUsableRoute && (
                  <NoHsmRouteNotice orgId={orgId} plan={plan} />
                )}
              </Stack>
            )
          },
          {
            title: "凭据",
            aside: stepAside(
              "Infisical verifies the slot and PIN against your HSM before saving the connector."
            ),
            validate: () =>
              check({
                slotLabel: firstIssue(slotLabelSchema, draft.slotLabel),
                pin: firstIssue(pinSchema, draft.pin),
                keyNamePrefix: firstIssue(keyPrefixSchema, draft.keyNamePrefix)
              }),
            content: (
              <Stack gap={16}>
                <Field
                  label="插槽标签"
                  description="要使用的槽位的 PKCS#11 令牌标签。如果不确定，请咨询您的 HSM 管理员。"
                  error={errors.slotLabel}
                  wide
                >
                  <Input
                    mono
                    value={draft.slotLabel}
                    invalid={Boolean(errors.slotLabel)}
                    placeholder="fortanix-prod"
                    autoComplete="off"
                    onChange={(event) => set("slotLabel")(event.target.value)}
                  />
                </Field>
                <Field
                  label="PIN"
                  description="用于通过网关登录到该槽位。"
                  error={errors.pin}
                  wide
                >
                  <SecretInput
                    value={draft.pin}
                    invalid={Boolean(errors.pin)}
                    placeholder="输入插槽 PIN"
                    autoComplete="new-password"
                    onChange={set("pin")}
                  />
                </Field>
                <Field
                  label="密钥标签前缀"
                  optional
                  description="添加到 Infisical 在此 HSM 上创建的每个密钥标签中，以便您在 HSM 工具中查找。"
                  error={errors.keyNamePrefix}
                  wide
                >
                  <Input
                    mono
                    value={draft.keyNamePrefix}
                    invalid={Boolean(errors.keyNamePrefix)}
                    placeholder={DEFAULT_KEY_PREFIX}
                    autoComplete="off"
                    onChange={(event) => set("keyNamePrefix")(event.target.value)}
                  />
                </Field>
              </Stack>
            )
          }
        ]}
      />
      <DiscardChangesAlertDialog
        open={discarding}
        onOpenChange={setDiscarding}
        onDiscard={() => {
          setDiscarding(false);
          close();
        }}
        description="您的 HSM 连接器设置将会丢失。"
      />
    </>
  );
};
