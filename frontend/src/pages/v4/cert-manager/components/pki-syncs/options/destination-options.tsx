import { useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import { Button } from "@infisical/cipher/ui/button";
import { Code } from "@infisical/cipher/ui/code";
import { Field, FieldError } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Grid, Inline, InlineGrow, Stack } from "@infisical/cipher/ui/layout";
import { Select } from "@infisical/cipher/ui/select";
import { Switch } from "@infisical/cipher/ui/switch";

import {
  isSavedRowRemoved,
  privateKeyAccountKey,
  REMOVED_KEY_ACCOUNT_NOTICE
} from "@app/components/pki-syncs/forms/pki-sync-saved-rows";
import { KEMP_DEFAULT_CA_NAME_SCHEMA } from "@app/components/pki-syncs/forms/schemas/kemp-loadmaster-pki-sync-destination-schema";
import {
  EMPTY_PRIVATE_KEY_ACCESS_ROW,
  MAX_PRIVATE_KEY_ACCESS_ACCOUNTS
} from "@app/components/pki-syncs/forms/schemas/windows-certificate-store-pki-sync-destination-schema";
import { WindowsFileAccess } from "@app/hooks/api/pkiSyncs/enums";
import {
  CLOUDFLARE_BUNDLE_METHOD_AUTOMATIC_LABEL,
  CLOUDFLARE_BUNDLE_METHOD_LABELS,
  CloudflareBundleMethod
} from "@app/hooks/api/pkiSyncs/types/cloudflare-custom-certificate-sync";

import { valueAt } from "../draft-values";
import { TextField, useDraftField, useDraftValue, usePkiSyncDraft } from "../fields";
import { NameSchemaHelp } from "./name-schema-help";
import { ServerExportFormatFields } from "./server-export-format-fields";
import { PreserveArnField, PreserveItemOnRenewalField, SyncSwitchField } from "./sync-switch-field";

const AUTOMATIC = "automatic";

const toFieldError = (message?: string) => [message ? { message } : undefined];

let lastRowKey = 0;
const nextRowKey = () => {
  lastRowKey += 1;
  return lastRowKey;
};

export const useDraftList = <T,>(name: string) => {
  const field = useDraftField<T[] | undefined>(name);
  const items = field.value ?? [];
  const [keys, setKeys] = useState(() => items.map(() => nextRowKey()));
  const rowKeys =
    keys.length >= items.length
      ? keys
      : [...keys, ...items.slice(keys.length).map(() => nextRowKey())];
  return {
    items,
    keys: rowKeys,
    append: (item: T) => {
      setKeys([...rowKeys.slice(0, items.length), nextRowKey()]);
      field.onChange([...items, item]);
    },
    remove: (index: number) => {
      setKeys(rowKeys.filter((_, position) => position !== index));
      field.onChange(items.filter((_, position) => position !== index));
    }
  };
};

const WINDOWS_FILE_ACCESS_OPTIONS = [
  { value: WindowsFileAccess.Read, label: "读取" },
  { value: WindowsFileAccess.Modify, label: "修改" },
  { value: WindowsFileAccess.FullControl, label: "完全控制" }
];

export const AwsCertificateManagerSyncOptions = PreserveArnField;

export const AwsElasticLoadBalancerSyncOptions = PreserveArnField;

export const AwsSecretsManagerSyncOptions = () => (
  <SyncSwitchField
    name="syncOptions.preserveSecretOnRenewal"
    label="续期时保留密钥"
    description="仅适用于证书续订。启用后，续订的证书将更新现有密钥，保留相同名称和 ARN，因此消费端无需更新。禁用后，将创建新密钥并移除旧密钥。"
    defaultChecked
  />
);

export const AzureKeyVaultSyncOptions = () => (
  <SyncSwitchField
    name="syncOptions.enableVersioning"
    label="续期时启用版本控制"
    description="启用时，续期会在 Azure Key Vault 中同一名称下为现有证书添加新版本，使使用方自动使用最新版本。禁用时，将创建新证书并移除旧证书。"
    defaultChecked
  />
);

export const ChefSyncOptions = () => (
  <PreserveItemOnRenewalField
    label="续期时保留 Data Bag 项"
    description="仅适用于证书续订。启用后，续订的证书将更新现有的数据袋条目并保留相同名称，因此 Chef cookbook 和 recipe 无需更新。禁用后，将创建新条目并移除旧条目。"
  />
);

