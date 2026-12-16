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
  useInstallCaCertificateVenafi,
  useUpdateCaSigningConfig
} from "@app/hooks/api";
import { useListAvailableAppConnections } from "@app/hooks/api/appConnections";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import {
  useVenafiConnectionListApplications,
  useVenafiConnectionListIssuingTemplates
} from "@app/hooks/api/appConnections/venafi";
import { UsePopUpState } from "@app/hooks/usePopUp";

import { PathLengthDescription, PathLengthSelect, useLockedPathLength } from "./PathLengthSelect";

const schema = z.object({
  appConnectionId: z.string().min(1, "应用连接为必填项"),
  applicationId: z.string().min(1, "应用为必填项"),
  issuingTemplateId: z.string().min(1, "签发模板为必填项"),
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

export const VenafiCaInstallForm = ({ caId, handlePopUpToggle }: Props) => {
  const { currentProject } = useProject();

  const { data: availableVenafiConnections, isPending: isVenafiPending } =
    useListAvailableAppConnections(AppConnection.Venafi, currentProject.id);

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

  const connectionCreation = useConnectionCreation(AppConnection.Venafi, (connection) => {
    setValue("appConnectionId", connection.id, { shouldValidate: true });
    setValue("applicationId", "");
    setValue("issuingTemplateId", "");
  });

  const selectedConnectionId = watch("appConnectionId");
  const selectedApplicationId = watch("applicationId");

  const { data: applications = [], isPending: isApplicationsLoading } =
    useVenafiConnectionListApplications(selectedConnectionId ?? "", {
      enabled: !!selectedConnectionId
    });

  const { data: issuingTemplates = [], isPending: isTemplatesLoading } =
    useVenafiConnectionListIssuingTemplates(
      selectedConnectionId ?? "",
      selectedApplicationId ?? "",
      {
        enabled: !!selectedConnectionId && !!selectedApplicationId
      }
    );

  const { data: existingSigningConfig } = useGetCaSigningConfig(caId, { enabled: !!caId });
  const lockedPathLength = useLockedPathLength(caId);

  useEffect(() => {
    if (lockedPathLength !== undefined) setValue("maxPathLength", String(lockedPathLength));
  }, [lockedPathLength]);
  const { mutateAsync: createSigningConfig } = useCreateCaSigningConfig();
  const { mutateAsync: updateSigningConfig } = useUpdateCaSigningConfig();
  const { mutateAsync: installVenafiCert } = useInstallCaCertificateVenafi();

  const onFormSubmit = async ({
    appConnectionId,
    applicationId,
    issuingTemplateId,
    validityPeriod,
    maxPathLength
  }: FormData) => {
    if (!caId) return;

    try {
      const signingConfigPayload = {
        applicationId,
        issuingTemplateId,
        ...(typeof validityPeriod === "number" && { validityPeriod })
      };

      if (existingSigningConfig?.type === CaSigningConfigType.VENAFI) {
        await updateSigningConfig({
          caId,
          appConnectionId,
          destinationConfig: signingConfigPayload
        });
      } else {
        await createSigningConfig({
          caId,
          type: CaSigningConfigType.VENAFI,
          appConnectionId,
          destinationConfig: signingConfigPayload
        });
      }

      await installVenafiCert({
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
          "通过 Venafi 安装证书失败",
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
                Venafi 连接 <span className="text-danger">*</span>
              </FieldLabel>
              <Combobox
                isError={Boolean(error)}
                modal
                isClearable={false}
                isLoading={isVenafiPending}
                value={(availableVenafiConnections || []).find((conn) => conn.id === value) ?? null}
                onValueChange={(option) => {
                  onChange(option.id);
                  setValue("applicationId", "");
                  setValue("issuingTemplateId", "");
                }}
                options={availableVenafiConnections || []}
                placeholder="选择 Venafi 连接..."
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
          name="applicationId"
          render={({ field: { onChange, value }, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel>
                应用 <span className="text-danger">*</span>
              </FieldLabel>
              <Combobox
                isError={Boolean(error)}
                isLoading={isApplicationsLoading && !!selectedConnectionId}
                isDisabled={!selectedConnectionId}
                modal
                isClearable={false}
                value={applications.find((app) => app.id === value) ?? null}
                onValueChange={(option) => {
                  onChange(option.id);
                  setValue("issuingTemplateId", "");
                }}
                options={applications}
                placeholder={
                  selectedConnectionId ? "选择一个应用..." : "请先选择一个连接"
                }
                getOptionLabel={(option) => option.name}
                getOptionValue={(option) => option.id}
              />
              <FieldError errors={[error]} />
            </Field>
          )}
        />
        <Controller
          control={control}
          name="issuingTemplateId"
          render={({ field: { onChange, value }, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel>
                签发模板 <span className="text-danger">*</span>
              </FieldLabel>
              <Combobox
                isError={Boolean(error)}
                isLoading={isTemplatesLoading && !!selectedApplicationId}
                isDisabled={!selectedApplicationId}
                modal
                isClearable={false}
                value={issuingTemplates.find((tmpl) => tmpl.id === value) ?? null}
                onValueChange={(option) => onChange(option.id)}
                options={issuingTemplates}
                placeholder={
                  selectedApplicationId
                    ? "选择签发模板..."
                    : "请先选择一个应用"
                }
                getOptionLabel={(option) => option.name}
                getOptionValue={(option) => option.id}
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
