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
  Input
} from "@app/components/v3";
import { useProject } from "@app/context";
import { useCreateWsTag } from "@app/hooks/api";
import { UsePopUpState } from "@app/hooks/usePopUp";
import { slugSchema } from "@app/lib/schemas";

const schema = z.object({
  slug: slugSchema({ min: 1, field: "Tag Slug" })
});

export type FormData = z.infer<typeof schema>;

type Props = {
  popUp: UsePopUpState<["CreateSecretTag", "deleteTagConfirmation"]>;
  handlePopUpClose: (
    popUpName: keyof UsePopUpState<["CreateSecretTag", "deleteTagConfirmation"]>
  ) => void;
  handlePopUpToggle: (
    popUpName: keyof UsePopUpState<["CreateSecretTag", "deleteTagConfirmation"]>,
    state?: boolean
  ) => void;
};

export const AddSecretTagModal = ({ popUp, handlePopUpClose, handlePopUpToggle }: Props) => {
  const { currentProject } = useProject();
  const createWsTag = useCreateWsTag();
  const {
    control,
    reset,
    handleSubmit,
    formState: { isSubmitting }
  } = useForm<FormData>({
    resolver: zodResolver(schema)
  });

  const onFormSubmit = async ({ slug }: FormData) => {
    if (!currentProject?.id) return;

    await createWsTag.mutateAsync({
      projectId: currentProject?.id,
      tagSlug: slug,
      tagColor: ""
    });

    handlePopUpClose("CreateSecretTag");

    createNotification({
      text: "标签创建成功",
      type: "success"
    });
    reset();
  };

  return (
    <Dialog
      open={popUp?.CreateSecretTag?.isOpen}
      onOpenChange={(open) => {
        handlePopUpToggle("CreateSecretTag", open);
        if (!open) reset();
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>为以下对象添加标签： {currentProject?.name ?? ""}</DialogTitle>
          <DialogDescription>
            标签标识只能包含小写字母、数字和连字符。
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onFormSubmit)} className="flex flex-col gap-6">
          <Controller
            control={control}
            name="slug"
            defaultValue=""
            render={({ field, fieldState: { error } }) => (
              <Field>
                <FieldLabel htmlFor="tagSlug">标签 Slug</FieldLabel>
                <Input
                  id="tagSlug"
                  placeholder="输入您的标签 Slug"
                  isError={Boolean(error)}
                  {...field}
                />
                <FieldError>{error?.message}</FieldError>
              </Field>
            )}
          />
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost" type="button">
                取消
              </Button>
            </DialogClose>
            <Button
              type="submit"
              variant="project"
              isPending={isSubmitting}
              isDisabled={isSubmitting}
            >
              创建
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
