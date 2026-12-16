import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Button,
  Field,
  FieldContent,
  FieldError,
  FieldLabel,
  Input,
  ProviderIcon,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  TextArea
} from "@app/components/v3";
import {
  PamAccountType,
  useCreatePamAccountTemplate,
  useListPamAccountTypes
} from "@app/hooks/api/pam";
import { slugSchema } from "@app/lib/schemas";

const formSchema = z.object({
  name: slugSchema({ field: "Name" }),
  type: z.nativeEnum(PamAccountType, { required_error: "Type is required" }),
  description: z.string().max(256).optional()
});

type FormData = z.infer<typeof formSchema>;

type Props = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (templateId: string) => void;
};

export const CreateTemplateModal = ({ isOpen, onOpenChange, onCreated }: Props) => {
  const createTemplate = useCreatePamAccountTemplate();
  const { data: accountTypes = [] } = useListPamAccountTypes();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors }
  } = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      type: undefined,
      description: ""
    }
  });

  const selectedType = watch("type");

  const onSubmit = (data: FormData) => {
    createTemplate.mutate(
      { name: data.name, type: data.type, description: data.description || undefined },
      {
        onSuccess: (template) => {
          createNotification({ type: "success", text: "模板已创建" });
          reset();
          onOpenChange(false);
          onCreated?.(template.id);
        }
      }
    );
  };

  return (
    <Sheet
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) reset();
        onOpenChange(open);
      }}
    >
      <SheetContent>
        <SheetHeader>
          <SheetTitle>创建账户模板</SheetTitle>
          <SheetDescription>
            模板定义了用户连接账户时适用的规则，包括会话限制、MFA 和录制。
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="flex min-h-0 flex-1 flex-col">
          <div className="flex flex-1 flex-col gap-4 p-4">
            <Field>
              <FieldLabel htmlFor="template-name">名称</FieldLabel>
              <FieldContent>
                <Input
                  id="template-name"
                  placeholder="例如 production-postgresql"
                  isError={!!errors.name}
                  {...register("name")}
                  autoComplete="off"
                />
                <FieldError>{errors.name?.message}</FieldError>
              </FieldContent>
            </Field>

            <Field>
              <FieldLabel>类型</FieldLabel>
              <FieldContent>
                <Select
                  value={selectedType}
                  onValueChange={(val) =>
                    setValue("type", val as PamAccountType, { shouldValidate: true })
                  }
                >
                  <SelectTrigger className="w-full" isError={!!errors.type}>
                    <SelectValue placeholder="选择账户类型" />
                  </SelectTrigger>
                  <SelectContent position="popper" sideOffset={4}>
                    {accountTypes.map((meta) => (
                      <SelectItem key={meta.type} value={meta.type}>
                        <ProviderIcon
                          icon={meta.icon}
                          alt={meta.name}
                          className="mr-1.5 inline-block size-4 rounded-sm"
                        />
                        {meta.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldError>{errors.type?.message}</FieldError>
              </FieldContent>
            </Field>

            <Field>
              <FieldLabel htmlFor="template-description">描述</FieldLabel>
              <FieldContent>
                <TextArea
                  id="template-description"
                  placeholder="此模板的用途是什么？"
                  rows={3}
                  isError={!!errors.description}
                  {...register("description")}
                />
                <FieldError>{errors.description?.message}</FieldError>
              </FieldContent>
            </Field>
          </div>

          <SheetFooter className="justify-end border-t">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              取消
            </Button>
            <Button type="submit" variant="pam" isPending={createTemplate.isPending}>
              创建模板
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
};
