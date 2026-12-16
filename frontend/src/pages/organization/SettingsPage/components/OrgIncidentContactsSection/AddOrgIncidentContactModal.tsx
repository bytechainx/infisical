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
import { useOrganization } from "@app/context";
import { useAddIncidentContact } from "@app/hooks/api";
import { useFetchServerStatus } from "@app/hooks/api/serverDetails";
import { UsePopUpState } from "@app/hooks/usePopUp";

const addContactFormSchema = z.object({
  email: z.string().email().trim()
});

type TAddContactForm = z.infer<typeof addContactFormSchema>;

type Props = {
  popUp: UsePopUpState<["addContact"]>;
  handlePopUpClose: (popUpName: keyof UsePopUpState<["addContact"]>) => void;
  handlePopUpToggle: (popUpName: keyof UsePopUpState<["addContact"]>, state?: boolean) => void;
};

export const AddOrgIncidentContactModal = ({
  popUp,
  handlePopUpClose,
  handlePopUpToggle
}: Props) => {
  const { currentOrg } = useOrganization();
  const { data: serverDetails } = useFetchServerStatus();
  const { control, handleSubmit, reset } = useForm<TAddContactForm>({
    resolver: zodResolver(addContactFormSchema)
  });

  const { mutateAsync, isPending } = useAddIncidentContact();

  const onFormSubmit = async ({ email }: TAddContactForm) => {
    if (!currentOrg?.id) return;

    await mutateAsync({
      orgId: currentOrg.id,
      email
    });

    createNotification({
      text: "事件联系人添加成功",
      type: "success"
    });

    if (serverDetails?.emailConfigured) {
      handlePopUpClose("addContact");
    }

    reset();
  };

  return (
    <Dialog
      open={popUp?.addContact?.isOpen}
      onOpenChange={(isOpen) => {
        handlePopUpToggle("addContact", isOpen);
        reset();
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>添加事件联系人</DialogTitle>
          <DialogDescription>
            在极少数发生严重事件的情况下，将通知此联系人。
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onFormSubmit)} className="flex flex-col gap-6">
          <Controller
            control={control}
            defaultValue=""
            name="email"
            render={({ field, fieldState: { error } }) => (
              <Field>
                <FieldLabel htmlFor="incident-contact-email">邮箱</FieldLabel>
                <Input
                  id="incident-contact-email"
                  placeholder="contact@acme.com"
                  isError={Boolean(error)}
                  {...field}
                />
                <FieldError>{error?.message}</FieldError>
              </Field>
            )}
          />
          <DialogFooter>
            <Button variant="ghost" type="button" onClick={() => handlePopUpClose("addContact")}>
              取消
            </Button>
            <Button variant="org" type="submit" isPending={isPending} isDisabled={isPending}>
              添加事件联系人
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
