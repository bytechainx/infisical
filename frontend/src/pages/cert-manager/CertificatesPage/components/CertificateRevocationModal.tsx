import { useId } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Button,
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldError,
  FieldLabel,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@app/components/v3";
import { useProject } from "@app/context";
import { useRevokeCert } from "@app/hooks/api";
import { crlReasons } from "@app/hooks/api/certificates/constants";
import { CrlReason } from "@app/hooks/api/certificates/enums";
import { CertificateRevocationStatus } from "@app/hooks/api/certificates/types";
import { UsePopUpState } from "@app/hooks/usePopUp";

const schema = z.object({
  revocationReason: z.enum([
    CrlReason.UNSPECIFIED,
    CrlReason.KEY_COMPROMISE,
    CrlReason.CA_COMPROMISE,
    CrlReason.AFFILIATION_CHANGED,
    CrlReason.SUPERSEDED,
    CrlReason.CESSATION_OF_OPERATION,
    CrlReason.CERTIFICATE_HOLD,
    CrlReason.PRIVILEGE_WITHDRAWN,
    CrlReason.A_A_COMPROMISE
  ])
});

export type FormData = z.infer<typeof schema>;

type TRevokeCertificatePopUpData = {
  certificateId: string;
  isRevocationApprovalRequired?: boolean;
};

type Props = {
  popUp: UsePopUpState<["revokeCertificate"]>;
  handlePopUpToggle: (
    popUpName: keyof UsePopUpState<["revokeCertificate"]>,
    state?: boolean
  ) => void;
};

export const CertificateRevocationModal = ({ popUp, handlePopUpToggle }: Props) => {
  const revocationReasonId = useId();
  const { currentProject } = useProject();
  const { mutateAsync: revokeCertificate } = useRevokeCert();
  const popUpData = popUp.revokeCertificate.data as TRevokeCertificatePopUpData | undefined;
  const isRevocationApprovalRequired = Boolean(popUpData?.isRevocationApprovalRequired);

  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting }
  } = useForm<FormData>({
    resolver: zodResolver(schema)
  });

  const onFormSubmit = async ({ revocationReason }: FormData) => {
    if (!currentProject?.slug || !popUpData) return;

    const response = await revokeCertificate({
      id: popUpData.certificateId,
      revocationReason
    });

    reset();
    handlePopUpToggle("revokeCertificate", false);

    if (response.status === CertificateRevocationStatus.PendingApproval) {
      createNotification({
        text: "吊销请求已提交。在请求获得批准前，证书不会被吊销。",
        type: "success"
      });
      return;
    }

    if (response.crlWarning) {
      createNotification({
        title: "证书已吊销，但未重新生成 CRL",
        text: response.crlWarning,
        type: "warning"
      });
      return;
    }

    createNotification({
      text: "证书吊销成功",
      type: "success"
    });
  };

  return (
    <Dialog
      open={popUp?.revokeCertificate?.isOpen}
      onOpenChange={(isOpen) => {
        handlePopUpToggle("revokeCertificate", isOpen);
        reset();
      }}
    >
      <DialogContent isPending={isSubmitting}>
        <DialogHeader>
          <DialogTitle>吊销证书</DialogTitle>
          <DialogDescription>
            {isRevocationApprovalRequired
              ? "提交后将创建一个审批请求。在请求获批前，证书不会被吊销。"
              : "将此证书标记为已吊销。"}
          </DialogDescription>
        </DialogHeader>
        <form className="flex min-h-0 flex-1 flex-col gap-6" onSubmit={handleSubmit(onFormSubmit)}>
          <DialogBody>
            <fieldset disabled={isSubmitting} className="min-w-0">
              <Controller
                control={control}
                name="revocationReason"
                defaultValue={CrlReason.UNSPECIFIED}
                render={({ field: { onChange, ...field }, fieldState: { error } }) => (
                  <Field data-invalid={Boolean(error)}>
                    <FieldLabel htmlFor={revocationReasonId}>吊销原因</FieldLabel>
                    <Select
                      value={field.value}
                      name={field.name}
                      onValueChange={onChange}
                      disabled={isSubmitting}
                    >
                      <SelectTrigger
                        id={revocationReasonId}
                        ref={field.ref}
                        onBlur={field.onBlur}
                        className="w-full"
                        isError={Boolean(error)}
                      >
                        <SelectValue placeholder="选择吊销原因" />
                      </SelectTrigger>
                      <SelectContent>
                        {crlReasons.map(({ label, value }) => (
                          <SelectItem value={String(value || "")} key={label}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FieldError>{error?.message}</FieldError>
                  </Field>
                )}
              />
            </fieldset>
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                取消
              </Button>
            </DialogClose>
            <Button variant="danger" type="submit" isPending={isSubmitting}>
              {isRevocationApprovalRequired ? "请求吊销" : "撤销"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
