import { Controller, useFieldArray, useFormContext, useWatch } from "react-hook-form";
import { Info, Plus, Trash2 } from "lucide-react";

import {
  Alert,
  AlertDescription,
  Button,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";

import {
  isSavedRowRemoved,
  privateKeyAccountKey,
  REMOVED_KEY_ACCOUNT_NOTICE
} from "../pki-sync-saved-rows";
import { TPkiSyncForm } from "../schemas/pki-sync-schema";
import {
  EMPTY_PRIVATE_KEY_ACCESS_ROW,
  MAX_PRIVATE_KEY_ACCESS_ACCOUNTS
} from "../schemas/windows-certificate-store-pki-sync-destination-schema";
import { SyncSwitchField } from "./SyncSwitchField";

export const WindowsCertificateStoreSyncOptions = () => {
  const { control, formState } = useFormContext<TPkiSyncForm>();
  const { fields, append, remove } = useFieldArray({
    control,
    name: "syncOptions.privateKeyAccess" as never
  });
  const accounts = useWatch({
    control,
    name: "syncOptions.privateKeyAccess" as never
  }) as { identity?: string }[] | undefined;
  const isSavedAccountRemoved = isSavedRowRemoved(
    (
      formState.defaultValues?.syncOptions as
        | { privateKeyAccess?: { identity?: string }[] }
        | undefined
    )?.privateKeyAccess,
    accounts,
    privateKeyAccountKey
  );

  return (
    <>
      <SyncSwitchField
        name={"syncOptions.allowPrivateKeyExport" as never}
        id="allow-private-key-export"
        label="允许导出私钥"
        description="禁用时，私钥将以不可导出方式导入，因此无法从证书存储区复制到服务器外部。更改将从同步安装的下一张证书开始生效。"
      />
      <Field className="mb-4">
        <FieldLabel>
          私钥访问权限 <span className="text-muted">（可选）</span>
          <Tooltip>
            <TooltipTrigger asChild>
              <Info />
            </TooltipTrigger>
            <TooltipContent className="max-w-sm">
              被授予私钥读取权限的 Windows 用户或用户组，例如服务或 IIS 应用程序池运行所用的账户。续期时会生成新密钥，因此每次同步都会重新授予访问权限。
            </TooltipContent>
          </Tooltip>
        </FieldLabel>
        <div className="flex flex-col gap-2">
          {fields.map((ruleField, index) => (
            <div key={ruleField.id} className="flex items-start gap-2">
              <Controller
                control={control}
                name={`syncOptions.privateKeyAccess.${index}.identity` as never}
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
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="移除账户"
                className="mt-1"
                onClick={() => remove(index)}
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
              isDisabled={fields.length >= MAX_PRIVATE_KEY_ACCESS_ACCOUNTS}
              onClick={() => append(EMPTY_PRIVATE_KEY_ACCESS_ROW)}
            >
              <Plus className="size-4" /> 添加账户
            </Button>
          </div>
          <FieldDescription>最多 {MAX_PRIVATE_KEY_ACCESS_ACCOUNTS} 个账户。</FieldDescription>
          {isSavedAccountRemoved && (
            <Alert variant="info">
              <Info />
              <AlertDescription>{REMOVED_KEY_ACCOUNT_NOTICE}</AlertDescription>
            </Alert>
          )}
        </div>
      </Field>
    </>
  );
};
