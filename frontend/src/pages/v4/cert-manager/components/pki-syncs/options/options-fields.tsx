import { Code } from "@infisical/cipher/ui/code";

import {
  CERTIFICATE_NAME_SCHEMA_UNSUPPORTED_DESTINATIONS,
  INCLUDE_ROOT_CA_UNSUPPORTED_DESTINATIONS
} from "@app/helpers/pkiSyncs";
import { PkiSync } from "@app/hooks/api/pkiSyncs/enums";

import { TextField, useDraftValue } from "../fields";
import { usePkiSyncOption } from "../shared";
import {
  AwsCertificateManagerSyncOptions,
  AwsElasticLoadBalancerSyncOptions,
  AwsSecretsManagerSyncOptions,
  AzureKeyVaultSyncOptions,
  ChefSyncOptions,
  CloudflareCustomCertificateSyncOptions,
  F5BigIpSyncOptions,
  GcpCertificateManagerSyncOptions,
  KempLoadMasterSyncOptions,
  LinuxServerSyncOptions,
  NetScalerSyncOptions,
  PaloAltoNetworksSyncOptions,
  WindowsCertificateStoreSyncOptions,
  WindowsServerSyncOptions
} from "./destination-options";
import { NameSchemaHelp } from "./name-schema-help";
import { SyncSwitchField } from "./sync-switch-field";

const REMOVE_CERTIFICATES_NOTES: Partial<Record<PkiSync, string>> = {
  [PkiSync.AwsElasticLoadBalancer]:
    " For AWS Elastic Load Balancer, this removes the certificate from both the load balancer listeners and AWS Certificate Manager, affecting only certificates managed by this sync.",
  [PkiSync.WindowsCertificateStore]:
    " For Windows Server Certificate Store, this includes the old certificate a renewal replaces. A certificate is deleted only if this sync imported it, no SSL certificate entry serves it, and no other Windows Server Certificate Store sync on the same server holds it. Nothing is deleted on a run in which a certificate fails to install or the post-sync command fails. A service that uses the certificate without an SSL certificate entry, such as Remote Desktop, isn't checked, so point it at the new certificate with the post-sync command."
};

const NameSchemaPlaceholderNote = ({ destination }: { destination: PkiSync }) => {
  if (destination === PkiSync.LinuxServer || destination === PkiSync.WindowsServer)
    return (
      <span>
        此处占位符为可选项。请包含一个占位符（例如 <Code>{"{{commonName}}"}</Code>），以便每个证书解析为唯一文件名。不含占位符的模式将解析为固定名称，且仅可关联一个证书。解析占位符时，目标不支持的任何字符都将被替换为连字符。
      </span>
    );
  if (destination === PkiSync.WindowsCertificateStore)
    return (
      <span>
        该名称将成为存储区中证书的友好名称。此处的占位符为可选项。包含一个（例如 <Code>{"{{commonName}}"}</Code>），以便每个证书获得唯一名称。不含占位符的模式将解析为固定名称，且仅可关联一个证书。解析占位符时，目标不支持的任何字符都将被替换为连字符。
      </span>
    );
  return (
    <span>
      Schema 必须包含 <Code>{"{{certificateId}}"}</Code> 或{" "}
      <Code>{"{{shortCertificateId}}"}</Code> 以便每个证书获得唯一名称。模板本身只能包含字母、数字以及目标端允许的分隔符。解析占位符时，目标端不支持的任何字符都将替换为连字符。
    </span>
  );
};

