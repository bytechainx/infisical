import { Controller, useFormContext } from "react-hook-form";
import { Info } from "lucide-react";

import {
  Alert,
  AlertDescription,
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
  Toggle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import {
  isKeystoreExportFormat,
  PemCertificateExtension,
  PKI_SYNC_EXPORT_FORMAT_LABELS,
  PkiSyncExportFormat,
  usePkiSyncOption
} from "@app/hooks/api/pkiSyncs";

import { TPkiSyncForm } from "../schemas/pki-sync-schema";

type Props = {
  isUpdate?: boolean;
};

export const ServerExportFormatFields = ({ isUpdate }: Props) => {
  const { control, watch } = useFormContext<TPkiSyncForm>();
  const { syncOption } = usePkiSyncOption(watch("destination"));
  const exportFormat = watch("syncOptions.exportFormat");
  const isKeystore = isKeystoreExportFormat(exportFormat);
  const isJksBlockedByFips = Boolean(
    syncOption?.unsupportedExportFormats?.includes(PkiSyncExportFormat.Jks)
  );

  const keystoreLabel = exportFormat === PkiSyncExportFormat.Jks ? "JKS" : "PKCS#12";
  const keystoreFile = exportFormat === PkiSyncExportFormat.Jks ? ".jks keystore" : ".pfx bundle";

  return (
    <>
      <Controller
        control={control}
        name="syncOptions.exportFormat"
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field className="mb-4">
            <FieldLabel>
              导出格式
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info />
                </TooltipTrigger>
                <TooltipContent className="max-w-sm">
                  PEM 会分别写入证书、证书链和密钥文件。PKCS#12 会写入单个受密码保护的 .pfx 捆绑包。Java KeyStore 会为 Tomcat 和 WebLogic 等 Java 服务器写入受密码保护的 .jks 密钥库。
                </TooltipContent>
              </Tooltip>
            </FieldLabel>
            <Select
              value={value ?? PkiSyncExportFormat.Pem}
              onValueChange={(v) => onChange(v as PkiSyncExportFormat)}
            >
              <SelectTrigger className="w-full" isError={Boolean(error)}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                {Object.values(PkiSyncExportFormat).map((format) => {
                  const isDisabled = format === PkiSyncExportFormat.Jks && isJksBlockedByFips;
                  return (
                    <SelectItem
                      key={format}
                      value={format}
                      disabled={isDisabled}
                      description={isDisabled ? "FIPS 模式下不可用" : undefined}
                    >
                      {PKI_SYNC_EXPORT_FORMAT_LABELS[format]}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
            <FieldError errors={[error]} />
            {value === PkiSyncExportFormat.Jks && isJksBlockedByFips && (
              <Alert variant="warning">
                <Info />
                <AlertDescription>
                  FIPS 模式下不支持 JKS。该格式只能使用未经 FIPS 批准的加密算法保护私钥，因此此同步不会交付证书。请将导出格式切换为 PEM。
                </AlertDescription>
              </Alert>
            )}
          </Field>
        )}
      />
      {exportFormat === PkiSyncExportFormat.Pem && (
        <Controller
          control={control}
          name="syncOptions.pemCertificateExtension"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel>
                证书文件扩展名
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-sm">
                    证书和证书链文件的扩展名。两者均包含相同的 PEM 编码内容，请选择使用方服务所期望的扩展名。
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Select
                value={value ?? PemCertificateExtension.Pem}
                onValueChange={(v) => onChange(v as PemCertificateExtension)}
              >
                <SelectTrigger className="w-full" isError={Boolean(error)}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  <SelectItem value={PemCertificateExtension.Pem}>.pem</SelectItem>
                  <SelectItem value={PemCertificateExtension.Crt}>.crt</SelectItem>
                </SelectContent>
              </Select>
              <FieldError errors={[error]} />
            </Field>
          )}
        />
      )}
      {exportFormat === PkiSyncExportFormat.Pem && (
        <Controller
          control={control}
          name="syncOptions.combineCertificateChain"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field className="mb-4">
              <Field orientation="horizontal">
                <FieldContent>
                  <Label htmlFor="combine-certificate-chain">合并证书与证书链</Label>
                  <FieldDescription>
                    启用时，证书文件将依次包含叶证书和证书链（即 nginx 所需的完整证书链文件），不再单独写入证书链文件。
                  </FieldDescription>
                </FieldContent>
                <Toggle
                  id="combine-certificate-chain"
                  variant="project"
                  checked={value ?? false}
                  onCheckedChange={onChange}
                />
              </Field>
              <FieldError errors={[error]} />
            </Field>
          )}
        />
      )}
      {isKeystore && (
        <Controller
          control={control}
          name="credentials.exportPassword"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel>
                {keystoreLabel} 密码
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-sm">
                    {isUpdate
                      ? `用于保护 ${keystoreFile}。留空则保留当前密码。`
                      : `用于保护 ${keystoreFile}。`}
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Input
                type="password"
                value={value ?? ""}
                onChange={onChange}
                placeholder="输入密码"
                isError={Boolean(error)}
              />
              <FieldError errors={[error]} />
            </Field>
          )}
        />
      )}
      {isKeystore && (
        <Controller
          control={control}
          name="syncOptions.keystoreAlias"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel>
                密钥库别名
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-sm">
                    私钥条目的别名，例如 Tomcat 的 certificateKeyAlias 的值。默认为证书文件名。每次续期都会替换该别名下的条目。
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Input
                value={value ?? ""}
                onChange={onChange}
                placeholder="默认为证书文件名"
                isError={Boolean(error)}
              />
              <FieldError errors={[error]} />
            </Field>
          )}
        />
      )}
      {exportFormat === PkiSyncExportFormat.Jks && (
        <Controller
          control={control}
          name="syncOptions.includeTruststore"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field className="mb-4">
              <Field orientation="horizontal">
                <FieldContent>
                  <Label htmlFor="include-truststore">包含信任库</Label>
                  <FieldDescription>
                    启用时，会在密钥库旁额外写入一个 .truststore.jks 文件，其中包含证书的 CA 链和根 CA 作为受信任条目，并使用相同的密码。
                  </FieldDescription>
                </FieldContent>
                <Toggle
                  id="include-truststore"
                  variant="project"
                  checked={value ?? false}
                  onCheckedChange={onChange}
                />
              </Field>
              <FieldError errors={[error]} />
            </Field>
          )}
        />
      )}
      {!isKeystore && (
        <Controller
          control={control}
          name="syncOptions.includePrivateKey"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field className="mb-4">
              <Field orientation="horizontal">
                <FieldContent>
                  <Label htmlFor="include-private-key">包含私钥</Label>
                  <FieldDescription>
                    启用时，证书的私钥将作为 .key 文件与证书一同写入。对于密钥不可用的证书（例如由外部 CSR 签发的证书），同步将失败。
                  </FieldDescription>
                </FieldContent>
                <Toggle
                  id="include-private-key"
                  variant="project"
                  checked={value ?? true}
                  onCheckedChange={onChange}
                />
              </Field>
              <FieldError errors={[error]} />
            </Field>
          )}
        />
      )}
    </>
  );
};
