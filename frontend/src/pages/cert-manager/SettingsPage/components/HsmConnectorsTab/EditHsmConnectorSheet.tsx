import { useEffect, useMemo } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ShieldCheckIcon } from "lucide-react";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Button,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input,
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  TextArea
} from "@app/components/v3";
import { GatewayPicker } from "@app/components/v3/platform/GatewayPicker/GatewayPicker";
import { THsmConnector, useUpdateHsmConnector } from "@app/hooks/api/hsmConnectors";
import { slugSchema } from "@app/lib/schemas";

import {
  fromGatewayPickerValue,
  isHsmCapableGateway,
  toGatewayPickerValue
} from "./CreateHsmConnectorWizard/HostStep";

const editSchema = z.object({
  name: slugSchema({ min: 1, max: 32, field: "Name" }),
  description: z.string().trim().max(256).optional(),
  reachedFrom: z.string().min(1, "选择一个可访问您 HSM 的网关"),
  slotLabel: z.string().min(1, "插槽标签为必填项").max(128),
  keyNamePrefix: z.string().trim().max(64).optional(),
  pin: z.string().max(512).optional()
});
type EditForm = z.infer<typeof editSchema>;

type Props = {
  connector: THsmConnector | null;
  onClose: () => void;
};

export const EditHsmConnectorSheet = ({ connector, onClose }: Props) => {
  const isOpen = Boolean(connector);
  const updateMutation = useUpdateHsmConnector();

  const form = useForm<EditForm>({
    resolver: zodResolver(editSchema),
    defaultValues: {
      name: "",
      description: "",
      reachedFrom: "",
      slotLabel: "",
      keyNamePrefix: "infisical-",
      pin: ""
    }
  });

  const currentReachedFrom = useMemo(() => {
    if (!connector) return "";
    if (connector.gatewayId) return `gateway:${connector.gatewayId}`;
    if (connector.gatewayPoolId) return `pool:${connector.gatewayPoolId}`;
    return "";
  }, [connector]);

  useEffect(() => {
    if (!connector) return;
    form.reset({
      name: connector.name,
      description: connector.description ?? "",
      reachedFrom: currentReachedFrom,
      slotLabel: connector.slotLabel,
      keyNamePrefix: connector.keyNamePrefix ?? "",
      pin: ""
    });
  }, [connector, currentReachedFrom, form]);

  const watchedReachedFrom = form.watch("reachedFrom");
  const routingChanged =
    Boolean(currentReachedFrom) &&
    Boolean(watchedReachedFrom) &&
    watchedReachedFrom !== currentReachedFrom;

  const onSubmit = async (values: EditForm) => {
    if (!connector) return;
    if (routingChanged && !(values.pin && values.pin.length > 0)) {
      form.setError("pin", {
        type: "manual",
        message:
          "Re-enter the PIN to confirm the new Gateway. Reusing the stored PIN against an unverified Gateway would expose it."
      });
      return;
    }
    const [kind, id] = values.reachedFrom.split(":");
    const credentialsPatch: Record<string, string> = {};
    if (values.slotLabel !== connector.slotLabel) credentialsPatch.slotLabel = values.slotLabel;
    if ((values.keyNamePrefix ?? "") !== (connector.keyNamePrefix ?? ""))
      credentialsPatch.keyNamePrefix = values.keyNamePrefix ?? "";
    if (values.pin && values.pin.length > 0) credentialsPatch.pin = values.pin;

    try {
      await updateMutation.mutateAsync({
        connectorId: connector.id,
        name: values.name !== connector.name ? values.name : undefined,
        description:
          (values.description ?? "") !== (connector.description ?? "")
            ? (values.description ?? "")
            : undefined,
        gatewayId: kind === "gateway" ? id : undefined,
        gatewayPoolId: kind === "pool" ? id : undefined,
        credentials: Object.keys(credentialsPatch).length > 0 ? credentialsPatch : undefined
      });
      createNotification({ type: "success", text: `HSM 连接器“${values.name}”已更新。` });
      onClose();
    } catch (err) {
      createNotification({
        type: "error",
        text: err instanceof Error ? err.message : "更新 HSM 连接器失败"
      });
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent size="wide" className="flex h-full max-h-full flex-col gap-y-0">
        <SheetHeader className="border-b">
          <SheetTitle>
            <div className="flex w-full items-start gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-warning/10 text-warning">
                <ShieldCheckIcon className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-x-2 text-label">编辑 HSM 连接器</div>
                <p className="text-sm leading-4 text-muted">
                  更新名称、描述、网关、插槽标签、密钥标签前缀或轮换 PIN 码。更改 PIN 码、插槽或网关后，将在保存前重新执行验证。
                </p>
              </div>
            </div>
          </SheetTitle>
        </SheetHeader>

        <form className="flex min-h-0 flex-1 flex-col" onSubmit={form.handleSubmit(onSubmit)}>
          <div className="flex min-h-0 flex-1 overflow-hidden">
            <div className="flex min-w-0 flex-1 flex-col gap-y-2 overflow-y-auto px-8 py-6">
              <FieldGroup>
                <Controller
                  name="name"
                  control={form.control}
                  render={({ field, fieldState: { error } }) => (
                    <Field>
                      <FieldLabel>
                        连接器名称 <span className="text-danger">*</span>
                      </FieldLabel>
                      <FieldContent>
                        <Input
                          {...field}
                          isError={Boolean(error)}
                          autoComplete="off"
                          name="hsm-connector-name"
                        />
                        <FieldDescription>小写字母、数字和短横线。</FieldDescription>
                        <FieldError errors={[error]} />
                      </FieldContent>
                    </Field>
                  )}
                />

                <Controller
                  name="description"
                  control={form.control}
                  render={({ field, fieldState: { error } }) => (
                    <Field>
                      <FieldLabel>描述</FieldLabel>
                      <FieldContent>
                        <TextArea
                          {...field}
                          value={field.value ?? ""}
                          rows={2}
                          isError={Boolean(error)}
                        />
                        <FieldError errors={[error]} />
                      </FieldContent>
                    </Field>
                  )}
                />

                <Controller
                  name="reachedFrom"
                  control={form.control}
                  render={({ field, fieldState: { error } }) => (
                    <Field>
                      <FieldLabel>
                        可达自 <span className="text-danger">*</span>
                      </FieldLabel>
                      <FieldContent>
                        <GatewayPicker
                          isRequired
                          value={toGatewayPickerValue(field.value)}
                          onChange={(next) => field.onChange(fromGatewayPickerValue(next))}
                          filterGateway={isHsmCapableGateway}
                          placeholder="选择网关..."
                          isError={Boolean(error)}
                        />
                        <FieldDescription>
                          将通过 PKCS#11 访问 HSM 的 Infisical 网关（或网关池）。
                        </FieldDescription>
                        <FieldError errors={[error]} />
                      </FieldContent>
                    </Field>
                  )}
                />

                <Controller
                  name="slotLabel"
                  control={form.control}
                  render={({ field, fieldState: { error } }) => (
                    <Field>
                      <FieldLabel>
                        插槽标签 <span className="text-danger">*</span>
                      </FieldLabel>
                      <FieldContent>
                        <Input {...field} isError={Boolean(error)} />
                        <FieldError errors={[error]} />
                      </FieldContent>
                    </Field>
                  )}
                />

                <Controller
                  name="keyNamePrefix"
                  control={form.control}
                  render={({ field, fieldState: { error } }) => (
                    <Field>
                      <FieldLabel>密钥标签前缀</FieldLabel>
                      <FieldContent>
                        <Input {...field} value={field.value ?? ""} isError={Boolean(error)} />
                        <FieldDescription>
                          前置添加到 Infisical 在此 HSM 上创建的每个密钥的标签中。
                        </FieldDescription>
                        <FieldError errors={[error]} />
                      </FieldContent>
                    </Field>
                  )}
                />

                <Controller
                  name="pin"
                  control={form.control}
                  render={({ field, fieldState: { error } }) => (
                    <Field>
                      <FieldLabel>
                        PIN {routingChanged && <span className="text-danger">*</span>}
                      </FieldLabel>
                      <FieldContent>
                        <Input
                          {...field}
                          value={field.value ?? ""}
                          type="password"
                          placeholder="••••••••"
                          autoComplete="new-password"
                          isError={Boolean(error)}
                        />
                        <FieldDescription>
                          {routingChanged
                            ? "由于您正在更改网关，此项为必填。请重新输入 PIN，以便 Infisical 针对新路由进行验证。"
                            : "留空以保留当前 PIN，输入新值即可轮换。"}
                        </FieldDescription>
                        <FieldError errors={[error]} />
                      </FieldContent>
                    </Field>
                  )}
                />
              </FieldGroup>
            </div>

            <aside className="hidden w-80 shrink-0 flex-col gap-4 overflow-y-auto border-l border-border px-6 py-6 lg:flex">
              <div className="mb-auto">
                <p className="text-[11px] font-medium tracking-wider text-muted uppercase">
                  正在编辑
                </p>
                <p className="mt-4 text-sm font-semibold text-foreground">您可以更改的内容</p>
                <ul className="mt-2 space-y-2 text-sm leading-relaxed text-muted">
                  <li>
                    <span className="font-medium text-foreground">名称和描述。</span>{" "}
                    仅用于显示，对 HSM 无影响。
                  </li>
                  <li>
                    <span className="font-medium text-foreground">网关。</span> 如果您移动了 HSM 或添加了新的 HSM，请切换到其他网关或网关池。
                  </li>
                  <li>
                    <span className="font-medium text-foreground">槽位和 PIN 码。</span> 轮换 PIN 或指向同一 HSM 上的不同插槽。
                  </li>
                </ul>
                <div className="mt-6 rounded-md border border-border bg-surface-raised p-3 text-xs text-muted">
                  如果您更改了 PIN、插槽或网关，Infisical 会在保存前重新向 HSM 执行验证。错误的 PIN 或不可达的网关将在此处显示。
                </div>
              </div>
            </aside>
          </div>

          <SheetFooter className="shrink-0 items-center justify-end border-t">
            <Button type="button" variant="outline" onClick={onClose}>
              取消
            </Button>
            <Button type="submit" variant="project" isPending={updateMutation.isPending}>
              保存更改
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
};
