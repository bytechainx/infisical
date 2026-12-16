import { useEffect, useState } from "react";
import { useFormContext } from "react-hook-form";
import { InfoIcon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Combobox,
  Field,
  FieldDescription,
  FieldLabel,
  FieldTitle,
  OrgIcon,
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SubOrgIcon,
  TextArea
} from "@app/components/v3";
import { ProjectPermissionSub, useOrganization } from "@app/context";
import { useScopeVariant } from "@app/hooks";
import { TAvailableAppConnection } from "@app/hooks/api/appConnections/types";
import {
  useGetVaultMounts,
  useGetVaultNamespaces,
  useGetVaultPolicies
} from "@app/hooks/api/migration/queries";

import { TFormSchema } from "./ProjectRoleModifySection.utils";
import { analyzeVaultPolicy, PolicyBlock, PolicyLine } from "./VaultPolicyAnalyzer.utils";
import { parseVaultPolicyToInfisical } from "./VaultPolicyImportModal.utils";
import { VaultPolicyPreview } from "./VaultPolicyPreview";

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  appConnections: TAvailableAppConnection[];
};

type ContentProps = {
  onClose: () => void;
  appConnections: TAvailableAppConnection[];
};

const defaultVaultConnectionId = (appConnections: TAvailableAppConnection[]) =>
  appConnections.length === 1 ? appConnections[0].id : null;

