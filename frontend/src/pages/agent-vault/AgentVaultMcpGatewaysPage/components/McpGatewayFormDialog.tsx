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
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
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
  Input,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useProject } from "@app/context";
import { agentVaultDescriptionSchema } from "@app/helpers/agentVaultDescription";
import {
  MCP_PUBLIC_URL_MAX_LENGTH,
  parseMcpPublicUrl,
  toMcpOrigin
} from "@app/helpers/agentVaultMcpUrl";
import { useDiscardChangesGuard } from "@app/hooks";
import {
  useCreateAgentVaultMcpGateway,
  useUpdateAgentVaultMcpGateway
} from "@app/hooks/api/agentVault";
import {
  TAgentVaultMcpGateway,
  TAgentVaultMcpGatewayWithToken
} from "@app/hooks/api/agentVault/types";
import { ApiErrorTypes } from "@app/hooks/api/types";
import { slugSchema } from "@app/lib/schemas";

const schema = z
  .object({
    name: slugSchema({ max: 64, field: "Name" }),
    description: agentVaultDescriptionSchema.optional(),
    publicUrl: z.string().trim().max(MCP_PUBLIC_URL_MAX_LENGTH),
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
  .superRefine((data, ctx) => {
    if (!data.publicUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["publicUrl"],
        message: "Enter the address apps reach this MCP gateway at."
      });
      return;
    }
    const urlError = parseMcpPublicUrl(data.publicUrl).error;
    if (urlError) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["publicUrl"], message: urlError });
    }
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
  const hasError = Boolean(errors.pollInterval);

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
  mcpGateway?: TAgentVaultMcpGateway;
  onCreated?: (mcpGatewayToken: TAgentVaultMcpGatewayWithToken) => void;
};

