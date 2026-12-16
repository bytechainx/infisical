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

export const NetScalerPkiSyncFields = () => {
  const { control } = useFormContext<TPkiSyncForm & { destination: PkiSync.NetScaler }>();

  return (
    <>
      <PkiSyncConnectionField />
      <Controller
        name="destinationConfig.vserverName"
        control={control}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field className="mb-4">
            <FieldLabel>
              SSL vServer 名称 <span className="text-muted">（可选）</span>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info />
                </TooltipTrigger>
                <TooltipContent className="max-w-sm">
                  要绑定证书的 SSL 虚拟服务器名称。留空则仅上传证书而不进行绑定。
                </TooltipContent>
              </Tooltip>
            </FieldLabel>
            <Input
              value={value ?? ""}
              onChange={onChange}
              placeholder="例如 vs-ssl-prod"
              isError={Boolean(error)}
            />
            <FieldError errors={[error]} />
          </Field>
        )}
      />
    </>
  );
};