export const F5BigIpSyncOptions = () => (
  <PreserveItemOnRenewalField
    label="续订时保留证书"
    description="仅适用于证书续订。启用后，续订的证书将以相同名称替换现有证书，所有使用该证书的配置文件均可继续正常使用。禁用后，将以新名称上传，原证书将保留在 BIG-IP 上。"
  />
);

export const NetScalerSyncOptions = () => (
  <PreserveItemOnRenewalField
    label="续订时保留证书"
    description="仅适用于证书续订。启用后，续订的证书将更新现有的 certkey 对象，保留其名称和 vServer 绑定。禁用后，将创建新的 certkey 对象，旧证书将保留在 NetScaler 上。"
  />
);

export const PaloAltoNetworksSyncOptions = () => (
  <PreserveItemOnRenewalField
    label="续订时保留证书"
    description="仅适用于续订。开启后，续订的证书将以相同名称替换现有证书对象，所有引用它的配置都将使用新证书。关闭后，同步将创建一个新的证书对象，并在同步配置了 SSL/TLS 服务配置文件时将其切换至新对象。如果允许删除证书，旧对象将被删除。"
  />
);

export function CloudflareCustomCertificateSyncOptions() {
  const field = useDraftField<CloudflareBundleMethod | null | undefined>(
    "syncOptions.bundleMethod"
  );
  return (
    <Field
      label="Bundle 方式"
      help="How Cloudflare builds the chain it serves. Compatible and Modern may replace or drop the intermediates you upload. User-defined serves the uploaded chain exactly, which is required for certificates from a CA that is not publicly trusted. Automatic uses User-defined for certificates from an Infisical CA and Compatible for all others."
      error={field.error}
    >
      <Select
        value={field.value ?? AUTOMATIC}
        onValueChange={(value) =>
          field.onChange(value === AUTOMATIC ? null : (value as CloudflareBundleMethod))
        }
        options={[
          { value: AUTOMATIC, label: CLOUDFLARE_BUNDLE_METHOD_AUTOMATIC_LABEL },
          ...Object.values(CloudflareBundleMethod).map((method) => ({
            value: method,
            label: CLOUDFLARE_BUNDLE_METHOD_LABELS[method]
          }))
        ]}
        invalid={Boolean(field.error)}
      />
    </Field>
  );
}

function GcpLabelsEditor() {
  const { values, errors, setValue } = usePkiSyncDraft();
  const labels = useDraftList<{ key: string; value?: string }>("syncOptions.labels");
  return (
    <Stack gap={8}>
      {labels.items.map((_, index) => (
        <Inline key={labels.keys[index]} gap={8} align="start" wrap={false}>
          <InlineGrow>
            <Grid columns={2} gap={8}>
              {(["key", "value"] as const).map((part) => {
                const name = `syncOptions.labels.${index}.${part}`;
                const error = errors[name];
                return (
                  <Stack key={part} gap={4}>
                    <Input
                      name={name}
                      value={(valueAt(values, name) as string | undefined) ?? ""}
                      onChange={(event) => setValue(name, event.target.value)}
                      placeholder={part === "key" ? "密钥" : "值（可选）"}
                      aria-label={`标签 ${index + 1} ${part === "key" ? "key" : "value"}`}
                      invalid={Boolean(error)}
                    />
                    <FieldError errors={toFieldError(error)} />
                  </Stack>
                );
              })}
            </Grid>
          </InlineGrow>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            icon="trash"
            iconOnly
            aria-label={`移除标签 ${index + 1}`}
            onClick={() => labels.remove(index)}
          />
        </Inline>
      ))}
      <div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          icon="plus"
          onClick={() => labels.append({ key: "", value: "" })}
        >
          添加标签
        </Button>
      </div>
    </Stack>
  );
}

