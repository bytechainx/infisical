import { useCallback, useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import {
  Button,
  DiscardChangesAlertDialog,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  Label,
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
  TextArea,
  Toggle
} from "@app/components/v3";
import { useProject } from "@app/context";
import { useDiscardChangesGuard } from "@app/hooks";
import {
  infraManagerActions,
  InfraVariableCategory,
  TInfraVariable,
  INFRA_UNMARK_SENSITIVE_ERROR,
  infraVariableKeyError
} from "@app/hooks/api/infraManager";

import { runInfraAction } from "../../components/runInfraAction";

const schema = z.object({
  key: z.string().trim().min(1, "输入键"),
  category: z.nativeEnum(InfraVariableCategory),
  value: z.string(),
  sensitive: z.boolean(),
  hcl: z.boolean(),
  description: z.string().trim().max(200)
});
type TForm = z.infer<typeof schema>;

const CATEGORY_LABELS: Record<InfraVariableCategory, string> = {
  [InfraVariableCategory.Terraform]: "Terraform variable",
  [InfraVariableCategory.Environment]: "Environment variable"
};

const formOf = (variable: TInfraVariable | null, category: InfraVariableCategory): TForm => ({
  key: variable?.key ?? "",
  category: variable?.category ?? category,
  value: variable?.value ?? "",
  sensitive: variable?.sensitive ?? false,
  hcl: variable?.hcl ?? false,
  description: variable?.description ?? ""
});

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  variable: TInfraVariable | null;
  defaultCategory: InfraVariableCategory;
  canManageEnvironment: boolean;
};

