import { useFormContext } from "react-hook-form";

import {
  CodeBlock,
  Detail,
  DetailGroup,
  DetailGroupHeader,
  DetailLabel,
  DetailValue
} from "@app/components/v3";
import {
  AgentVaultCredentialType,
  AgentVaultServiceType,
  AgentVaultVariableReferenceField,
  isNativeServiceType,
  TAgentVaultMemberProvidedField
} from "@app/hooks/api/agentVault";
import { TAgentVaultService } from "@app/hooks/api/agentVault/types";

import { buildHookNarrowing, describeHookNarrowing } from "../hooks/hookSchema";
import { ExpandableValueList } from "./ExpandableValueList";
import {
  credentialLabel,
  hasDatabase,
  hostOf,
  isAllMethods,
  isOAuthSettingsCredential,
  isOAuthVariableCredential,
  McpToolScope,
  oauthStatusLabel,
  storedOAuthVariableKey,
  SURFACE_LABELS,
  TRANSPORT_LABELS,
  TServiceForm,
  UNCHANGED_SECRET
} from "./serviceSchema";

const MASK = "\u2022".repeat(8);

const credentialPreview = (form: {
  credentialType: AgentVaultCredentialType;
  headerName?: string;
  headerPrefix?: string;
  memberProvidedFields: TAgentVaultMemberProvidedField[];
}): string | null => {
  if (form.credentialType === AgentVaultCredentialType.Passthrough) return null;
  if (form.credentialType === AgentVaultCredentialType.Basic) return `Authorization: Basic ${MASK}`;
  const value = form.memberProvidedFields.includes(AgentVaultVariableReferenceField.CredentialValue)
    ? "<member value>"
    : MASK;
  if (form.credentialType === AgentVaultCredentialType.OAuth)
    return `Authorization: Bearer ${value}`;
  const prefix = form.headerPrefix ? `${form.headerPrefix} ` : "";
  return `${form.headerName || "Authorization"}: ${prefix}${value}`;
};

const alignColumns = (rows: string[][]) => {
  const widths = rows[0].map((_, column) => Math.max(...rows.map((row) => row[column].length)));
  return rows
    .map((row) =>
      row
        .map((cell, column) => (column === row.length - 1 ? cell : cell.padEnd(widths[column])))
        .join("  ")
        .trimEnd()
    )
    .join("\n");
};

type Props = {
  /** Off for a caller who can't read hooks, who never sees the Hook step either. */
  showHooks?: boolean;
  isUpdate: boolean;
  service?: TAgentVaultService | null;
  storedType?: AgentVaultCredentialType;
  /** The fields that were member-provided when the sheet opened, which have no stored value behind them. */
  storedMemberFields?: TAgentVaultMemberProvidedField[];
};

