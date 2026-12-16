import { useEffect } from "react";
import { Field } from "@infisical/cipher/ui/field";
import { Stack } from "@infisical/cipher/ui/layout";
import { Select } from "@infisical/cipher/ui/select";

import { WINDOWS_CERTIFICATE_STORE_LABELS } from "@app/helpers/pkiSyncs";
import { WindowsCertificateStoreName } from "@app/hooks/api/pkiSyncs/enums";
import { F5BigIpProfileType } from "@app/hooks/api/pkiSyncs/types/f5-big-ip-sync";

import { PkiSyncConnectionField } from "../connection-field";
import {
  SelectField,
  SwitchField,
  TextField,
  useDraftField,
  useDraftValue,
  usePkiSyncDraft
} from "../fields";

export function AzureKeyVaultFields() {
  const { setValue } = usePkiSyncDraft();
  return (
    <Stack gap={16}>
      <PkiSyncConnectionField onChange={() => setValue("destinationConfig.vaultBaseUrl", "")} />
      <TextField
        name="destinationConfig.vaultBaseUrl"
        label="Vault 基础 URL"
        help="The base URL of your Azure Key Vault, for example https://example.vault.azure.net."
        placeholder="https://example.vault.azure.net"
      />
    </Stack>
  );
}

export function ChefFields() {
  const { setValue } = usePkiSyncDraft();
  return (
    <Stack gap={16}>
      <PkiSyncConnectionField onChange={() => setValue("destinationConfig.dataBagName", "")} />
      <TextField
        name="destinationConfig.dataBagName"
        label="数据包名称"
        help="The Chef data bag that stores the certificates, private keys and certificate chains. Use only letters, numbers, underscores and hyphens."
        placeholder="ssl_certificates"
        maxLength={255}
      />
    </Stack>
  );
}

export function NetScalerFields() {
  return (
    <Stack gap={16}>
      <PkiSyncConnectionField />
      <TextField
        name="destinationConfig.vserverName"
        label="SSL vServer 名称"
        optional
        help="The SSL virtual server to bind the certificate to. Leave empty to only upload the certificate without binding."
        placeholder="例如 vs-ssl-prod"
      />
    </Stack>
  );
}

export function DestinationPathFields({
  help,
  placeholder
}: {
  help: string;
  placeholder: string;
}) {
  return (
    <Stack gap={16}>
      <PkiSyncConnectionField />
      <TextField
        name="destinationConfig.destinationPath"
        label="目标目录"
        help={help}
        placeholder={placeholder}
        mono
      />
    </Stack>
  );
}

const CERTIFICATE_STORE_OPTIONS = Object.values(WindowsCertificateStoreName).map((store) => ({
  value: store,
  label: WINDOWS_CERTIFICATE_STORE_LABELS[store]
}));

export function WindowsCertificateStoreFields() {
  return (
    <Stack gap={16}>
      <PkiSyncConnectionField />
      <SelectField
        name="destinationConfig.store"
        label="证书存储"
        help="IIS can serve a site's certificate from either store. Web Hosting is the store IIS provides for site certificates, built to hold many of them. Personal is the default because other Windows services also read certificates from it. The sync imports the certificate and its private key into the Local Machine store you select."
        description="此连接的账户必须是本地管理员，才能更改 IIS 绑定并将证书添加到证书存储。"
        options={CERTIFICATE_STORE_OPTIONS}
      />
    </Stack>
  );
}

const PROFILE_TYPE_OPTIONS = [
  { value: F5BigIpProfileType.None, label: "无" },
  { value: F5BigIpProfileType.ClientSsl, label: "客户端 SSL 配置文件" },
  { value: F5BigIpProfileType.ServerSsl, label: "服务器 SSL 配置文件" }
];

export function F5BigIpFields() {
  const { setValue } = usePkiSyncDraft();
  const profileTypeField = useDraftField<F5BigIpProfileType | undefined>(
    "destinationConfig.profileType"
  );
  const profileType = profileTypeField.value;
  const createProfileIfMissing = useDraftValue<boolean | undefined>(
    "destinationConfig.createProfileIfMissing"
  );
  const requiresProfile = profileType !== undefined && profileType !== F5BigIpProfileType.None;
  const isServer = profileType === F5BigIpProfileType.ServerSsl;

  useEffect(() => {
    if (requiresProfile) return;
    setValue("destinationConfig.profileName", undefined);
    if (createProfileIfMissing) setValue("destinationConfig.createProfileIfMissing", false);
    setValue("destinationConfig.parentProfile", undefined);
  }, [requiresProfile, createProfileIfMissing, setValue]);

  useEffect(() => {
    if (!createProfileIfMissing) setValue("destinationConfig.parentProfile", undefined);
  }, [createProfileIfMissing, setValue]);

  return (
    <Stack gap={16}>
      <PkiSyncConnectionField />
      <TextField
        name="destinationConfig.partition"
        label="分区"
        optional
        help="The F5 partition where certificates are stored. Defaults to Common."
        placeholder="通用"
      />
      <Field
        label="配置文件绑定"
        help="Attach each synced certificate to a Client SSL or Server SSL profile so the BIG-IP starts using it right away. F5 allows one certificate per algorithm type (RSA, ECDSA, DSA) per profile, so use separate profiles for several certificates of the same type. Choose None to only upload certificates."
        error={profileTypeField.error}
      >
        <Select
          aria-label="配置文件绑定"
          value={profileType ?? F5BigIpProfileType.None}
          onValueChange={(value) => profileTypeField.onChange(value as F5BigIpProfileType)}
          options={PROFILE_TYPE_OPTIONS}
          invalid={Boolean(profileTypeField.error)}
        />
      </Field>
      {requiresProfile && (
        <>
          <TextField
            name="destinationConfig.profileName"
            label={isServer ? "服务器 SSL 配置文件名称" : "客户端 SSL 配置文件名称"}
            help="The SSL profile inside the partition. Infisical adds each synced certificate to it."
            placeholder={isServer ? "例如 backend-ssl" : "例如 clientssl-prod"}
          />
          <SwitchField
            name="destinationConfig.createProfileIfMissing"
            label="如果不存在则创建配置文件"
            description="当 BIG-IP 上尚不存在该 SSL 配置文件时自动创建。默认关闭，因为 F5 管理员通常负责管理生产环境配置文件。"
          />
          {createProfileIfMissing && (
            <TextField
              name="destinationConfig.parentProfile"
              label="父级配置文件"
              optional
              help={`The existing F5 profile whose settings the new profile copies. Defaults to /Common/${isServer ? "serverssl" : "clientssl"}. Enter a name (looked up in /Common) or a full path like /MyPartition/my-parent.`}
              placeholder={isServer ? "/Common/serverssl" : "/Common/clientssl"}
            />
          )}
        </>
      )}
    </Stack>
  );
}
