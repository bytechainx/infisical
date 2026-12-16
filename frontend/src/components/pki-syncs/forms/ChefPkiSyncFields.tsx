import { Controller, useFormContext } from "react-hook-form";
import { Info } from "lucide-react";

import {
  Field,
  FieldError,
  FieldLabel,
  Input,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { PkiSync } from "@app/hooks/api/pkiSyncs";

import { PkiSyncConnectionField } from "./PkiSyncConnectionField";
import { TPkiSyncForm } from "./schemas/pki-sync-schema";

export const ChefPkiSyncFields = () => {
  const { control, setValue } = useFormContext<TPkiSyncForm & { destination: PkiSync.Chef }>();

  return (
    <>
      <PkiSyncConnectionField
        onChange={() => {
          setValue("destinationConfig.dataBagName", "");
        }}
      />
      <Controller
        name="destinationConfig.dataBagName"
        control={control}
        render={({ field: { value, onChange, ...field }, fieldState: { error } }) => (
          <Field className="mb-4">
            <FieldLabel>
              数据包名称
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info />
                </TooltipTrigger>
                <TooltipContent className="max-w-sm">
                  输入用于存储证书的 Chef Data Bag 名称。此 Data Bag 将用于存储 SSL/TLS 证书、私钥和证书链。Data Bag 名称只能包含字母、数字、下划线和连字符。
                </TooltipContent>
              </Tooltip>
            </FieldLabel>
            <Input
              {...field}
              value={value ?? ""}
              onChange={onChange}
              placeholder="ssl_certificates"
              maxLength={255}
              isError={Boolean(error)}
            />
            <FieldError errors={[error]} />
          </Field>
        )}
      />
    </>
  );
};
