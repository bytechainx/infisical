import { Controller, useFormContext } from "react-hook-form";
import { Info } from "lucide-react";

import {
  Field,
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
import {
  CLOUDFLARE_BUNDLE_METHOD_AUTOMATIC_LABEL,
  CLOUDFLARE_BUNDLE_METHOD_LABELS,
  CloudflareBundleMethod
} from "@app/hooks/api/pkiSyncs/types/cloudflare-custom-certificate-sync";

import { TPkiSyncForm } from "../schemas/pki-sync-schema";

const AUTOMATIC = "automatic";

export const CloudflareCustomCertificateSyncOptions = () => {
  const { control } = useFormContext<TPkiSyncForm>();

  return (
    <Controller
      control={control}
      name="syncOptions.bundleMethod"
      render={({ field: { value, onChange }, fieldState: { error } }) => (
        <Field className="mb-4">
          <FieldLabel>
            Bundle 方式
            <Tooltip>
              <TooltipTrigger asChild>
                <Info />
              </TooltipTrigger>
              <TooltipContent className="max-w-sm">
                Cloudflare 构建所提供证书链的方式。Compatible 和 Modern 可能会替换或丢弃您上传的中间证书。User-defined 会原样提供您上传的证书链，这对于非公开受信任 CA 签发的证书是必需的。Automatic 会对 Infisical CA 签发的证书使用 User-defined，对其他所有证书使用 Compatible。
              </TooltipContent>
            </Tooltip>
          </FieldLabel>
          <Select
            value={value ?? AUTOMATIC}
            onValueChange={(v) => onChange(v === AUTOMATIC ? null : (v as CloudflareBundleMethod))}
          >
            <SelectTrigger className="w-full" isError={Boolean(error)}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper">
              <SelectItem value={AUTOMATIC}>{CLOUDFLARE_BUNDLE_METHOD_AUTOMATIC_LABEL}</SelectItem>
              {Object.values(CloudflareBundleMethod).map((method) => (
                <SelectItem key={method} value={method}>
                  {CLOUDFLARE_BUNDLE_METHOD_LABELS[method]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError errors={[error]} />
        </Field>
      )}
    />
  );
};