export function GcpCertificateManagerSyncOptions() {
  const { setValue } = usePkiSyncDraft();
  const labels = useDraftValue<unknown>("syncOptions.labels");
  const isConfiguringLabels = Array.isArray(labels);
  return (
    <>
      <PreserveItemOnRenewalField
        label="续订时保留证书"
        description="启用时，现有 GCP 证书将原地更新并保留其资源名称，从而使证书映射条目和目标代理在 GCP 中无需更改即可继续正常工作。这也会锁定名称，防止受后续证书名称模式编辑的影响。禁用时，续期或名称变更将使用新名称创建新的 GCP 证书，仅当您在下方同时启用移除选项时才会删除旧证书。若未开启移除，被替换的证书将保留在您的 GCP 项目中并计入配额限制。"
      />
      <Switch
        layout="row"
        label="配置标签"
        description={
          <>
            应用于此同步管理的每张证书，连同 <Code>managed-by</Code>{" "}
            和 <Code>infisical-certificate-id</Code> Infisical 设置的标签。
          </>
        }
        checked={isConfiguringLabels}
        onCheckedChange={(checked) =>
          setValue("syncOptions.labels", checked ? [{ key: "", value: "" }] : undefined)
        }
      />
      {isConfiguringLabels && <GcpLabelsEditor />}
    </>
  );
}

export function KempLoadMasterSyncOptions() {
  return (
    <>
      <PreserveItemOnRenewalField
        label="续订时保留证书"
        description="仅适用于证书续订。启用后，续订的证书将保留原证书的标识符并就地替换该条目，所有 Virtual Service 绑定均可继续正常使用。禁用后，续订的证书将以新生成的标识符导入，原证书将保留在 LoadMaster 上。"
      />
      <TextField
        name="syncOptions.caCertificateNameSchema"
        label="CA 证书命名模式"
        placeholder={KEMP_DEFAULT_CA_NAME_SCHEMA}
        help={
          <NameSchemaHelp>
            <span>
              命名 Infisical 推送到 LoadMaster 中间证书存储区中的每个 CA（中间）证书。
            </span>
            <span>可用占位符：</span>
            <ul>
              <li>
                <Code>{"{{fingerprint}}"}</Code>：CA 证书的哈希值。包含该值可确保每个不同的 CA 拥有唯一名称且绝不重复。
              </li>
              <li>
                <Code>{"{{commonName}}"}</Code>：CA 证书的通用名称（Common Name）
              </li>
            </ul>
            <span>
              占位符为可选项。不含占位符的模式将解析为固定名称，且仅可保存一个 CA 证书。解析占位符时，目标不支持的任何字符都将被替换为连字符。
            </span>
          </NameSchemaHelp>
        }
      />
    </>
  );
}

export function LinuxServerSyncOptions({ isUpdate }: { isUpdate?: boolean }) {
  return (
    <>
      <ServerExportFormatFields isUpdate={isUpdate} />
      <Grid columns={2} gap={8}>
        <TextField
          name="syncOptions.fileMode"
          label="文件权限"
          optional
          help="Octal mode for the delivered certificate and chain files (default 644)."
          placeholder="644"
        />
        <TextField
          name="syncOptions.privateKeyFileMode"
          label="私钥权限"
          optional
          help="Octal mode for the delivered private key file (default 600)."
          placeholder="600"
        />
        <TextField
          name="syncOptions.owner"
          label="所有者"
          optional
          help="Owner applied to the delivered files (chown). Requires the connection user to be root or have passwordless sudo."
          placeholder="例如 root"
        />
        <TextField
          name="syncOptions.group"
          label="组"
          optional
          help="Group applied to the delivered files (chown). Requires the connection user to be root or have passwordless sudo."
          placeholder="例如 ssl-cert"
        />
      </Grid>
    </>
  );
}

