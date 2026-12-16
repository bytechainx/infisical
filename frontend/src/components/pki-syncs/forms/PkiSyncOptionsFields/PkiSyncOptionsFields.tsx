import { Controller, useFormContext } from "react-hook-form";

import { Field, FieldDescription, FieldError, FieldLabel, Input } from "@app/components/v3";
import {
  CERTIFICATE_NAME_SCHEMA_UNSUPPORTED_DESTINATIONS,
  INCLUDE_ROOT_CA_UNSUPPORTED_DESTINATIONS
} from "@app/helpers/pkiSyncs";
import { PkiSync, usePkiSyncOption } from "@app/hooks/api/pkiSyncs";

import { TPkiSyncForm } from "../schemas/pki-sync-schema";
import { AwsCertificateManagerSyncOptions } from "./AwsCertificateManagerSyncOptions";
import { AwsElasticLoadBalancerSyncOptions } from "./AwsElasticLoadBalancerSyncOptions";
import { AwsSecretsManagerSyncOptions } from "./AwsSecretsManagerSyncOptions";
import { AzureKeyVaultSyncOptions } from "./AzureKeyVaultSyncOptions";
import { ChefSyncOptions } from "./ChefSyncOptions";
import { CloudflareCustomCertificateSyncOptions } from "./CloudflareCustomCertificateSyncOptions";
import { F5BigIpSyncOptions } from "./F5BigIpSyncOptions";
import { GcpCertificateManagerSyncOptions } from "./GcpCertificateManagerSyncOptions";
import { KempLoadMasterSyncOptions } from "./KempLoadMasterSyncOptions";
import { LinuxServerSyncOptions } from "./LinuxServerSyncOptions";
import { NameSchemaHoverCard } from "./NameSchemaHoverCard";
import { NetScalerSyncOptions } from "./NetScalerSyncOptions";
import { PaloAltoNetworksSyncOptions } from "./PaloAltoNetworksSyncOptions";
import { SyncSwitchField } from "./SyncSwitchField";
import { WindowsCertificateStoreSyncOptions } from "./WindowsCertificateStoreSyncOptions";
import { WindowsServerSyncOptions } from "./WindowsServerSyncOptions";

type Props = {
  destination?: PkiSync;
  isUpdate?: boolean;
};

const CertificateNameSchemaHint = ({ destination }: { destination: PkiSync }) => {
  if (destination === PkiSync.LinuxServer || destination === PkiSync.WindowsServer) {
    return (
      <span className="mt-1 text-xs text-muted">
        此处占位符为可选项。请包含一个占位符（例如 <code>{"{{commonName}}"}</code>），以便每个证书解析为唯一文件名。不含占位符的模式将解析为固定名称，且仅可关联一个证书。解析占位符时，目标不支持的任何字符都将被替换为连字符。
      </span>
    );
  }
  if (destination === PkiSync.WindowsCertificateStore) {
    return (
      <span className="mt-1 text-xs text-muted">
        该名称将成为存储区中证书的友好名称。此处的占位符为可选项。包含一个（例如 <code>{"{{commonName}}"}</code>），以便每个证书获得唯一名称。不含占位符的模式将解析为固定名称，且仅可关联一个证书。解析占位符时，目标不支持的任何字符都将被替换为连字符。
      </span>
    );
  }
  return (
    <span className="mt-1 text-xs text-muted">
      Schema 必须包含 <code>{"{{certificateId}}"}</code> 或{" "}
      <code>{"{{shortCertificateId}}"}</code> 以便每个证书获得唯一名称。模板本身只能包含字母、数字以及目标端允许的分隔符。解析占位符时，目标端不支持的任何字符都将替换为连字符。
    </span>
  );
};

