import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldError,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@app/components/v3";
import {
  CaRenewalType,
  CaSigningConfigType,
  useGetCaSigningConfig,
  useInstallCaCertificateAdcs,
  useInstallCaCertificateVenafi,
  useRenewCa
} from "@app/hooks/api/ca";
import { UsePopUpState } from "@app/hooks/usePopUp";

const caRenewalTypes = [{ label: "使用相同密钥对续订", value: CaRenewalType.EXISTING }];

const isValidDate = (dateString: string) => {
  const date = new Date(dateString);
  return !Number.isNaN(date.getTime());
};

const schema = z
  .object({
    type: z.enum([CaRenewalType.EXISTING]),
    notAfter: z.string().trim().refine(isValidDate, { message: "日期格式无效" })
  })
  .required();

export type FormData = z.infer<typeof schema>;

type Props = {
  popUp: UsePopUpState<["renewCa"]>;
  handlePopUpToggle: (popUpName: keyof UsePopUpState<["renewCa"]>, state?: boolean) => void;
};

export const CaRenewalModal = ({ popUp, handlePopUpToggle }: Props) => {
  const popUpData = popUp?.renewCa?.data as {
    caId: string;
  };

  const caId = popUpData?.caId || "";

  const { data: signingConfig } = useGetCaSigningConfig(caId, {
    enabled: !!caId
  });

  const isVenafi = signingConfig?.type === CaSigningConfigType.VENAFI;
  const isAdcs = signingConfig?.type === CaSigningConfigType.AZURE_ADCS;

  const { mutateAsync: renewCa } = useRenewCa();
  const { mutateAsync: installVenafiCert, isPending: isVenafiRenewing } =
    useInstallCaCertificateVenafi();
  const { mutateAsync: installAdcsCert, isPending: isAdcsRenewing } = useInstallCaCertificateAdcs();

  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting }
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      type: CaRenewalType.EXISTING,
      notAfter: ""
    }
  });

  const onFormSubmit = async ({ type, notAfter }: FormData) => {
    if (!popUpData.caId) return;

    try {
      await renewCa({
        caId: popUpData.caId,
        notAfter,
        type
      });

      handlePopUpToggle("renewCa", false);

      createNotification({
        text: "CA 续期成功",
        type: "success"
      });

      reset();
    } catch (err) {
      createNotification({
        text:
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          "续期 CA 失败",
        type: "error"
      });
    }
  };

  const onVenafiRenew = async () => {
    if (!caId) return;

    try {
      await installVenafiCert({
        caId
      });

      handlePopUpToggle("renewCa", false);

      createNotification({
        text: "证书续期已加入队列",
        type: "success"
      });
    } catch (err) {
      createNotification({
        text:
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          "通过 Venafi 续期 CA 证书失败",
        type: "error"
      });
    }
  };

  const onAdcsRenew = async () => {
    if (!caId) return;

    try {
      await installAdcsCert({
        caId
      });

      handlePopUpToggle("renewCa", false);

      createNotification({
        text: "证书续期已加入队列",
        type: "success"
      });
    } catch (err) {
      createNotification({
        text:
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          "通过 ADCS 续期 CA 证书失败",
        type: "error"
      });
    }
  };

  return (
    <Dialog
      open={popUp?.renewCa?.isOpen}
      onOpenChange={(isOpen) => {
        handlePopUpToggle("renewCa", isOpen);
        reset();
      }}
    >
      <DialogContent isPending={isSubmitting || isVenafiRenewing || isAdcsRenewing}>
        <DialogHeader>
          <DialogTitle>续期 CA</DialogTitle>
          {(isVenafi || isAdcs) && (
            <DialogDescription>
              {isVenafi
                ? "此 CA 已配置为使用 Venafi TLS Protect Cloud 进行签名。点击续期将向 Venafi 提交新的 CSR 并安装续期后的证书。"
                : "此 CA 已配置为使用 Azure ADCS 进行签名。点击续期将向 ADCS 提交新的 CSR 并安装续期后的证书。"}
            </DialogDescription>
          )}
        </DialogHeader>
        {isVenafi || isAdcs ? (
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost">取消</Button>
            </DialogClose>
            <Button
              variant="project"
              onClick={isVenafi ? onVenafiRenew : onAdcsRenew}
              isPending={isVenafi ? isVenafiRenewing : isAdcsRenewing}
            >
              {isVenafi ? "通过 Venafi 续订" : "通过 ADCS 续订"}
            </Button>
          </DialogFooter>
        ) : (
          <form className="flex flex-col gap-6" onSubmit={handleSubmit(onFormSubmit)}>
            <Controller
              control={control}
              name="type"
              defaultValue={CaRenewalType.EXISTING}
              render={({ field: { onChange, value }, fieldState: { error } }) => (
                <Field>
                  <FieldLabel htmlFor="ca-renewal-type">CA 续期方式</FieldLabel>
                  <Select value={value} onValueChange={onChange}>
                    <SelectTrigger id="ca-renewal-type" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      {caRenewalTypes.map(({ label, value: renewalType }) => (
                        <SelectItem value={String(renewalType || "")} key={label}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldError>{error?.message}</FieldError>
                </Field>
              )}
            />
            <Controller
              control={control}
              defaultValue=""
              name="notAfter"
              render={({ field, fieldState: { error } }) => (
                <Field>
                  <FieldLabel htmlFor="ca-renewal-not-after">
                    有效期至 <span className="text-danger">*</span>
                  </FieldLabel>
                  <Input
                    {...field}
                    id="ca-renewal-not-after"
                    placeholder="YYYY-MM-DD"
                    isError={Boolean(error)}
                  />
                  <FieldError>{error?.message}</FieldError>
                </Field>
              )}
            />
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="ghost">取消</Button>
              </DialogClose>
              <Button type="submit" variant="project" isPending={isSubmitting}>
                续期
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};
