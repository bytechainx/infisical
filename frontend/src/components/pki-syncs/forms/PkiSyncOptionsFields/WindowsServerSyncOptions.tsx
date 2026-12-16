import { Controller, useFieldArray, useFormContext } from "react-hook-form";
import { Info, Plus, Trash2 } from "lucide-react";

import {
  Button,
  Field,
  FieldError,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { WindowsFileAccess } from "@app/hooks/api/pkiSyncs";

import { TPkiSyncForm } from "../schemas/pki-sync-schema";
import { ServerExportFormatFields } from "./ServerExportFormatFields";

type Props = {
  isUpdate?: boolean;
};

export const WindowsServerSyncOptions = ({ isUpdate }: Props) => {
  const { control } = useFormContext<TPkiSyncForm>();
  const {
    fields: accessRuleFields,
    append: appendAccessRule,
    remove: removeAccessRule
  } = useFieldArray({ control, name: "syncOptions.fileAccessRules" as never });

  return (
    <>
      <ServerExportFormatFields isUpdate={isUpdate} />
      <Field className="mb-4">
        <FieldLabel>
          文件权限 <span className="text-muted">（可选）</span>
          <Tooltip>
            <TooltipTrigger asChild>
              <Info />
            </TooltipTrigger>
            <TooltipContent className="max-w-sm">
              授予 Windows 用户或组对所交付文件的访问权限（例如，限制谁可以读取私钥）。规则将叠加在目标文件夹的继承权限之上。
            </TooltipContent>
          </Tooltip>
        </FieldLabel>
        <div className="flex flex-col gap-2">
          {accessRuleFields.map((ruleField, index) => (
            <div key={ruleField.id} className="flex items-start gap-2">
              <Controller
                control={control}
                name={`syncOptions.fileAccessRules.${index}.identity` as never}
                render={({ field, fieldState: { error } }) => (
                  <Field className="mb-0 flex-1">
                    <Input
                      {...field}
                      value={(field.value as string) ?? ""}
                      placeholder="DOMAIN\svc-account"
                      isError={Boolean(error)}
                    />
                    <FieldError errors={[error]} />
                  </Field>
                )}
              />
              <Controller
                control={control}
                name={`syncOptions.fileAccessRules.${index}.access` as never}
                render={({ field: { value, onChange }, fieldState: { error } }) => (
                  <Field className="mb-0 w-40">
                    <Select
                      value={(value as WindowsFileAccess) ?? WindowsFileAccess.Read}
                      onValueChange={onChange}
                    >
                      <SelectTrigger className="w-full" isError={Boolean(error)}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent position="popper">
                        <SelectItem value={WindowsFileAccess.Read}>读取</SelectItem>
                        <SelectItem value={WindowsFileAccess.Modify}>修改</SelectItem>
                        <SelectItem value={WindowsFileAccess.FullControl}>完全控制</SelectItem>
                      </SelectContent>
                    </Select>
                    <FieldError errors={[error]} />
                  </Field>
                )}
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="移除权限规则"
                className="mt-1"
                onClick={() => removeAccessRule(index)}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          ))}
          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => appendAccessRule({ identity: "", access: WindowsFileAccess.Read })}
            >
              <Plus className="size-4" /> 添加权限
            </Button>
          </div>
        </div>
      </Field>
    </>
  );
};
