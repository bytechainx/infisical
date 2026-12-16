import { Controller, useFieldArray, useFormContext, useWatch } from "react-hook-form";
import { Plus, Trash2 } from "lucide-react";

import {
  Button,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  IconButton,
  Input,
  Label,
  Toggle
} from "@app/components/v3";
import { PkiSync } from "@app/hooks/api/pkiSyncs";

import { TPkiSyncForm } from "../schemas/pki-sync-schema";
import { PreserveItemOnRenewalField } from "./PreserveItemOnRenewalField";

type TGcpForm = TPkiSyncForm & { destination: PkiSync.GcpCertificateManager };

const GcpLabelsEditor = () => {
  const { control } = useFormContext<TGcpForm>();
  const labelFields = useFieldArray({ control, name: "syncOptions.labels" });

  return (
    <div className="mt-3 flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        {labelFields.fields.map(({ id }, i) => (
          <div key={id} className="grid grid-cols-12 items-end gap-2">
            <div className="col-span-5">
              {i === 0 && <p className="mb-1 text-xs text-muted">密钥</p>}
              <Controller
                control={control}
                name={`syncOptions.labels.${i}.key`}
                render={({ field, fieldState: { error } }) => (
                  <>
                    <Input {...field} isError={Boolean(error)} className="h-8" />
                    <FieldError errors={[error]} />
                  </>
                )}
              />
            </div>
            <div className="col-span-6">
              {i === 0 && <p className="mb-1 text-xs text-muted">值（可选）</p>}
              <Controller
                control={control}
                name={`syncOptions.labels.${i}.value`}
                render={({ field, fieldState: { error } }) => (
                  <>
                    <Input {...field} isError={Boolean(error)} className="h-8" />
                    <FieldError errors={[error]} />
                  </>
                )}
              />
            </div>
            <div className="col-span-1 flex justify-end">
              <IconButton
                variant="ghost-muted"
                aria-label="移除标签"
                size="sm"
                onClick={() => labelFields.remove(i)}
              >
                <Trash2 />
              </IconButton>
            </div>
          </div>
        ))}
      </div>
      <Button
        variant="outline"
        size="xs"
        type="button"
        className="w-fit"
        onClick={() => labelFields.append({ key: "", value: "" })}
      >
        <Plus />
        添加标签
      </Button>
    </div>
  );
};

export const GcpCertificateManagerSyncOptions = () => {
  const { control, setValue } = useFormContext<TGcpForm>();
  const labels = useWatch({ control, name: "syncOptions.labels" });

  return (
    <>
      <PreserveItemOnRenewalField
        label="续订时保留证书"
        description="启用时，现有 GCP 证书将原地更新并保留其资源名称，从而使证书映射条目和目标代理在 GCP 中无需更改即可继续正常工作。这也会锁定名称，防止受后续证书名称模式编辑的影响。禁用时，续期或名称变更将使用新名称创建新的 GCP 证书，仅当您在下方同时启用移除选项时才会删除旧证书。若未开启移除，被替换的证书将保留在您的 GCP 项目中并计入配额限制。"
      />
      <Field className="mb-4">
        <Field orientation="horizontal">
          <FieldContent>
            <Label htmlFor="gcp-configure-labels">配置标签</Label>
            <FieldDescription>
              应用于此同步所管理的每个证书的标签，同时包含
              <span className="font-mono"> managed-by </span>
              和
              <span className="font-mono"> infisical-certificate-id </span>
              Infisical 设置的标签。
            </FieldDescription>
          </FieldContent>
          <Toggle
            id="gcp-configure-labels"
            variant="project"
            checked={Array.isArray(labels)}
            onCheckedChange={(isChecked) =>
              setValue("syncOptions.labels", isChecked ? [{ key: "", value: "" }] : undefined, {
                shouldDirty: true
              })
            }
          />
        </Field>
        {Array.isArray(labels) && <GcpLabelsEditor />}
      </Field>
    </>
  );
};
