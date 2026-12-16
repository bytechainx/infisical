import { ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Control, Controller, useForm, useFormState } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import axios from "axios";
import { CircleAlertIcon, InfoIcon } from "lucide-react";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Alert,
  AlertDescription,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DiscardChangesAlertDialog,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldTitle,
  Input,
  RadioGroup,
  RadioGroupItem,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useProject } from "@app/context";
import { agentVaultDescriptionSchema } from "@app/helpers/agentVaultDescription";
import { addHostListIssues } from "@app/helpers/agentVaultHostPattern";
import { useDiscardChangesGuard } from "@app/hooks";
import {
  AgentVaultTrafficPolicy,
  isServiceHostsPolicy,
  useCreateAgentVaultProxy,
  useUpdateAgentVaultProxy
} from "@app/hooks/api/agentVault";
import { TAgentVaultProxy, TAgentVaultProxyToken } from "@app/hooks/api/agentVault/types";
import { ApiErrorTypes } from "@app/hooks/api/types";
import { slugSchema } from "@app/lib/schemas";

const TRAFFIC_POLICY_CHOICES = [
  {
    value: AgentVaultTrafficPolicy.AnyHost,
    title: "任意主机",
    description: "允许请求访问任意主机。"
  },
  {
    value: AgentVaultTrafficPolicy.ServiceHosts,
    title: "仅限服务主机",
    description: "仅允许请求访问会话所涵盖服务对应的主机。"
  }
];

const schema = z
  .object({
    name: slugSchema({ max: 64, field: "Name" }),
    description: agentVaultDescriptionSchema.optional(),
    trafficPolicy: z.nativeEnum(AgentVaultTrafficPolicy),
    allowedHosts: z.string().trim().max(1024).optional(),
    // Guarded before coercion: z.coerce turns "" into 0, which would report the range error instead.
    pollInterval: z
      .string()
      .or(z.number())
      .refine((value) => String(value).trim() !== "", "必须填写轮询间隔")
      .pipe(
        z.coerce
          .number({ invalid_type_error: "必须填写轮询间隔" })
          .int("轮询间隔必须为整数秒")
          .min(10, "轮询间隔不能少于 10 秒")
          .max(300, "轮询间隔不能超过 300 秒")
      )
  })
  // Only under the service-hosts policy, where the field is on screen: an any-host proxy ignores the
  // list, and a stale value in a hidden field would block Save with an error nothing shows.
  .superRefine((data, ctx) => {
    if (data.trafficPolicy !== AgentVaultTrafficPolicy.ServiceHosts) return;
    addHostListIssues(data.allowedHosts, ctx, ["allowedHosts"]);
  });

type FormData = z.infer<typeof schema>;

const ADVANCED_ITEM = "advanced-options";

const AdvancedOptions = ({
  control,
  children
}: {
  control: Control<FormData>;
  children: ReactNode;
}) => {
  const [openItem, setOpenItem] = useState("");
  const { errors, submitCount } = useFormState({ control });
  const hasError = Boolean(errors.allowedHosts || errors.pollInterval);

  useEffect(() => {
    if (hasError) setOpenItem(ADVANCED_ITEM);
  }, [hasError, submitCount]);

  return (
    <Accordion
      type="single"
      collapsible
      variant="ghost"
      value={openItem}
      onValueChange={setOpenItem}
    >
      <AccordionItem value={ADVANCED_ITEM}>
        <AccordionTrigger>高级选项</AccordionTrigger>
        <AccordionContent>
          <div className="flex flex-col gap-4">{children}</div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
};

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  proxy?: TAgentVaultProxy;
  onCreated?: (proxyToken: TAgentVaultProxyToken) => void;
};

