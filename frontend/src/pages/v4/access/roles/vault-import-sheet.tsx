import { useEffect, useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import { Button } from "@infisical/cipher/ui/button";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { Field } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Inline } from "@infisical/cipher/ui/layout";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import { Textarea } from "@infisical/cipher/ui/textarea";

import {
  analyzeVaultPolicy,
  type PolicyBlock,
  type PolicyLine
} from "@app/pages/project/RoleDetailsBySlugPage/components/VaultPolicyAnalyzer.utils";
import { parseVaultPolicyToInfisical } from "@app/pages/project/RoleDetailsBySlugPage/components/VaultPolicyImportModal.utils";

import { useV4Adapter } from "../../data/adapters";
import { toast } from "../toast";
import { fromFlatRules, type RolePermissions } from "./permissions-model";

import styles from "./roles.module.css";

const PLACEHOLDER = `path "secret/data/prod/app/*" {
  capabilities = ["create", "read", "update", "delete"]
}

path "secret/metadata/prod/*" {
  capabilities = ["list"]
}`;

const VaultPolicyPreview = ({ blocks, lines }: { blocks: PolicyBlock[]; lines: PolicyLine[] }) => {
  const blockMap = new Map(blocks.map((block) => [block.id, block]));
  return (
    <div className={styles.preview} data-scroll-fade="y">
      {lines.map((line) => {
        const block = line.belongsToBlock ? blockMap.get(line.belongsToBlock) : undefined;
        const inBlock = line.type === "part-of-block" && block;
        let tone: "ok" | "bad" | undefined;
        if (inBlock) tone = block.canTranslate ? "ok" : "bad";
        const showIndicator = inBlock && line.lineNumber === block.startLine;
        return (
          <div key={line.id}>
            {showIndicator && (
              <div className={styles.previewIndicator} data-tone={tone}>
                <Icon name={block.canTranslate ? "check-c" : "alert-c"} size={12} />
                {block.canTranslate ? "可翻译" : block.reason || "无法翻译"}
              </div>
            )}
            <div
              className={styles.previewLine}
              data-tone={tone}
              data-comment={line.type === "comment" || undefined}
            >
              {line.text || " "}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const VaultImportSheet = ({
  open,
  onOpenChange,
  connections,
  permissions,
  onApply
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  connections: readonly { id: string; name: string }[];
  permissions: RolePermissions;
  onApply: (permissions: RolePermissions) => void;
}) => {
  const access = useV4Adapter("access");
  const [connectionId, setConnectionId] = useState<string | undefined>(
    connections.length === 1 ? connections[0].id : undefined
  );
  const [namespace, setNamespace] = useState<string>();
  const [policy, setPolicy] = useState<string>();
  const [hcl, setHcl] = useState("");
  const [analysis, setAnalysis] = useState<{ blocks: PolicyBlock[]; lines: PolicyLine[] }>();

  const { data: namespaces } = access.useVaultNamespaces(connectionId);
  const { data: policies } = access.useVaultPolicies(Boolean(namespace), namespace, connectionId);
  const { data: mounts } = access.useVaultMounts(Boolean(namespace), namespace, connectionId);

  useEffect(() => {
    if (!hcl.trim() || !mounts?.length) {
      setAnalysis(undefined);
      return undefined;
    }
    const timeout = window.setTimeout(() => setAnalysis(analyzeVaultPolicy(hcl, mounts)), 300);
    return () => window.clearTimeout(timeout);
  }, [hcl, mounts]);

  const close = () => {
    setNamespace(undefined);
    setPolicy(undefined);
    setHcl("");
    onOpenChange(false);
  };

  const translate = () => {
    if (!hcl.trim()) {
      toast({ tone: "bad", title: "请提供 Vault HCL 策略" });
      return;
    }
    if (!connectionId) {
      toast({ tone: "bad", title: "请选择应用连接" });
      return;
    }
    if (!mounts?.length) {
      toast({
        tone: "bad",
        title: "未找到 Vault 挂载点。请确保已配置 KV 密钥引擎。"
      });
      return;
    }
    const parsed = parseVaultPolicyToInfisical(hcl, mounts) as Record<
      string,
      Record<string, unknown>[] | undefined
    >;
    const subjects = Object.entries(parsed).filter(([, rules]) => rules?.length);
    if (!subjects.length) {
      toast({
        tone: "neutral",
        title:
          "策略中未找到可转换的权限。请确保策略包含 KV 密钥路径（例如 secret/data/*、secret/metadata/*）。"
      });
      return;
    }
    const next = { ...permissions };
    subjects.forEach(([subject, rules]) => {
      next[subject] = [...(next[subject] ?? []), ...fromFlatRules(rules ?? [])];
    });
    onApply(next);
    toast({ tone: "neutral", title: "Vault 策略已转换并预填" });
    close();
  };

  let emptyPreview = <p>输入策略以查看转换预览</p>;
  if (!namespace) emptyPreview = <p>选择命名空间以启用预览</p>;
  else if (!mounts?.length)
    emptyPreview = (
      <div>
        <p className={styles.warningText}>未找到 KV 挂载点</p>
        <p>策略转换需要 KV 挂载。</p>
      </div>
    );

  return (
    <Sheet open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <SheetContent className={styles.vaultSheet}>
        <SheetHeader>
          <SheetTitle>从 HashiCorp Vault 导入</SheetTitle>
          <SheetDescription>
            将 Vault HCL 策略转换为 Infisical 权限。
          </SheetDescription>
        </SheetHeader>
        <SheetBody>
          <div className={styles.vaultBody}>
            <Alert tone="info" title="策略转换工作原理">
              <p>
                仅转换 KV 挂载。挂载点后的第一个路径段将作为环境（<code>secret/data/prod/app</code> 变为 env <code>prod</code>，路径{" "}
                <code>/app</code>）。Capabilities 与通配符将映射为 Infisical 权限与 glob 模式。
              </p>
            </Alert>
            <Field label="应用连接">
              <Combobox
                label="应用连接"
                placeholder="选择应用连接..."
                value={connectionId}
                options={connections.map((item) => ({ value: item.id, label: item.name }))}
                onChange={(value) => {
                  setConnectionId(value);
                  setNamespace(undefined);
                  setPolicy(undefined);
                  setHcl("");
                }}
              />
            </Field>
            <Field label="命名空间">
              <Combobox
                label="命名空间"
                placeholder={
                  connectionId ? "选择命名空间..." : "请先选择一个应用连接..."
                }
                disabledReason={connectionId ? undefined : "Select an app connection first"}
                value={namespace}
                options={(namespaces ?? []).map((item) => ({
                  value: item.name,
                  label: item.name === "/" ? "root" : item.name
                }))}
                onChange={(value) => {
                  setNamespace(value);
                  setPolicy(undefined);
                }}
              />
            </Field>
            <Field
              label="选择 Vault 策略"
              optional
              description="将填充下方的 HCL 编辑器。如需粘贴自定义内容，可跳过此步。"
            >
              <Combobox
                label="选择 Vault 策略"
                placeholder="选择要导入的策略..."
                disabledReason={namespace ? undefined : "Select a namespace first"}
                value={policy}
                options={(policies ?? []).map((item) => ({
                  value: item.name,
                  label: item.name
                }))}
                onChange={(value) => {
                  setPolicy(value);
                  setHcl(policies?.find((item) => item.name === value)?.rules ?? "");
                }}
              />
            </Field>
            <div className={styles.vaultGrid}>
              <Field label="Vault HCL 策略">
                <Textarea
                  mono
                  id="vault-hcl-policy"
                  rows={16}
                  value={hcl}
                  placeholder={PLACEHOLDER}
                  spellCheck={false}
                  onChange={(event) => setHcl(event.target.value)}
                />
              </Field>
              <div className={styles.previewField}>
                <span className={styles.previewLabel}>翻译预览</span>
                {analysis ? (
                  <VaultPolicyPreview blocks={analysis.blocks} lines={analysis.lines} />
                ) : (
                  <div className={styles.previewEmpty}>{emptyPreview}</div>
                )}
              </div>
            </div>
          </div>
        </SheetBody>
        <SheetFooter>
          <Inline gap={8} justify="end">
            <Button variant="ghost" onClick={close}>
              取消
            </Button>
            <Button
              variant="primary"
              disabledReason={
                (!namespace && "Select a namespace first") ||
                (!mounts && "Loading Vault mounts") ||
                (!hcl.trim() && "Enter a policy first") ||
                undefined
              }
              onClick={translate}
            >
              翻译并应用
            </Button>
          </Inline>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
};
