import { useForm } from "react-hook-form";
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
  FieldContent,
  FieldError,
  FieldLabel,
  Input,
  TextArea
} from "@app/components/v3";
import { useCreatePamFolder } from "@app/hooks/api/pam";

const formSchema = z.object({
  name: z.string().min(1, "名称为必填项").max(64),
  description: z.string().max(256).optional()
});

type FormData = z.infer<typeof formSchema>;

type Props = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (folderId: string) => void;
};

export const CreateFolderModal = ({ isOpen, onOpenChange, onCreated }: Props) => {
  const createFolder = useCreatePamFolder();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors }
  } = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: "", description: "" }
  });

  const onSubmit = (data: FormData) => {
    createFolder.mutate(
      { name: data.name, description: data.description || undefined },
      {
        onSuccess: (folder) => {
          createNotification({ type: "success", text: "文件夹已创建" });
          reset();
          onCreated?.(folder.id);
          onOpenChange(false);
        }
      }
    );
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) reset();
        onOpenChange(open);
      }}
    >
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>添加文件夹</DialogTitle>
          <DialogDescription>
            按需要访问账户的对象对其进行分组。可按团队、部门、应用程序或环境组织。
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <Field>
            <FieldLabel htmlFor="folder-name">名称</FieldLabel>
            <FieldContent>
              <Input
                id="folder-name"
                placeholder="例如 backend-team, checkout-service"
                isError={!!errors.name}
                {...register("name")}
                autoComplete="off"
              />
              <FieldError>{errors.name?.message}</FieldError>
            </FieldContent>
          </Field>

          <Field>
            <FieldLabel htmlFor="folder-description">描述</FieldLabel>
            <FieldContent>
              <TextArea
                id="folder-description"
                placeholder="谁需要访问权限，以及这将包含哪些账户？"
                rows={3}
                isError={!!errors.description}
                {...register("description")}
              />
              <FieldError>{errors.description?.message}</FieldError>
            </FieldContent>
          </Field>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              取消
            </Button>
            <Button type="submit" variant="pam" isPending={createFolder.isPending}>
              添加文件夹
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