export const ProxyFormDialog = ({ isOpen, onOpenChange, proxy, onCreated }: Props) => {
  const { projectId } = useProject();
  const createProxy = useCreateAgentVaultProxy(projectId);
  const updateProxy = useUpdateAgentVaultProxy(projectId);

  const lastProxy = useRef(proxy);
  if (isOpen) lastProxy.current = proxy;
  const shownProxy = isOpen ? proxy : lastProxy.current;
  const isUpdate = Boolean(shownProxy);

  const {
    clearErrors,
    control,
    handleSubmit,
    reset,
    setError,
    watch,
    formState: { isDirty, isSubmitting }
  } = useForm<FormData>({ resolver: zodResolver(schema) });
  const [formError, setFormError] = useState<string | null>(null);
  const { confirmDiscard, isDiscardDialogOpen, requestDiscard, setIsDiscardDialogOpen } =
    useDiscardChangesGuard({ isDirty, onDiscard: () => onOpenChange(false) });

  const isServiceHostsOnly = watch("trafficPolicy") === AgentVaultTrafficPolicy.ServiceHosts;

  const saveDelayNote = (() => {
    if (!shownProxy?.heartbeat) return null;
    return shownProxy.isHealthy
      ? "This proxy picks up the change on its next poll."
      : "This proxy is not connected right now. It picks up the change when it reconnects.";
  })();

  useLayoutEffect(() => {
    if (!isOpen) return undefined;

    reset({
      name: proxy?.name ?? "",
      description: proxy?.description ?? "",
      trafficPolicy:
        proxy && isServiceHostsPolicy(proxy.trafficPolicy)
          ? AgentVaultTrafficPolicy.ServiceHosts
          : AgentVaultTrafficPolicy.AnyHost,
      allowedHosts: proxy?.allowedHosts ?? "",
      pollInterval: proxy?.pollInterval ?? 60
    });

    setFormError(null);
    return () => clearErrors();
  }, [isOpen, proxy, reset, clearErrors]);

  const onSubmit = async (data: FormData) => {
    setFormError(null);
    try {
      const payload = {
        name: data.name,
        trafficPolicy: data.trafficPolicy,
        allowedHosts: data.allowedHosts ? data.allowedHosts : null,
        pollInterval: data.pollInterval
      };

      if (proxy) {
        await updateProxy.mutateAsync({
          proxyId: proxy.id,
          ...payload,
          description: data.description || null
        });
        createNotification({ text: `已更新代理“${data.name}”`, type: "success" });
      } else {
        const result = await createProxy.mutateAsync({
          ...payload,
          description: data.description || undefined
        });
        createNotification({ text: `已创建代理“${data.name}”`, type: "success" });
        onCreated?.({ proxyToken: result.proxyToken });
      }

      onOpenChange(false);
    } catch (error) {
      // The mutations leave 400s and 409s to this form; anything else is a toast from the global handler.
      if (!axios.isAxiosError<{ error?: string; message?: unknown }>(error)) return;
      const { error: code, message } = error.response?.data ?? {};
      if (
        (code !== ApiErrorTypes.BadRequestError && code !== ApiErrorTypes.ConflictError) ||
        typeof message !== "string"
      ) {
        return;
      }
      if (/name/i.test(message)) {
        setError("name", { message });
        return;
      }
      setFormError(message);
    }
  };

  const settingsFields = (
    <>
      <Controller
        control={control}
        name="trafficPolicy"
        render={({ field }) => (
          <Field>
            <FieldLabel>流量策略</FieldLabel>
            <FieldContent>
              <RadioGroup value={field.value} onValueChange={field.onChange}>
                {TRAFFIC_POLICY_CHOICES.map((choice) => {
                  const id = `traffic-policy-${choice.value}`;

                  return (
                    <FieldLabel key={choice.value} htmlFor={id} variant="av">
                      <Field orientation="horizontal">
                        <FieldContent>
                          <FieldTitle>{choice.title}</FieldTitle>
                          <FieldDescription>{choice.description}</FieldDescription>
                        </FieldContent>
                        <RadioGroupItem id={id} value={choice.value} />
                      </Field>
                    </FieldLabel>
                  );
                })}
              </RadioGroup>
            </FieldContent>
          </Field>
        )}
      />
      {isServiceHostsOnly && (
        <Controller
          control={control}
          name="allowedHosts"
          render={({ field, fieldState }) => (
            <Field>
              <FieldLabel>例外情况</FieldLabel>
              <FieldContent>
                <Input
                  {...field}
                  placeholder="registry.npmjs.org, proxy.golang.org"
                  isError={Boolean(fieldState.error)}
                />
                <FieldError>{fieldState.error?.message}</FieldError>
              </FieldContent>
            </Field>
          )}
        />
      )}
      <Controller
        control={control}
        name="pollInterval"
        render={({ field, fieldState }) => (
          <Field>
            <FieldLabel>
              轮询间隔
              <Tooltip>
                <TooltipTrigger asChild>
                  <InfoIcon />
                </TooltipTrigger>
                <TooltipContent className="max-w-sm">
                  代理刷新配置的频率（单位：秒）。这决定了这些设置的变更需要多长时间才能同步到正在运行的 Agent。
                </TooltipContent>
              </Tooltip>
            </FieldLabel>
            <FieldContent>
              <Input {...field} type="number" isError={Boolean(fieldState.error)} />
              <FieldError>{fieldState.error?.message}</FieldError>
            </FieldContent>
          </Field>
        )}
      />
    </>
  );

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => (open ? onOpenChange(true) : requestDiscard())}>
        <DialogContent isPending={isSubmitting}>
          {/* DialogContent spaces its own children; the form is the only one, so it has to carry the layout. */}
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
            <DialogHeader>
              <DialogTitle>{isUpdate ? "编辑设置" : "创建代理"}</DialogTitle>
              <DialogDescription>
                配置此代理如何处理您 Agent 的请求。
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-4">
              <Controller
                control={control}
                name="name"
                render={({ field, fieldState }) => (
                  <Field>
                    <FieldLabel>名称</FieldLabel>
                    <FieldContent>
                      <Input
                        {...field}
                        placeholder="egress-1"
                        isError={Boolean(fieldState.error)}
                      />
                      <FieldError>{fieldState.error?.message}</FieldError>
                    </FieldContent>
                  </Field>
                )}
              />
              <Controller
                control={control}
                name="description"
                render={({ field, fieldState }) => (
                  <Field>
                    <FieldLabel>描述</FieldLabel>
                    <FieldContent>
                      <Input
                        {...field}
                        placeholder="Staging 集群的出站流量"
                        isError={Boolean(fieldState.error)}
                      />
                      <FieldError>{fieldState.error?.message}</FieldError>
                    </FieldContent>
                  </Field>
                )}
              />
              {shownProxy ? (
                settingsFields
              ) : (
                <AdvancedOptions control={control}>{settingsFields}</AdvancedOptions>
              )}
              {saveDelayNote && (
                <Alert variant="info">
                  <InfoIcon />
                  <AlertDescription>{saveDelayNote}</AlertDescription>
                </Alert>
              )}
              {formError && (
                <Alert variant="danger">
                  <CircleAlertIcon />
                  <AlertDescription>{formError}</AlertDescription>
                </Alert>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                isDisabled={isSubmitting}
                onClick={requestDiscard}
              >
                取消
              </Button>
              <Button type="submit" variant="av" isPending={isSubmitting}>
                {isUpdate ? "保存" : "创建"}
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
        description="您对此代理的更改将会丢失。"
      />
    </>
  );
};
