import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Button,
  Checkbox,
  Field,
  FieldError,
  FieldLabel,
  Input,
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  TextArea
} from "@app/components/v3";
import { useProject } from "@app/context";
import { useCreateKmipClient, useUpdateKmipClient } from "@app/hooks/api/kmip";
import { KmipPermission, TKmipClient } from "@app/hooks/api/kmip/types";

const KMIP_PERMISSIONS_OPTIONS = [
  { value: KmipPermission.Check, label: "检查" },
  { value: KmipPermission.Create, label: "创建" },
  { value: KmipPermission.Get, label: "获取" },
  { value: KmipPermission.Locate, label: "定位" },
  { value: KmipPermission.Destroy, label: "销毁" },
  { value: KmipPermission.Activate, label: "激活" },
  { value: KmipPermission.Revoke, label: "撤销" },
  { value: KmipPermission.GetAttributes, label: "获取属性" },
  { value: KmipPermission.Register, label: "注册" }
] as const;

const formSchema = z.object({
  name: z.string().trim().min(1, "名称为必填项"),
  description: z.string().max(500).optional(),
  permissions: z.object({
    [KmipPermission.Check]: z.boolean().optional(),
    [KmipPermission.Create]: z.boolean().optional(),
    [KmipPermission.Get]: z.boolean().optional(),
    [KmipPermission.Locate]: z.boolean().optional(),
    [KmipPermission.Destroy]: z.boolean().optional(),
    [KmipPermission.Activate]: z.boolean().optional(),
    [KmipPermission.GetAttributes]: z.boolean().optional(),
    [KmipPermission.Revoke]: z.boolean().optional(),
    [KmipPermission.Register]: z.boolean().optional()
  })
});

export type FormData = z.infer<typeof formSchema>;

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  kmipClient?: TKmipClient | null;
};

type FormProps = Pick<Props, "kmipClient"> & {
  onComplete: () => void;
};

const KmipClientForm = ({ onComplete, kmipClient }: FormProps) => {
  const createKmipClient = useCreateKmipClient();
  const updateKmipClient = useUpdateKmipClient();
  const { currentProject } = useProject();
  const projectId = currentProject.id;
  const isUpdate = !!kmipClient;

  const {
    control,
    handleSubmit,
    register,
    formState: { isSubmitting, errors }
  } = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: kmipClient?.name,
      description: kmipClient?.description,
      permissions: Object.fromEntries((kmipClient?.permissions || []).map((name) => [name, true]))
    }
  });

  const handleKmipClientSubmit = async ({ permissions, name, description }: FormData) => {
    const mutation = isUpdate
      ? updateKmipClient.mutateAsync({
          id: kmipClient.id,
          projectId,
          name,
          description,
          permissions: Object.entries(permissions)
            .filter(([, value]) => value)
            .map(([key]) => key as KmipPermission)
        })
      : createKmipClient.mutateAsync({
          projectId,
          name,
          description,
          permissions: Object.entries(permissions)
            .filter(([, value]) => value)
            .map(([key]) => key as KmipPermission)
        });

    await mutation;
    createNotification({
      text: `已成功 ${isUpdate ? "updated" : "added"} KMIP 客户端`,
      type: "success"
    });
    onComplete();
  };

  return (
    <form onSubmit={handleSubmit(handleKmipClientSubmit)} className="flex min-h-0 flex-1 flex-col">
      <div className="thin-scrollbar flex-1 space-y-4 overflow-y-auto p-4">
        <Field data-invalid={Boolean(errors.name)}>
          <FieldLabel htmlFor="kmip-client-name">
            名称{" "}
            <span aria-hidden className="text-danger">
              *
            </span>
          </FieldLabel>
          <Input
            id="kmip-client-name"
            autoFocus
            placeholder="我的 KMIP 客户端"
            {...register("name")}
            autoComplete="off"
            aria-required
            isError={Boolean(errors.name)}
          />
          <FieldError>{errors.name?.message}</FieldError>
        </Field>
        <Field data-invalid={Boolean(errors.description)}>
          <FieldLabel htmlFor="kmip-client-description">描述（可选）</FieldLabel>
          <TextArea
            id="kmip-client-description"
            {...register("description")}
            isError={Boolean(errors.description)}
          />
          <FieldError>{errors.description?.message}</FieldError>
        </Field>
        <Controller
          control={control}
          name="permissions"
          render={({ field: { onChange, value }, fieldState: { error } }) => {
            return (
              <Field data-invalid={Boolean(error)}>
                <span
                  id="kmip-client-permissions-label"
                  className="text-sm font-medium text-accent"
                >
                  权限
                </span>
                <div
                  role="group"
                  aria-labelledby="kmip-client-permissions-label"
                  className="grid grid-cols-1 gap-3 sm:grid-cols-2"
                >
                  {KMIP_PERMISSIONS_OPTIONS.map(({ label, value: optionValue }) => {
                    return (
                      <label
                        htmlFor={`kmip-client-${optionValue}`}
                        key={optionValue}
                        className="flex items-center gap-2 text-sm text-foreground"
                      >
                        <Checkbox
                          id={`kmip-client-${optionValue}`}
                          variant="project"
                          isChecked={value[optionValue]}
                          onCheckedChange={(state) => {
                            onChange({
                              ...value,
                              [optionValue]: state === true
                            });
                          }}
                        />
                        {label}
                      </label>
                    );
                  })}
                </div>
                <FieldError>{error?.message}</FieldError>
              </Field>
            );
          }}
        />
      </div>
      <SheetFooter className="justify-end border-t">
        <SheetClose asChild>
          <Button variant="ghost" type="button">
            取消
          </Button>
        </SheetClose>
        <Button variant="project" type="submit" isPending={isSubmitting} isDisabled={isSubmitting}>
          {isUpdate ? "更新" : "添加"} KMIP 客户端
        </Button>
      </SheetFooter>
    </form>
  );
};

export const KmipClientModal = ({ isOpen, onOpenChange, kmipClient }: Props) => {
  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{kmipClient ? "更新" : "添加"} KMIP 客户端</SheetTitle>
          <SheetDescription>
            设置客户端名称及其可执行的 KMIP 操作。
          </SheetDescription>
        </SheetHeader>
        {isOpen && (
          <KmipClientForm
            key={kmipClient?.id ?? "new"}
            onComplete={() => onOpenChange(false)}
            kmipClient={kmipClient}
          />
        )}
      </SheetContent>
    </Sheet>
  );
};