const renderDestinationOptions = (currentDestination: PkiSync, isUpdate?: boolean) => {
  switch (currentDestination) {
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

export const PkiSyncOptionsFields = ({ destination, isUpdate }: Props) => {
  const { control, watch } = useFormContext<TPkiSyncForm>();
  const currentDestination = destination || watch("destination");
  const { syncOption } = usePkiSyncOption(currentDestination);

  return (
    <>
      {syncOption?.canRemoveCertificates && (
        <SyncSwitchField
          name="syncOptions.canRemoveCertificates"
          id="can-remove-certificates"
          label="从目标位置移除证书"
          description={
            <>
              启用后，一旦此同步不再持有某证书（无论该证书已停用、已删除、已从同步中移除，或不再匹配同步筛选条件），Infisical 都会从目标位置将其删除。如果您在 Infisical 外部手动管理部分证书，请禁用此选项。
              {currentDestination === PkiSync.AwsElasticLoadBalancer &&
                "对于 AWS Elastic Load Balancer，此操作会同时从负载均衡器监听器和 AWS Certificate Manager 中移除证书，且仅影响由此同步管理的证书。"}
              {currentDestination === PkiSync.WindowsCertificateStore &&
                "对于 Windows Server 证书存储，这包括续订时被替换的旧证书。仅当证书由此同步导入、没有任何 SSL 证书条目正在使用它，且同一服务器上的其他 Windows Server 证书存储同步未持有它时，才会将其删除。如果某次运行中证书安装失败或同步后命令失败，则不会删除任何内容。对于未使用 SSL 证书条目而直接使用证书的服务（例如远程桌面），系统不会进行检查，因此请使用同步后命令将其指向新证书。"}
            </>
          }
        />
      )}

      {!INCLUDE_ROOT_CA_UNSUPPORTED_DESTINATIONS.includes(currentDestination) && (
        <SyncSwitchField
          name="syncOptions.includeRootCa"
          id="include-root-ca"
          label="在证书链中包含根 CA"
          description="启用时，将同步包含根 CA 在内的完整证书链。禁用时，将排除根 CA 以减小证书链体积；大多数应用仅凭中间证书即可正常验证。"
        />
      )}

      {renderDestinationOptions(currentDestination, isUpdate)}

      {!CERTIFICATE_NAME_SCHEMA_UNSUPPORTED_DESTINATIONS.includes(currentDestination) && (
        <Controller
          control={control}
          name="syncOptions.certificateNameSchema"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel>
                证书命名模式
                {currentDestination === PkiSync.AwsElasticLoadBalancer && (
                  <span className="text-muted">（可选）</span>
                )}
                <NameSchemaHoverCard>
                  <span>
                    同步证书时，系统将在证书到达目标位置前应用证书名称模式。
                  </span>

                  <div className="flex flex-col">
                    <span>可用占位符：</span>
                    <ul className="list-disc pl-4 text-sm">
                      <li>
                        <code>{"{{certificateId}}"}</code> - 证书的唯一 ID
                      </li>
                      <li>
                        <code>{"{{shortCertificateId}}"}</code> - 证书 ID 的简短格式（22 个字符）。可用它代替 <code>{"{{certificateId}}"}</code>{" "}
                        当目标的名称长度限制较严格时（例如 NetScaler 的 63 个字符限制）。
                      </li>
                      <li>
                        <code>{"{{commonName}}"}</code> - 证书的通用名称（FQDN）
                      </li>
                      <li>
                        <code>{"{{profileId}}"}</code> - 证书配置文件 ID（未设置时回退为证书 ID）
                      </li>
                      <li>
                        <code>{"{{applicationId}}"}</code> - 该同步所属应用的 ID
                      </li>
                      <li>
                        <code>{"{{applicationName}}"}</code> - 该同步所属应用的名称
                      </li>
                    </ul>
                    <CertificateNameSchemaHint destination={currentDestination} />
                  </div>
                </NameSchemaHoverCard>
              </FieldLabel>
              <Input
                value={value || ""}
                onChange={(e) => onChange(e.target.value)}
                placeholder={
                  syncOption?.defaultCertificateNameSchema || "INFISICAL_{{certificateId}}"
                }
                isError={Boolean(error)}
              />
              <FieldDescription>
                {currentDestination === PkiSync.AwsElasticLoadBalancer
                  ? "设置证书名称模式，使 Infisical 仅管理您指定的证书，其余证书保持不变。"
                  : "证书名称模式可确保 Infisical 仅管理您指定的证书，其他证书均保持不变。"}
              </FieldDescription>
              <FieldError errors={[error]} />
            </Field>
          )}
        />
      )}
    </>
  );
};