export const ReviewFields = ({
  showHooks = false,
  isUpdate,
  service,
  storedType,
  storedMemberFields = []
}: Props) => {
  const { watch } = useFormContext<TServiceForm>();
  const form = watch();

  const isMcp = form.serviceType === AgentVaultServiceType.Mcp;
  const isNative = isNativeServiceType(form.serviceType);
  const isBasic = form.credentialType === AgentVaultCredentialType.Basic;
  const isSshKey = form.credentialType === AgentVaultCredentialType.SshKey;
  const isOAuth = form.credentialType === AgentVaultCredentialType.OAuth;
  const isAllTools = form.toolScope === McpToolScope.All;
  const secretLabel = isBasic ? "Password" : "Token";
  // A database or SSH login sends no HTTP header.
  const sends = isNative ? null : credentialPreview(form);

  const tlsSummary = () => {
    if (!form.tlsEnabled) return "Off";
    if (!form.tlsVerify) return "On, doesn't verify the certificate";
    return form.tlsCa.trim()
      ? "On, verifies the certificate with a custom CA"
      : "On, verifies the certificate";
  };

  // An emptied box keeps what is stored; only Remove Certificate takes a stored value away.
  const keyOutcome = (value: string, hasStored: boolean, isRemoved = false) => {
    if (hasStored && isRemoved) return "Removed";
    if (hasStored && (value === UNCHANGED_SECRET || !value.trim())) return "Unchanged";
    if (value.trim()) return hasStored ? "Replaced" : "Set";
    return "None";
  };
  const hasStoredKey = isUpdate && storedType === AgentVaultCredentialType.SshKey;
  const hasStoredCertificate =
    hasStoredKey &&
    service?.credential.type === AgentVaultCredentialType.SshKey &&
    service.credential.hasCertificate;
  const headerRows = form.customHeaders
    .filter((header) => header.name)
    .map((header) => [`${header.name}:`, header.prefix ? `${header.prefix} ${MASK}` : MASK]);

  const substitutionRows = form.substitutions
    .filter((substitution) => substitution.placeholder)
    .map((substitution) => [
      substitution.placeholder,
      `\u2192 ${MASK}`,
      substitution.surfaces.length
        ? `in ${substitution.surfaces.map((surface) => SURFACE_LABELS[surface]).join(", ")}`
        : ""
    ]);

  const outcome = (
    value: string | undefined,
    canClear: boolean,
    field: TAgentVaultMemberProvidedField
  ) => {
    if (form.memberProvidedFields.includes(field)) return "Set by each member";
    // Nothing of the admin's carries over to a new credential type or a field taken back from members, so there is
    // no value to replace or clear.
    if (!isUpdate || form.credentialType !== storedType || storedMemberFields.includes(field)) {
      return value ? "Set" : "None";
    }
    if (value === UNCHANGED_SECRET) return "Unchanged";
    if (value) return "Replaced";
    return canClear ? "Cleared" : "Unchanged";
  };

  return (
    <div className="mb-4 flex flex-col gap-y-8">
      <DetailGroup>
        <DetailGroupHeader className="border-b border-border pb-2">详情</DetailGroupHeader>
        {isNative && (
          <div className="flex flex-wrap gap-x-8 gap-y-4">
            <Detail>
              <DetailLabel>名称</DetailLabel>
              <DetailValue>{form.name}</DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>主机</DetailLabel>
              <DetailValue className="break-all">{form.host.trim()}</DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>端口</DetailLabel>
              <DetailValue>{form.port.trim()}</DetailValue>
            </Detail>
            {hasDatabase(form.serviceType) && (
              <Detail>
                <DetailLabel>数据库</DetailLabel>
                <DetailValue className="break-all">{form.database.trim()}</DetailValue>
              </Detail>
            )}
            {hasDatabase(form.serviceType) && (
              <Detail>
                <DetailLabel>TLS</DetailLabel>
                <DetailValue>{tlsSummary()}</DetailValue>
              </Detail>
            )}
          </div>
        )}
        {isMcp && (
          <div className="flex flex-wrap gap-x-8 gap-y-4">
            <Detail>
              <DetailLabel>名称</DetailLabel>
              <DetailValue>{form.name}</DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>服务器 URL</DetailLabel>
              <DetailValue className="break-all">{form.serverUrl.trim()}</DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>传输</DetailLabel>
              <DetailValue>{TRANSPORT_LABELS[form.transport]}</DetailValue>
            </Detail>
          </div>
        )}
        {!isNative && !isMcp && (
          <div className="flex flex-wrap gap-x-8 gap-y-4">
            <Detail>
              <DetailLabel>名称</DetailLabel>
              <DetailValue>{form.name}</DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>主机</DetailLabel>
              <DetailValue>{form.hosts.join(", ")}</DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>方式</DetailLabel>
              <DetailValue>
                {isAllMethods(form.methods) ? "全部" : form.methods.join(", ")}
              </DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>路径</DetailLabel>
              <DetailValue>
                {form.pathPrefixes.length ? form.pathPrefixes.join(", ") : "全部"}
              </DetailValue>
            </Detail>
          </div>
        )}
        {form.description.trim() && (
          <Detail>
            <DetailLabel>描述</DetailLabel>
            <DetailValue>{form.description.trim()}</DetailValue>
          </Detail>
        )}
      </DetailGroup>

      <DetailGroup>
        <DetailGroupHeader className="border-b border-border pb-2">凭据</DetailGroupHeader>
        <div className="flex flex-wrap gap-x-8 gap-y-4">
          <Detail>
            <DetailLabel>类型</DetailLabel>
            <DetailValue>
              {isMcp && !isOAuth
                ? "Bearer 令牌"
                : credentialLabel(form.serviceType, form.credentialType)}
            </DetailValue>
          </Detail>
          {isOAuth && isOAuthVariableCredential(form) && (
            <Detail>
              <DetailLabel>OAuth 变量</DetailLabel>
              <DetailValue className="font-mono">
                {form.oauthVariableKey || storedOAuthVariableKey(service) || "未更改"}
              </DetailValue>
            </Detail>
          )}
          {!isMcp && isOAuthSettingsCredential(form) && (
            <Detail>
              <DetailLabel>提供商</DetailLabel>
              <DetailValue>
                {hostOf(
                  form.oauthSettings.serverUrl.trim() ||
                    form.oauthSettings.authorizationEndpoint.trim()
                )}
              </DetailValue>
            </Detail>
          )}
          {isOAuth && !isOAuthVariableCredential(form) && (
            <Detail>
              <DetailLabel>状态</DetailLabel>
              <DetailValue>{oauthStatusLabel(form, service)}</DetailValue>
            </Detail>
          )}
          {sends && (
            <Detail>
              <DetailLabel>发送</DetailLabel>
              <DetailValue>{sends}</DetailValue>
            </Detail>
          )}
          {isBasic && (
            <Detail>
              <DetailLabel>用户名</DetailLabel>
              <DetailValue>
                {outcome(form.username, true, AgentVaultVariableReferenceField.CredentialUsername)}
              </DetailValue>
            </Detail>
          )}
          {isSshKey && (
            <>
              <Detail>
                <DetailLabel>用户名</DetailLabel>
                <DetailValue>{keyOutcome(form.username ?? "", hasStoredKey)}</DetailValue>
              </Detail>
              <Detail>
                <DetailLabel>私钥</DetailLabel>
                <DetailValue>{keyOutcome(form.sshPrivateKey, hasStoredKey)}</DetailValue>
              </Detail>
              <Detail>
                <DetailLabel>证书</DetailLabel>
                <DetailValue>
                  {keyOutcome(
                    form.sshCertificate,
                    hasStoredCertificate,
                    form.sshCertificateRemoved
                  )}
                </DetailValue>
              </Detail>
            </>
          )}
          {form.credentialType !== AgentVaultCredentialType.Passthrough &&
            !isOAuth &&
            !isSshKey && (
              <Detail>
                <DetailLabel>{secretLabel}</DetailLabel>
                <DetailValue>
                  {outcome(form.secret, isBasic, AgentVaultVariableReferenceField.CredentialValue)}
                </DetailValue>
              </Detail>
            )}
        </div>
        {(headerRows.length > 0 || substitutionRows.length > 0) && (
          <div className="flex flex-col gap-3">
            {headerRows.length > 0 && (
              <CodeBlock
                label="自定义请求头"
                isCopyable={false}
                value={alignColumns(headerRows)}
              />
            )}
            {substitutionRows.length > 0 && (
              <CodeBlock
                label="替换"
                isCopyable={false}
                value={alignColumns(substitutionRows)}
              />
            )}
          </div>
        )}
      </DetailGroup>

      {isMcp && (
        <DetailGroup>
          <DetailGroupHeader className="border-b border-border pb-2">工具</DetailGroupHeader>
          <Detail className="w-full min-w-0">
            <DetailLabel>
              {isAllTools ? "允许" : `已允许 (${form.allowedTools.length})`}
            </DetailLabel>
            <DetailValue>
              {isAllTools ? "全部" : <ExpandableValueList values={form.allowedTools} />}
            </DetailValue>
          </Detail>
        </DetailGroup>
      )}

      {showHooks && (
        <DetailGroup>
          <DetailGroupHeader className="border-b border-border pb-2">钩子</DetailGroupHeader>
          {form.hook.hookId ? (
            <div className="flex flex-wrap gap-x-8 gap-y-4">
              <Detail>
                <DetailLabel>名称</DetailLabel>
                <DetailValue>{form.hook.hookName}</DetailValue>
              </Detail>
              <Detail>
                <DetailLabel>检查</DetailLabel>
                <DetailValue className="break-all">
                  {describeHookNarrowing(buildHookNarrowing(form.hook, form.serviceType)) ??
                    (isNative ? "所有连接" : "每次请求")}
                </DetailValue>
              </Detail>
            </div>
          ) : (
            <p className="text-sm text-muted">无 Hook</p>
          )}
        </DetailGroup>
      )}
    </div>
  );
};