const VariableForm = ({
  onOpenChange,
  variable,
  defaultCategory,
  canManageEnvironment,
  onRequestClose,
  onBlockingChange
}: Omit<Props, "isOpen"> & {
  onRequestClose: () => void;
  onBlockingChange: (state: { isDirty: boolean; isSubmitting: boolean }) => void;
}) => {
  const { projectId } = useProject();
  const {
    control,
    handleSubmit,
    setError,
    formState: { isDirty, isSubmitting }
  } = useForm<TForm>({
    resolver: zodResolver(schema),
    defaultValues: formOf(variable, defaultCategory)
  });
  useEffect(() => {
    onBlockingChange({ isDirty, isSubmitting });
  }, [isDirty, isSubmitting, onBlockingChange]);
  const category = useWatch({ control, name: "category" });

  const onSubmit = async (data: TForm) => {
    const keyError = infraVariableKeyError(data.category, data.key);
    if (keyError) {
      setError("key", { message: keyError });
      return;
    }
    if (variable?.sensitive && !data.sensitive && data.value === "") {
      setError("value", { message: INFRA_UNMARK_SENSITIVE_ERROR });
      return;
    }
    const isSaved = await runInfraAction(
      infraManagerActions.upsertVariable(projectId, {
        id: variable?.id,
        key: data.key,
        category: data.category,
        value: data.value,
        sensitive: data.sensitive,
        hcl: data.category === InfraVariableCategory.Terraform && data.hcl,
        description: data.description
      }),
      `Variable "${data.key}" ${variable ? "updated" : "added"}`,
      "Couldn't save the variable"
    );
    if (isSaved) onOpenChange(false);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex min-h-0 flex-1 flex-col">
      <SheetHeader>
        <SheetTitle>{variable ? "编辑变量" : "添加变量"}</SheetTitle>
        <SheetDescription>
          变量将传递给此项目中的每次 plan 和 apply。
        </SheetDescription>
      </SheetHeader>
      <div className="flex min-h-0 thin-scrollbar flex-1 flex-col gap-5 overflow-y-auto p-4">
        <Controller
          control={control}
          name="category"
          render={({ field }) => (
            <Field>
              <FieldLabel htmlFor="infra-variable-category">类型</FieldLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id="infra-variable-category" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  {Object.values(InfraVariableCategory).map((value) => (
                    <SelectItem
                      key={value}
                      value={value}
                      disabled={
                        value === InfraVariableCategory.Environment && !canManageEnvironment
                      }
                    >
                      {CATEGORY_LABELS[value]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {!canManageEnvironment && (
                <FieldDescription>您的角色无法设置环境变量。</FieldDescription>
              )}
            </Field>
          )}
        />
        <Controller
          control={control}
          name="key"
          render={({ field, fieldState }) => (
            <Field>
              <FieldLabel htmlFor="infra-variable-key">密钥</FieldLabel>
              <FieldContent>
                <Input
                  {...field}
                  id="infra-variable-key"
                  placeholder={
                    category === InfraVariableCategory.Terraform ? "instance_type" : "AWS_REGION"
                  }
                  autoComplete="off"
                  spellCheck={false}
                  isError={Boolean(fieldState.error)}
                />
                <FieldError>{fieldState.error?.message}</FieldError>
              </FieldContent>
            </Field>
          )}
        />
        <Controller
          control={control}
          name="value"
          render={({ field, fieldState }) => (
            <Field>
              <FieldLabel htmlFor="infra-variable-value">值</FieldLabel>
              <FieldContent>
                <TextArea {...field} id="infra-variable-value" rows={3} spellCheck={false} />
                <FieldError>{fieldState.error?.message}</FieldError>
              </FieldContent>
            </Field>
          )}
        />
        <Controller
          control={control}
          name="sensitive"
          render={({ field }) => (
            <Field orientation="horizontal">
              <FieldContent>
                <Label htmlFor="infra-variable-sensitive">敏感</Label>
                <FieldDescription>
                  在控制台中隐藏，并在运行日志中脱敏。
                </FieldDescription>
              </FieldContent>
              <Toggle
                id="infra-variable-sensitive"
                variant="project"
                checked={field.value}
                onCheckedChange={field.onChange}
              />
            </Field>
          )}
        />
        {category === InfraVariableCategory.Terraform && (
          <Controller
            control={control}
            name="hcl"
            render={({ field }) => (
              <Field orientation="horizontal">
                <FieldContent>
                  <Label htmlFor="infra-variable-hcl">HCL</Label>
                  <FieldDescription>
                    将值解析为 HCL，适用于数字、列表和映射。
                  </FieldDescription>
                </FieldContent>
                <Toggle
                  id="infra-variable-hcl"
                  variant="project"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              </Field>
            )}
          />
        )}
        <Controller
          control={control}
          name="description"
          render={({ field }) => (
            <Field>
              <FieldLabel htmlFor="infra-variable-description">描述（可选）</FieldLabel>
              <FieldContent>
                <Input {...field} id="infra-variable-description" autoComplete="off" />
              </FieldContent>
            </Field>
          )}
        />
      </div>
      <SheetFooter className="justify-end border-t">
        <Button type="button" variant="ghost" onClick={onRequestClose} isDisabled={isSubmitting}>
          取消
        </Button>
        <Button type="submit" variant="project" isPending={isSubmitting}>
          {variable ? "保存" : "添加变量"}
        </Button>
      </SheetFooter>
    </form>
  );
};

export const VariableSheet = ({
  isOpen,
  onOpenChange,
  variable,
  defaultCategory,
  canManageEnvironment
}: Props) => {
  const [blocking, setBlocking] = useState({ isDirty: false, isSubmitting: false });
  const close = useCallback(() => {
    setBlocking({ isDirty: false, isSubmitting: false });
    onOpenChange(false);
  }, [onOpenChange]);
  const { confirmDiscard, isDiscardDialogOpen, requestDiscard, setIsDiscardDialogOpen } =
    useDiscardChangesGuard({ isDirty: blocking.isDirty, onDiscard: close });
  const requestClose = () => {
    if (!blocking.isSubmitting) requestDiscard();
  };

  return (
    <>
      <Sheet open={isOpen} onOpenChange={(open) => (open ? onOpenChange(true) : requestClose())}>
        <SheetContent>
          {isOpen && (
            <VariableForm
              key={variable?.id ?? "new"}
              onOpenChange={(open) => (open ? onOpenChange(true) : close())}
              variable={variable}
              defaultCategory={defaultCategory}
              canManageEnvironment={canManageEnvironment}
              onRequestClose={requestClose}
              onBlockingChange={setBlocking}
            />
          )}
        </SheetContent>
      </Sheet>
      <DiscardChangesAlertDialog
        open={isDiscardDialogOpen}
        onOpenChange={setIsDiscardDialogOpen}
        onDiscard={confirmDiscard}
        title="放弃此变量？"
        description="您对此变量所做的更改将会丢失。"
      />
    </>
  );
};
