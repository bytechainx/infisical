import { type JSX, KeyboardEvent, useRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import {
  Button,
  DialogClose,
  DialogFooter,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  TextArea
} from "@app/components/v3";

type Props = {
  onCreateFolder?: (folderName: string, description: string | null) => Promise<void>;
  onUpdateFolder?: (
    folderName: string,
    description: string | null,
    oldFolderName?: string,
    oldFolderDescription?: string
  ) => Promise<void>;
  isEdit?: boolean;
  defaultFolderName?: string;
  defaultDescription?: string;
  showDescriptionOverwriteWarning?: boolean;
};

const descriptionOverwriteWarningMessage =
  "Warning: Any changes made here will overwrite any custom edits in individual environment folders.";

const formSchema = z.object({
  name: z
    .string()
    .trim()
    .max(255, "名称不能超过 255 个字符")
    .regex(/^[a-zA-Z0-9-_]+$/, "名称只能包含字母、数字、短横线和下划线"),
  description: z.string().optional()
});
type TFormData = z.infer<typeof formSchema>;

export const FolderForm = ({
  isEdit,
  defaultFolderName,
  defaultDescription,
  onCreateFolder,
  onUpdateFolder,
  showDescriptionOverwriteWarning = false
}: Props): JSX.Element => {
  const {
    control,
    reset,
    formState: { isSubmitting },
    handleSubmit
  } = useForm<TFormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: defaultFolderName,
      description: defaultDescription || ""
    }
  });

  const descriptionRef = useRef<HTMLTextAreaElement>(null);

  const handleInput = () => {
    const textarea = descriptionRef.current;
    if (textarea) {
      const lines = textarea.value.split("\n");
      const maxDescriptionLines = 10;

      if (lines.length > maxDescriptionLines) {
        textarea.value = lines.slice(0, maxDescriptionLines).join("\n");
      }
    }
  };

  const onSubmit = async ({ name, description }: TFormData) => {
    const descriptionShaped = description && description.trim() !== "" ? description : null;

    if (isEdit) {
      await onUpdateFolder?.(name, descriptionShaped, defaultFolderName, defaultDescription);
    } else {
      await onCreateFolder?.(name, descriptionShaped);
    }
    reset();
  };

  const submitForm = handleSubmit(onSubmit);

  const handleFormKeyDown = (e: KeyboardEvent<HTMLFormElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !isSubmitting) {
      e.preventDefault();
      submitForm();
    }
  };

  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <form className="min-w-0" onSubmit={submitForm} onKeyDown={handleFormKeyDown}>
      <Controller
        control={control}
        name="name"
        defaultValue=""
        render={({ field, fieldState: { error } }) => (
          <Field>
            <FieldLabel>名称</FieldLabel>
            <FieldContent>
              <Input
                {...field}
                placeholder="输入文件夹名称"
                autoComplete="off"
                name="folder-name"
              />
            </FieldContent>
            {error && <FieldError>{error.message}</FieldError>}
          </Field>
        )}
      />
      <Controller
        control={control}
        name="description"
        defaultValue=""
        render={({ field, fieldState: { error } }) => (
          <Field className="mt-4">
            <FieldLabel>描述</FieldLabel>
            <FieldContent>
              <TextArea
                placeholder="文件夹描述"
                {...field}
                rows={3}
                ref={descriptionRef}
                onInput={handleInput}
                className="thin-scrollbar resize-none!"
                maxLength={255}
              />
            </FieldContent>
            {!error && showDescriptionOverwriteWarning && (
              <FieldDescription>{descriptionOverwriteWarningMessage}</FieldDescription>
            )}
            {error && <FieldError>{error.message}</FieldError>}
          </Field>
        )}
      />
      <DialogFooter className="mt-4">
        <DialogClose asChild>
          <Button variant="ghost">取消</Button>
        </DialogClose>
        <Button type="submit" variant="project" isPending={isSubmitting} isDisabled={isSubmitting}>
          {isEdit ? "更新" : "添加"} 文件夹
        </Button>
      </DialogFooter>
    </form>
  );
};