export const McpGatewayFormDialog = ({ isOpen, onOpenChange, mcpGateway, onCreated }: Props) => {
  const { projectId } = useProject();
  const createMcpGateway = useCreateAgentVaultMcpGateway(projectId);
  const updateMcpGateway = useUpdateAgentVaultMcpGateway(projectId);

  const lastMcpGateway = useRef(mcpGateway);
  if (isOpen) lastMcpGateway.current = mcpGateway;
  const shownMcpGateway = isOpen ? mcpGateway : lastMcpGateway.current;
  const isUpdate = Boolean(shownMcpGateway);

  const {
    clearErrors,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { isDirty, isSubmitting }
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const [formError, setFormError] = useState<string | null>(null);
  const [dataToConfirm, setDataToConfirm] = useState<FormData | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const isPending = isSubmitting || isSaving;
  const { confirmDiscard, isDiscardDialogOpen, requestDiscard, setIsDiscardDialogOpen } =
    useDiscardChangesGuard({ isDirty, onDiscard: () => onOpenChange(false) });

  const saveDelayNote = (() => {
    if (!shownMcpGateway?.heartbeat) return null;
    return shownMcpGateway.isHealthy
      ? "This MCP gateway picks up the change on its next poll."
      : "This MCP gateway is not connected right now. It picks up the change when it reconnects.";
  })();

  useLayoutEffect(() => {
    if (!isOpen) return undefined;

    reset({
      name: mcpGateway?.name ?? "",
      description: mcpGateway?.description ?? "",
      publicUrl: mcpGateway?.publicUrl ?? "",
      pollInterval: mcpGateway?.pollInterval ?? 60
    });
    setFormError(null);
    setDataToConfirm(null);

    return () => clearErrors();
  }, [isOpen, mcpGateway, reset, clearErrors]);

  const save = async (data: FormData) => {
    setFormError(null);
    const publicUrl = toMcpOrigin(data.publicUrl) ?? data.publicUrl;
    try {
      if (mcpGateway) {
        // Sent only when changed, so saving other settings never trips a check on the URL.
        const isUrlChanged = publicUrl !== mcpGateway.publicUrl;
        await updateMcpGateway.mutateAsync({
          mcpGatewayId: mcpGateway.id,
          name: data.name,
          description: data.description || null,
          pollInterval: data.pollInterval,
          ...(isUrlChanged && { publicUrl })
        });
        createNotification({ text: `MCP 网关“${data.name}”已更新`, type: "success" });
      } else {
        const result = await createMcpGateway.mutateAsync({
          name: data.name,
          description: data.description || undefined,
          publicUrl,
          pollInterval: data.pollInterval
        });
        createNotification({ text: `MCP 网关“${data.name}”已创建`, type: "success" });
        onCreated?.(result);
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
      if (/public URL/i.test(message)) {
        setError("publicUrl", { message });
        return;
      }
      if (/name/i.test(message)) {
        setError("name", { message });
        return;
      }
      setFormError(message);
    }
  };

  // Apps signed in through the saved URL are disconnected once it changes, so a change takes a confirmation.
  const onSubmit = async (data: FormData) => {
    const publicUrl = toMcpOrigin(data.publicUrl);
    if (mcpGateway?.publicUrl && publicUrl !== mcpGateway.publicUrl) {
      setDataToConfirm(data);
      return;
    }
    await save(data);
  };

  const pollIntervalField = (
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
                MCP 网关刷新配置的频率（单位：秒）。这决定了这些设置的变更需要多长时间才能同步到正在运行的 MCP 网关。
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
  );

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => (open ? onOpenChange(true) : requestDiscard())}>
        <DialogContent isPending={isPending}>
          {/* DialogContent spaces its own children; the form is the only one, so it has to carry the layout. */}
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
            <DialogHeader>
              <DialogTitle>{isUpdate ? "编辑设置" : "创建 MCP 网关"}</DialogTitle>
              <DialogDescription>
                允许 Claude 和 ChatGPT 等应用使用您的 MCP 服务。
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
                        placeholder="mcp-gateway-1"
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
                        placeholder="支持团队的 MCP 访问权限"
                        isError={Boolean(fieldState.error)}
                      />
                      <FieldError>{fieldState.error?.message}</FieldError>
                    </FieldContent>
                  </Field>
                )}
              />
              <Controller
                control={control}
                name="publicUrl"
                render={({ field, fieldState }) => (
                  <Field>
                    <FieldLabel htmlFor="mcp-gateway-public-url">公开 URL</FieldLabel>
                    <FieldContent>
                      <Input
                        {...field}
                        id="mcp-gateway-public-url"
                        placeholder="https://mcp.acme.com"
                        autoComplete="off"
                        spellCheck={false}
                        isError={Boolean(fieldState.error)}
                      />
                      <FieldDescription>
                        仅填写地址，不含路径。应用将通过此地址加上 /mcp 进行连接。
                      </FieldDescription>
                      <FieldError>{fieldState.error?.message}</FieldError>
                    </FieldContent>
                  </Field>
                )}
              />
              {shownMcpGateway ? (
                pollIntervalField
              ) : (
                <AdvancedOptions control={control}>{pollIntervalField}</AdvancedOptions>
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
              <Button type="button" variant="ghost" isDisabled={isPending} onClick={requestDiscard}>
                取消
              </Button>
              <Button type="submit" variant="av" isPending={isPending}>
                {isUpdate ? "保存" : "创建"}
              </Button>
            </DialogFooter>
          </form>

          <AlertDialog
            open={Boolean(dataToConfirm)}
            isPending={isSaving}
            onOpenChange={(open) => {
              if (!open) setDataToConfirm(null);
            }}
          >
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>更改公共 URL？</AlertDialogTitle>
                <AlertDialogDescription>
                  这将断开通过旧 URL 连接的应用。正在运行的 MCP 网关将在下次轮询时停止为其提供服务。请将新地址指向 MCP 网关，随后成员需使用新的 MCP URL 重新连接其应用。
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel variant="outline">取消</AlertDialogCancel>
                {/* A plain button rather than AlertDialogAction, which closes before the save settles. */}
                <Button
                  variant="danger"
                  size="sm"
                  isPending={isSaving}
                  onClick={async () => {
                    if (!dataToConfirm) return;
                    setIsSaving(true);
                    await save(dataToConfirm);
                    setIsSaving(false);
                    setDataToConfirm(null);
                  }}
                >
                  更改 URL
                </Button>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </DialogContent>
      </Dialog>
      <DiscardChangesAlertDialog
        open={isDiscardDialogOpen}
        onOpenChange={setIsDiscardDialogOpen}
        onDiscard={confirmDiscard}
        title="放弃更改？"
        description="您对此 MCP 网关的更改将会丢失。"
      />
    </>
  );
};