const Content = ({ onClose, appConnections }: ContentProps) => {
  const scopeVariant = useScopeVariant();
  const rootForm = useFormContext<TFormSchema>();
  const hasAppConnections = appConnections.length > 0;
  const { isSubOrganization } = useOrganization();
  const [selectedConnectionId, setSelectedConnectionId] = useState<string | null>(
    defaultVaultConnectionId(appConnections)
  );
  const [selectedNamespace, setSelectedNamespace] = useState<string | null>(null);
  const [selectedPolicy, setSelectedPolicy] = useState<string | null>(null);
  const [hclPolicy, setHclPolicy] = useState<string>("");
  const [shouldFetchPolicies, setShouldFetchPolicies] = useState(false);
  const [shouldFetchMounts, setShouldFetchMounts] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<{
    blocks: PolicyBlock[];
    lines: PolicyLine[];
  } | null>(null);

  const activeConnectionId = hasAppConnections ? (selectedConnectionId ?? undefined) : undefined;
  const needsConnection = hasAppConnections && !selectedConnectionId;

  const { data: namespaces, isLoading: isLoadingNamespaces } =
    useGetVaultNamespaces(activeConnectionId);

  const { data: policies, isLoading: isLoadingPolicies } = useGetVaultPolicies(
    shouldFetchPolicies,
    selectedNamespace ?? undefined,
    activeConnectionId
  );
  const { data: mounts, isLoading: isLoadingMounts } = useGetVaultMounts(
    shouldFetchMounts,
    selectedNamespace ?? undefined,
    activeConnectionId
  );

  const handleConnectionChange = (id: string | null) => {
    setSelectedConnectionId(id);
    setSelectedNamespace(null);
    setSelectedPolicy(null);
    setHclPolicy("");
    setAnalysisResult(null);
    setShouldFetchMounts(false);
    setShouldFetchPolicies(false);
  };

  const handleNamespaceChange = (ns: string | null) => {
    setSelectedNamespace(ns);
    setSelectedPolicy(null);
  };

  useEffect(() => {
    if (selectedNamespace) {
      setShouldFetchPolicies(true);
      setShouldFetchMounts(true);
    }
  }, [selectedNamespace]);

  useEffect(() => {
    if (selectedPolicy && policies) {
      const policy = policies.find((p) => p.name === selectedPolicy);
      if (policy) {
        setHclPolicy(policy.rules);
      }
    }
  }, [selectedPolicy, policies]);

  useEffect(() => {
    if (!hclPolicy.trim() || !mounts || mounts.length === 0) {
      setAnalysisResult(null);
      return undefined;
    }

    const timeoutId = setTimeout(() => {
      const result = analyzeVaultPolicy(hclPolicy, mounts);
      setAnalysisResult(result);
    }, 300);

    return () => {
      clearTimeout(timeoutId);
    };
  }, [hclPolicy, mounts]);

  const renderEmptyState = () => {
    if (!selectedNamespace) {
      return (
        <div>
          <p>选择命名空间以启用预览</p>
        </div>
      );
    }

    if (isLoadingMounts) {
      return <div>正在加载挂载点...</div>;
    }

    if (!mounts || mounts.length === 0) {
      return (
        <div>
          <p className="font-medium text-warning">未找到 KV 挂载点</p>
          <p className="mt-1 text-xs">此命名空间未配置 KV 密钥引擎。</p>
          <p className="mt-1 text-xs">策略转换需要 KV 挂载。</p>
        </div>
      );
    }

    return <div>输入策略以查看转换预览</div>;
  };

  const handleTranslateAndApply = () => {
    if (!hclPolicy.trim()) {
      createNotification({ type: "error", text: "请提供 Vault HCL 策略" });
      return;
    }

    if (hasAppConnections && !selectedConnectionId) {
      createNotification({ type: "error", text: "请选择应用连接" });
      return;
    }

    if (!mounts || mounts.length === 0) {
      createNotification({
        type: "error",
        text: "未找到 Vault 挂载点。请确保已配置 KV 密钥引擎。"
      });
      return;
    }

    try {
      const parsedPermissions = parseVaultPolicyToInfisical(hclPolicy, mounts);

      if (!parsedPermissions || Object.keys(parsedPermissions).length === 0) {
        createNotification({
          type: "warning",
          text: "策略中未找到可转换的权限。请确保策略包含 KV 密钥路径（例如 secret/data/*、secret/metadata/*）。"
        });
        return;
      }

      (Object.keys(parsedPermissions) as ProjectPermissionSub[]).forEach((subjectKey) => {
        const value = parsedPermissions[subjectKey];
        if (!value) return;

        const existingValue = rootForm.getValues(`permissions.${subjectKey}`) as unknown[];

        if (Array.isArray(existingValue) && existingValue.length > 0) {
          rootForm.setValue(`permissions.${subjectKey}`, [...existingValue, ...value] as never, {
            shouldDirty: true,
            shouldTouch: true,
            shouldValidate: true
          });
        } else {
          rootForm.setValue(`permissions.${subjectKey}`, value as never, {
            shouldDirty: true,
            shouldTouch: true,
            shouldValidate: true
          });
        }
      });

      createNotification({
        type: "info",
        text: "Vault 策略已转换并预填"
      });

      onClose();
    } catch (err) {
      console.error("Translation error:", err);
      createNotification({
        type: "error",
        text: "转换策略失败。请检查 HCL 格式。"
      });
    }
  };

  return (
    <>
      <div className="min-h-0 thin-scrollbar flex-1 space-y-4 overflow-y-auto p-4">
        <Alert variant="info">
          <InfoIcon />
          <AlertTitle>策略转换工作原理</AlertTitle>
          <AlertDescription>
            <div className="space-y-1.5">
              <p>
                通过识别 KV 密钥引擎挂载点并解析路径结构来提取环境和密钥路径，从而转换策略。
              </p>
              <p>
                <strong>关键假设：</strong> 挂载点后的第一个路径段将视为环境（例如 <code className="text-xs">secret/data/prod/app</code> → 环境： <code className="text-xs">prod</code>，路径：{" "}
                <code className="text-xs">/app</code>）。Vault 的 Capabilities 和通配符将自动映射为等效的 Infisical 权限和 glob 模式。
              </p>
            </div>
          </AlertDescription>
        </Alert>

        {hasAppConnections && (
          <Field>
            <FieldLabel htmlFor="vault-app-connection">应用连接</FieldLabel>
            <Combobox
              id="vault-app-connection"
              value={
                appConnections.find((connection) => connection.id === selectedConnectionId) ?? null
              }
              onValueChange={(connection) => handleConnectionChange(connection?.id ?? null)}
              options={appConnections}
              getOptionValue={(option) => option.id}
              getOptionLabel={(option) => option.name}
              placeholder="选择应用连接..."
              searchPlaceholder="搜索应用连接..."
              searchAriaLabel="Search app connections"
              emptyMessage="未找到应用连接。"
              modal
              renderOption={(option) => (
                <div className="flex min-w-0 items-center justify-between gap-2">
                  <span className="truncate">{option.name}</span>
                  {!option.projectId && (
                    <Badge variant={isSubOrganization ? "sub-org" : "org"}>
                      {isSubOrganization ? <SubOrgIcon /> : <OrgIcon />}
                      {isSubOrganization ? "子组织" : "组织"}
                    </Badge>
                  )}
                </div>
              )}
            />
            <FieldDescription>
              您在此项目中可用的 HashiCorp Vault 应用连接。
            </FieldDescription>
          </Field>
        )}

        <Field>
          <FieldLabel htmlFor="vault-namespace">命名空间</FieldLabel>
          <Combobox
            id="vault-namespace"
            value={namespaces?.find((namespace) => namespace.name === selectedNamespace) ?? null}
            onValueChange={(namespace) => handleNamespaceChange(namespace?.name ?? null)}
            options={namespaces ?? []}
            getOptionValue={(option) => option.name}
            getOptionLabel={(option) => (option.name === "/" ? "root" : option.name)}
            isDisabled={isLoadingNamespaces || needsConnection}
            isLoading={isLoadingNamespaces}
            placeholder={
              needsConnection ? "请先选择一个应用连接..." : "选择命名空间..."
            }
            searchPlaceholder="搜索命名空间..."
            searchAriaLabel="Search Vault namespaces"
            emptyMessage="未找到 Vault 命名空间。"
            modal
          />
          <FieldDescription>
            选择用于获取策略及 KV 挂载信息以进行转换的 Vault 命名空间。
          </FieldDescription>
        </Field>

        <Field>
          <FieldLabel htmlFor="vault-policy">选择 Vault 策略（可选）</FieldLabel>
          <Combobox
            id="vault-policy"
            value={
              selectedPolicy ? (policies?.find((p) => p.name === selectedPolicy) ?? null) : null
            }
            onValueChange={(policy) => setSelectedPolicy(policy.name)}
            onClear={() => setSelectedPolicy(null)}
            options={policies ?? []}
            getOptionValue={(option) => option.name}
            getOptionLabel={(option) => option.name}
            isDisabled={isLoadingPolicies}
            isLoading={isLoadingPolicies}
            placeholder="选择要导入的策略..."
            searchPlaceholder="搜索 Vault 策略..."
            searchAriaLabel="Search Vault policies"
            clearAriaLabel="Clear Vault policy"
            emptyMessage="未找到 Vault 策略。"
            modal
          />
          <FieldDescription>
            选择一个策略以自动填充下方的 HCL 编辑器，或跳过并粘贴您自己的策略。
          </FieldDescription>
        </Field>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="vault-hcl-policy">Vault HCL 策略</FieldLabel>
            <TextArea
              id="vault-hcl-policy"
              value={hclPolicy}
              onChange={(e) => setHclPolicy(e.target.value)}
              placeholder={`path "secret/data/prod/app/*" {
  capabilities = ["create", "read", "update", "delete"]
}

path "secret/metadata/prod/*" {
  capabilities = ["list"]
}`}
              rows={20}
              className="h-80 resize-none px-4 py-2 font-mono text-xs leading-6 xl:h-[30rem]"
            />
            <FieldDescription>
              在此处粘贴您的 HCL 策略，或从上方下拉菜单中选择。
            </FieldDescription>
          </Field>

          <Field>
            <FieldTitle>翻译预览</FieldTitle>
            {analysisResult ? (
              <VaultPolicyPreview blocks={analysisResult.blocks} lines={analysisResult.lines} />
            ) : (
              <div className="flex h-80 items-center justify-center rounded-md border border-border bg-container p-4 text-center text-sm text-muted xl:h-[30rem]">
                {renderEmptyState()}
              </div>
            )}
          </Field>
        </div>
      </div>

      <SheetFooter className="justify-end border-t">
        <SheetClose asChild>
          <Button variant="ghost">取消</Button>
        </SheetClose>
        <Button
          variant={scopeVariant}
          onClick={handleTranslateAndApply}
          isDisabled={!hclPolicy.trim() || isLoadingMounts || !mounts}
        >
          翻译并应用
        </Button>
      </SheetFooter>
    </>
  );
};

export const VaultPolicyImportModal = ({ isOpen, onOpenChange, appConnections }: Props) => {
  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent className="w-[calc(100vw-2rem)] sm:max-w-5xl">
        <SheetHeader>
          <SheetTitle>从 HashiCorp Vault 导入</SheetTitle>
          <SheetDescription>
            从您的 Vault 命名空间中选择策略，或粘贴您自己的 HCL 策略，将其转换为 Infisical 权限。
          </SheetDescription>
        </SheetHeader>
        <Content onClose={() => onOpenChange(false)} appConnections={appConnections} />
      </SheetContent>
    </Sheet>
  );
};
