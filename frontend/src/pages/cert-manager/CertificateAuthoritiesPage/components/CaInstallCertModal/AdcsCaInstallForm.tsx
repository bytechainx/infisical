import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { useConnectionCreation } from "@app/components/app-connections/useConnectionCreation";
import { createNotification } from "@app/components/notifications";
import {
  Button,
  Combobox,
  DialogBody,
  DialogClose,
  DialogFooter,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input
} from "@app/components/v3";
import { useProject } from "@app/context";
import {
  CaSigningConfigType,
  useCreateCaSigningConfig,
  useGetCaSigningConfig,
  useInstallCaCertificateAdcs,
  useUpdateCaSigningConfig
} from "@app/hooks/api";
import { useListAvailableAppConnections } from "@app/hooks/api/appConnections";
import { useAzureAdcsConnectionListTemplates } from "@app/hooks/api/appConnections/azure-adcs";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { UsePopUpState } from "@app/hooks/usePopUp";

import { PathLengthDescription, PathLengthSelect, useLockedPathLength } from "./PathLengthSelect";

const schema = z.object({
  appConnectionId: z.string().min(1, "应用连接为必填项"),
  template: z.string().min(1, "证书模板为必填项"),
  validityPeriod: z.coerce
    .number()
    .int()
    .min(1, "必须至少为 1 天")
    .optional()
    .or(z.literal("")),
  maxPathLength: z.string()
});

type FormData = z.infer<typeof schema>;

type Props = {
  caId: string;
  handlePopUpToggle: (popUpName: keyof UsePopUpState<["installCaCert"]>, state?: boolean) => void;
};

export const AdcsCaInstallForm = ({ caId, handlePopUpToggle }: Props) => {
  const { currentProject } = useProject();

  const { data: availableAdcsConnections, isPending: isAdcsPending } =
    useListAvailableAppConnections(AppConnection.AzureADCS, currentProject.id);

  const {
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { isSubmitting }
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      maxPathLength: "-1"
    }
  });

  const connectionCreation = useConnectionCreation(AppConnection.AzureADCS, (connection) => {
    setValue("appConnectionId", connection.id, { shouldValidate: true });
  });

  const selectedConnectionId = watch("appConnectionId");

  const { data: templates = [], isPending: isTemplatesLoading } =
    useAzureAdcsConnectionListTemplates(selectedConnectionId ?? "", {
      enabled: !!selectedConnectionId
    });

  const { data: existingSigningConfig } = useGetCaSigningConfig(caId, { enabled: !!caId });
  const lockedPathLength = useLockedPathLength(caId);

  useEffect(() => {
    if (lockedPathLength !== undefined) setValue("maxPathLength", String(lockedPathLength));
  }, [lockedPathLength]);
  const { mutateAsync: createSigningConfig } = useCreateCaSigningConfig();
  const { mutateAsync: updateSigningConfig } = useUpdateCaSigningConfig();
  const { mutateAsync: installAdcsCert } = useInstallCaCertificateAdcs();

  const onFormSubmit = async ({
    appConnectionId,
    template,
    validityPeriod,
    maxPathLength
  }: FormData) => {
    if (!caId) return;

    try {
      const destinationConfig = {
        template,
        ...(typeof validityPeriod === "number" && { validityPeriod })
      };

      if (existingSigningConfig?.type === CaSigningConfigType.AZURE_ADCS) {
        await updateSigningConfig({
          caId,
          appConnectionId,
          destinationConfig
        });
      } else {
        await createSigningConfig({
          caId,
          type: CaSigningConfigType.AZURE_ADCS,
          appConnectionId,
          destinationConfig
        });
      }

      await installAdcsCert({
        caId,
        maxPathLength: Number(maxPathLength)
      });

      reset();
      handlePopUpToggle("installCaCert", false);
      createNotification({
        text: "证书安装已加入队列",
        type: "success"
      });
    } catch (err) {
      createNotification({
        text:
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          "通过 Azure AD CS 安装证书失败",
        type: "error"
      });
    }
  };

  return (
    <form className="contents" onSubmit={handleSubmit(onFormSubmit)}>
      <DialogBody>
        <Controller
          control={control}
          name="appConnectionId"
          render={({ field: { onChange, value }, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel>
                Azure AD CS 连接 <span className="text-danger">*</span>
              </FieldLabel>
              <Combobox
                isError={Boolean(error)}
                modal
                isClearable={false}
                isLoading={isAdcsPending}
                value={(availableAdcsConnections || []).find((conn) => conn.id === value) ?? null}
                onValueChange={(option) => {
                  onChange(option.id);
                }}
                options={availableAdcsConnections || []}
                placeholder="选择 Azure AD CS 连接..."
                getOptionLabel={(option) => option.name}
                getOptionValue={(option) => option.id}
                creation={connectionCreation}
              />
              <FieldError errors={[error]} />
            </Field>
          )}
        />
        <Controller
          control={control}
          name="template"
          render={({ field: { onChange, value }, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel>
                证书模板 <span className="text-danger">*</span>
              </FieldLabel>
              <Combobox
                isError={Boolean(error)}
                isLoading={isTemplatesLoading && !!selectedConnectionId}
                isDisabled={!selectedConnectionId}
                modal
                isClearable={false}
                value={templates.find((t) => t === value) ? { label: value, value } : null}
                onValueChange={(option) => onChange(option.value)}
                options={templates.map((t) => ({ label: t, value: t }))}
                placeholder={
                  selectedConnectionId ? "选择模板..." : "请先选择一个连接"
                }
                getOptionLabel={(option) => option.label}
                getOptionValue={(option) => option.value}
              />
              <FieldError errors={[error]} />
            </Field>
          )}
        />
        <Controller
          control={control}
          name="validityPeriod"
          render={({ field, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel>有效期（天）</FieldLabel>
              <Input {...field} isError={Boolean(error)} type="number" placeholder="365" />
              <FieldDescription>证书有效天数</FieldDescription>
              <FieldError errors={[error]} />
            </Field>
          )}
        />
        <Controller
          control={control}
          name="maxPathLength"
          render={({ field: { onChange, ...field }, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel>路径长度</FieldLabel>
              <PathLengthSelect
                value={field.value}
                onChange={onChange}
                lockedPathLength={lockedPathLength}
                isError={Boolean(error)}
              />
              <PathLengthDescription isLocked={lockedPathLength !== undefined} />
              <FieldError errors={[error]} />
            </Field>
          )}
        />
      </DialogBody>
      <DialogFooter>
        <DialogClose asChild>
          <Button variant="ghost" type="button">
            取消
          </Button>
        </DialogClose>
        <Button variant="neutral" type="submit" isPending={isSubmitting}>
          安装
        </Button>
      </DialogFooter>
    </form>
  );
};
