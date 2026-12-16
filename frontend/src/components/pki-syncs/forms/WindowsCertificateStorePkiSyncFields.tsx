import { Controller, useFormContext } from "react-hook-form";
import { Info } from "lucide-react";

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { WINDOWS_CERTIFICATE_STORE_LABELS } from "@app/helpers/pkiSyncs";
import { PkiSync, WindowsCertificateStoreName } from "@app/hooks/api/pkiSyncs";

import { PkiSyncConnectionField } from "./PkiSyncConnectionField";
import { TPkiSyncForm } from "./schemas/pki-sync-schema";

export const WindowsCertificateStorePkiSyncFields = () => {
  const { control } = useFormContext<
    TPkiSyncForm & { destination: PkiSync.WindowsCertificateStore }
  >();

  return (
    <>
      <PkiSyncConnectionField />
      <Controller
        name="destinationConfig.store"
        control={control}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field className="mb-4">
            <FieldLabel>
              证书存储
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info />
                </TooltipTrigger>
                <TooltipContent className="max-w-sm">
                  IIS 可以从任一存储区提供站点证书。Web Hosting 是 IIS 为站点证书提供的专用存储区，适用于存放大量证书；Personal 是默认存储区，因为其他 Windows 服务也会从中读取证书。同步操作会将证书及其私钥导入您选择的本地计算机存储区。
                </TooltipContent>
              </Tooltip>
            </FieldLabel>
            <Select value={value ?? WindowsCertificateStoreName.My} onValueChange={onChange}>
              <SelectTrigger className="w-full" isError={Boolean(error)}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                {Object.values(WindowsCertificateStoreName).map((store) => (
                  <SelectItem key={store} value={store}>
                    {WINDOWS_CERTIFICATE_STORE_LABELS[store]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldDescription>
              此连接的账户必须是本地管理员，才能更改 IIS 绑定并将证书添加到证书存储。
            </FieldDescription>
            <FieldError errors={[error]} />
          </Field>
        )}
      />
    </>
  );
};
