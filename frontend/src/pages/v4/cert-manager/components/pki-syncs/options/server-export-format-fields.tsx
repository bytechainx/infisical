import { Alert } from "@infisical/cipher/ui/alert";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Select } from "@infisical/cipher/ui/select";

import {
  isKeystoreExportFormat,
  PemCertificateExtension,
  PKI_SYNC_EXPORT_FORMAT_LABELS,
  type PkiSync,
  PkiSyncExportFormat
} from "@app/hooks/api/pkiSyncs/enums";

import { TextField, useDraftField, useDraftValue } from "../fields";
import { usePkiSyncOption } from "../shared";
import { SyncSwitchField } from "./sync-switch-field";

const PEM_EXTENSION_OPTIONS = [
  { value: PemCertificateExtension.Pem, label: ".pem" },
  { value: PemCertificateExtension.Crt, label: ".crt" }
];

export function ServerExportFormatFields({ isUpdate }: { isUpdate?: boolean }) {
  const destination = useDraftValue<PkiSync>("destination");
  const exportFormatField = useDraftField<PkiSyncExportFormat | undefined>(
    "syncOptions.exportFormat"
  );
  const exportFormat = exportFormatField.value;
  const pemExtension = useDraftField<PemCertificateExtension | undefined>(
    "syncOptions.pemCertificateExtension"
  );
  const exportPassword = useDraftField<string | undefined>("credentials.exportPassword");
  const { syncOption } = usePkiSyncOption(destination);
  const isKeystore = isKeystoreExportFormat(exportFormat);
  const isJksBlockedByFips = Boolean(
    syncOption?.unsupportedExportFormats?.includes(PkiSyncExportFormat.Jks)
  );
  const keystoreLabel = exportFormat === PkiSyncExportFormat.Jks ? "JKS" : "PKCS#12";
  const keystoreFile = exportFormat === PkiSyncExportFormat.Jks ? ".jks keystore" : ".pfx bundle";

  return (
    <>
      <Field
        label="导出格式"
        help="PEM writes separate certificate, chain, and key files. PKCS#12 writes a single password-protected .pfx bundle. Java KeyStore writes a password-protected .jks keystore for Java servers such as Tomcat and WebLogic."
        error={exportFormatField.error}
      >
        <Select
          value={exportFormat ?? PkiSyncExportFormat.Pem}
          onValueChange={(value) => exportFormatField.onChange(value as PkiSyncExportFormat)}
          options={Object.values(PkiSyncExportFormat).map((format) => {
            const disabled = format === PkiSyncExportFormat.Jks && isJksBlockedByFips;
            return {
              value: format,
              label: PKI_SYNC_EXPORT_FORMAT_LABELS[format],
              disabled,
              description: disabled ? "FIPS 模式下不可用" : undefined
            };
          })}
          invalid={Boolean(exportFormatField.error)}
        />
      </Field>
      {exportFormat === PkiSyncExportFormat.Jks && isJksBlockedByFips && (
        <Alert tone="warn" title="FIPS 模式下不支持 JKS">
          该格式仅能使用未经 FIPS 批准的加密算法保护私钥，因此此同步不会分发证书。请将导出格式切换为 PEM。
        </Alert>
      )}
      {exportFormat === PkiSyncExportFormat.Pem && (
        <>
          <Field
            label="证书文件扩展名"
            help="The extension for the certificate and chain files. Both hold the same PEM-encoded content; choose the one the consuming service expects."
            error={pemExtension.error}
          >
            <Select
              value={pemExtension.value ?? PemCertificateExtension.Pem}
              onValueChange={(value) => pemExtension.onChange(value as PemCertificateExtension)}
              options={PEM_EXTENSION_OPTIONS}
              invalid={Boolean(pemExtension.error)}
            />
          </Field>
          <SyncSwitchField
            name="syncOptions.combineCertificateChain"
            label="合并证书与证书链"
            description="启用时，证书文件将依次包含叶证书和证书链（即 nginx 所需的完整证书链文件），不再单独写入证书链文件。"
          />
        </>
      )}
      {isKeystore && (
        <>
          <Field
            label={`${keystoreLabel} 密码`}
            help={
              isUpdate
                ? `Protects the ${keystoreFile}. Leave blank to keep the current password.`
                : `Protects the ${keystoreFile}.`
            }
            error={exportPassword.error}
          >
            <Input
              name="credentials.exportPassword"
              type="password"
              value={exportPassword.value ?? ""}
              onChange={(event) => exportPassword.onChange(event.target.value)}
              placeholder="输入密码"
              autoComplete="new-password"
              invalid={Boolean(exportPassword.error)}
            />
          </Field>
          <TextField
            name="syncOptions.keystoreAlias"
            label="密钥库别名"
            help="The alias of the private key entry, for example the value of Tomcat's certificateKeyAlias. Defaults to the certificate's file name. Each renewal replaces the entry under this alias."
            placeholder="默认为证书文件名"
          />
        </>
      )}
      {exportFormat === PkiSyncExportFormat.Jks && (
        <SyncSwitchField
          name="syncOptions.includeTruststore"
          label="包含信任库"
          description="启用时，会在密钥库旁额外写入一个 .truststore.jks 文件，其中包含证书的 CA 链和根 CA 作为受信任条目，并使用相同的密码。"
        />
      )}
      {!isKeystore && (
        <SyncSwitchField
          name="syncOptions.includePrivateKey"
          label="包含私钥"
          description="启用时，证书的私钥将作为 .key 文件与证书一同写入。对于密钥不可用的证书（例如由外部 CSR 签发的证书），同步将失败。"
          defaultChecked
        />
      )}
    </>
  );
}
