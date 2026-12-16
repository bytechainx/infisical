import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldError,
  FieldLabel,
  Input
} from "@app/components/v3";
import { TEmailDomain, useCreateEmailDomain } from "@app/hooks/api";
import { UsePopUpState } from "@app/hooks/usePopUp";

const addDomainFormSchema = z.object({
  domain: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "域名为必填项")
    .refine((val) => val.includes(".") && !val.startsWith(".") && !val.endsWith("."), {
      message: "请提供有效的域名（例如 company.com）"
    })
});

type TAddDomainForm = z.infer<typeof addDomainFormSchema>;

type Props = {
  popUp: UsePopUpState<["addDomain"]>;
  handlePopUpClose: (popUpName: keyof UsePopUpState<["addDomain"]>) => void;
  handlePopUpToggle: (popUpName: keyof UsePopUpState<["addDomain"]>, state?: boolean) => void;
  onCreated?: (emailDomain: TEmailDomain) => void;
};

export const AddEmailDomainModal = ({
  popUp,
  handlePopUpClose,
  handlePopUpToggle,
  onCreated
}: Props) => {
  const { control, handleSubmit, reset } = useForm<TAddDomainForm>({
    resolver: zodResolver(addDomainFormSchema)
  });

  const { mutateAsync: createEmailDomain, isPending } = useCreateEmailDomain();

  const onFormSubmit = async ({ domain }: TAddDomainForm) => {
    try {
      const emailDomain = await createEmailDomain({ domain });
      createNotification({
        text: "邮箱域名已添加。请按照 DNS 验证步骤完成设置。",
        type: "success"
      });
      handlePopUpClose("addDomain");
      reset();
      onCreated?.(emailDomain);
    } catch (error) {
      createNotification({
        text: (error as Error)?.message || "添加邮箱域名失败",
        type: "error"
      });
    }
  };

  return (
    <Dialog
      open={popUp?.addDomain?.isOpen}
      onOpenChange={(isOpen) => {
        handlePopUpToggle("addDomain", isOpen);
        reset();
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>添加邮箱域名</DialogTitle>
          <DialogDescription>添加域名以通过 DNS 验证所有权。</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onFormSubmit)} className="flex flex-col gap-6">
          <Controller
            control={control}
            defaultValue=""
            name="domain"
            render={({ field, fieldState: { error } }) => (
              <Field>
                <FieldLabel htmlFor="domain">域名</FieldLabel>
                <Input id="domain" placeholder="company.com" isError={Boolean(error)} {...field} />
                <FieldError>{error?.message}</FieldError>
              </Field>
            )}
          />
          <DialogFooter>
            <Button variant="ghost" type="button" onClick={() => handlePopUpClose("addDomain")}>
              取消
            </Button>
            <Button variant="org" type="submit" isPending={isPending} isDisabled={isPending}>
              添加域名
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