const renderDestinationOptions = (destination: PkiSync, isUpdate?: boolean) => {
  switch (destination) {
    case PkiSync.AwsCertificateManager:
      return <AwsCertificateManagerSyncOptions />;
    case PkiSync.AwsElasticLoadBalancer:
      return <AwsElasticLoadBalancerSyncOptions />;
    case PkiSync.AzureKeyVault:
      return <AzureKeyVaultSyncOptions />;
    case PkiSync.AwsSecretsManager:
      return <AwsSecretsManagerSyncOptions />;
    case PkiSync.Chef:
      return <ChefSyncOptions />;
    case PkiSync.CloudflareCustomCertificate:
      return <CloudflareCustomCertificateSyncOptions />;
    case PkiSync.GcpCertificateManager:
      return <GcpCertificateManagerSyncOptions />;
    case PkiSync.NetScaler:
      return <NetScalerSyncOptions />;
    case PkiSync.PaloAltoNetworks:
    case PkiSync.PaloAltoNetworksSslTlsProfile:
      return <PaloAltoNetworksSyncOptions />;
    case PkiSync.F5BigIp:
      return <F5BigIpSyncOptions />;
    case PkiSync.KempLoadMaster:
      return <KempLoadMasterSyncOptions />;
    case PkiSync.LinuxServer:
      return <LinuxServerSyncOptions isUpdate={isUpdate} />;
    case PkiSync.WindowsServer:
      return <WindowsServerSyncOptions isUpdate={isUpdate} />;
    case PkiSync.WindowsCertificateStore:
      return <WindowsCertificateStoreSyncOptions />;
    default:
      return null;
  }
};

export function PkiSyncOptionsFields({
  destination,
  isUpdate
}: {
  destination?: PkiSync;
  isUpdate?: boolean;
}) {
  const watchedDestination = useDraftValue<PkiSync>("destination");
  const currentDestination = destination || watchedDestination;
  const { syncOption } = usePkiSyncOption(currentDestination);
  const isElb = currentDestination === PkiSync.AwsElasticLoadBalancer;

  return (
    <>
      {syncOption?.canRemoveCertificates && (
        <SyncSwitchField
          name="syncOptions.canRemoveCertificates"
          label="从目标位置移除证书"
          description={`启用后，一旦此同步不再持有某证书（无论是因为证书不再有效、已被删除、已从同步中移除，还是不再匹配同步筛选条件），Infisical 都会从目标端删除该证书。如果您在 Infisical 外部手动管理部分证书，请禁用此项。${REMOVE_CERTIFICATES_NOTES[currentDestination] ?? ""}`}
        />
      )}

      {!INCLUDE_ROOT_CA_UNSUPPORTED_DESTINATIONS.includes(currentDestination) && (
        <SyncSwitchField
          name="syncOptions.includeRootCa"
          label="在证书链中包含根 CA"
          description="启用时，将同步包含根 CA 在内的完整证书链。禁用时，将排除根 CA 以减小证书链体积；大多数应用仅凭中间证书即可正常验证。"
        />
      )}

      {renderDestinationOptions(currentDestination, isUpdate)}

      {!CERTIFICATE_NAME_SCHEMA_UNSUPPORTED_DESTINATIONS.includes(currentDestination) && (
        <TextField
          name="syncOptions.certificateNameSchema"
          label="证书命名模式"
          optional={isElb}
          placeholder={syncOption?.defaultCertificateNameSchema || "INFISICAL_{{certificateId}}"}
          description="仅使 Infisical 管理此架构命名的证书，目标位置中的其他内容保持不变。"
          help={
            <NameSchemaHelp>
              <span>
                同步证书时，系统会在证书到达目标位置前应用证书名称模式。
              </span>
              <span>可用占位符：</span>
              <ul>
                <li>
                  <Code>{"{{certificateId}}"}</Code>：证书的唯一 ID
                </li>
                <li>
                  <Code>{"{{shortCertificateId}}"}</Code>：证书 ID 的简短格式（22 个字符）。可用它代替 <Code>{"{{certificateId}}"}</Code> 当目标的名称长度限制较严格时（例如 NetScaler 的 63 个字符限制）。
                </li>
                <li>
                  <Code>{"{{commonName}}"}</Code>：证书的通用名称（FQDN）
                </li>
                <li>
                  <Code>{"{{profileId}}"}</Code>：证书配置文件 ID（未设置时回退为证书 ID）
                </li>
                <li>
                  <Code>{"{{applicationId}}"}</Code>：该同步所属应用的 ID
                </li>
                <li>
                  <Code>{"{{applicationName}}"}</Code>：该同步所属应用的名称
                </li>
              </ul>
              <NameSchemaPlaceholderNote destination={currentDestination} />
            </NameSchemaHelp>
          }
        />
      )}
    </>
  );
}