export function WindowsServerSyncOptions({ isUpdate }: { isUpdate?: boolean }) {
  const { values, errors, setValue } = usePkiSyncDraft();
  const accessRules = useDraftList<{ identity: string; access: WindowsFileAccess }>(
    "syncOptions.fileAccessRules"
  );
  return (
    <>
      <ServerExportFormatFields isUpdate={isUpdate} />
      <Field
        group
        label="文件权限"
        optional
        help="Grant Windows users or groups access to the delivered files (for example, restrict who can read the private key). Rules are added on top of the destination folder's inherited permissions."
      >
        <Stack gap={8}>
          {accessRules.items.map((_, index) => {
            const identity = `syncOptions.fileAccessRules.${index}.identity`;
            const access = `syncOptions.fileAccessRules.${index}.access`;
            return (
              <Inline key={accessRules.keys[index]} gap={8} align="start" wrap={false}>
                <InlineGrow>
                  <Stack gap={4}>
                    <Input
                      name={identity}
                      value={(valueAt(values, identity) as string | undefined) ?? ""}
                      onChange={(event) => setValue(identity, event.target.value)}
                      placeholder="DOMAIN\svc-account"
                      aria-label={`规则 ${index + 1} 身份`}
                      invalid={Boolean(errors[identity])}
                    />
                    <FieldError errors={toFieldError(errors[identity])} />
                  </Stack>
                </InlineGrow>
                <Stack gap={4}>
                  <Select
                    aria-label={`规则 ${index + 1} 访问权限`}
                    width="md"
                    value={
                      (valueAt(values, access) as WindowsFileAccess | undefined) ??
                      WindowsFileAccess.Read
                    }
                    onValueChange={(value) => setValue(access, value)}
                    options={WINDOWS_FILE_ACCESS_OPTIONS}
                    invalid={Boolean(errors[access])}
                  />
                  <FieldError errors={toFieldError(errors[access])} />
                </Stack>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  icon="trash"
                  iconOnly
                  aria-label={`移除权限规则 ${index + 1}`}
                  onClick={() => accessRules.remove(index)}
                />
              </Inline>
            );
          })}
          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon="plus"
              onClick={() => accessRules.append({ identity: "", access: WindowsFileAccess.Read })}
            >
              添加权限
            </Button>
          </div>
        </Stack>
      </Field>
    </>
  );
}

export function WindowsCertificateStoreSyncOptions() {
  const { values, saved, errors, setValue } = usePkiSyncDraft();
  const accounts = useDraftList<{ identity: string }>("syncOptions.privateKeyAccess");
  const atLimit = accounts.items.length >= MAX_PRIVATE_KEY_ACCESS_ACCOUNTS;
  const isSavedAccountRemoved = isSavedRowRemoved(
    valueAt(saved, "syncOptions.privateKeyAccess") as { identity: string }[] | undefined,
    accounts.items,
    privateKeyAccountKey
  );
  return (
    <>
      <SyncSwitchField
        name="syncOptions.allowPrivateKeyExport"
        label="允许导出私钥"
        description="禁用时，私钥将以不可导出方式导入，因此无法从证书存储区复制到服务器外部。更改将从同步安装的下一张证书开始生效。"
      />
      <Field
        group
        label="私钥访问权限"
        optional
        help="Windows users or groups given Read access to the private key, such as the account a service or IIS application pool runs as. A renewal has a new key, so access is granted again on every sync."
        description={`最多 ${MAX_PRIVATE_KEY_ACCESS_ACCOUNTS} 个账户。`}
      >
        <Stack gap={8}>
          {accounts.items.map((_, index) => {
            const identity = `syncOptions.privateKeyAccess.${index}.identity`;
            return (
              <Inline key={accounts.keys[index]} gap={8} align="start" wrap={false}>
                <InlineGrow>
                  <Stack gap={4}>
                    <Input
                      name={identity}
                      value={(valueAt(values, identity) as string | undefined) ?? ""}
                      onChange={(event) => setValue(identity, event.target.value)}
                      placeholder="DOMAIN\svc-account"
                      aria-label={`账户 ${index + 1}`}
                      invalid={Boolean(errors[identity])}
                    />
                    <FieldError errors={toFieldError(errors[identity])} />
                  </Stack>
                </InlineGrow>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  icon="trash"
                  iconOnly
                  aria-label={`移除账户 ${index + 1}`}
                  onClick={() => accounts.remove(index)}
                />
              </Inline>
            );
          })}
          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon="plus"
              disabledReason={
                atLimit
                  ? `A sync gives up to ${MAX_PRIVATE_KEY_ACCESS_ACCOUNTS} accounts key access`
                  : undefined
              }
              onClick={() => accounts.append({ ...EMPTY_PRIVATE_KEY_ACCESS_ROW })}
            >
              添加账户
            </Button>
          </div>
          {isSavedAccountRemoved && <Alert tone="info">{REMOVED_KEY_ACCOUNT_NOTICE}</Alert>}
        </Stack>
      </Field>
    </>
  );
}
