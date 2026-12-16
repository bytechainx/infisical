import { useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Combobox } from "@infisical/cipher/ui/combobox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { Field, FieldError, FieldLabel } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Inset } from "@infisical/cipher/ui/inset";
import { Stack } from "@infisical/cipher/ui/layout";
import { MultiSelect } from "@infisical/cipher/ui/multi-select";
import { Switch } from "@infisical/cipher/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@infisical/cipher/ui/tabs";
import { SmallText } from "@infisical/cipher/ui/text";
import { Tooltip } from "@infisical/cipher/ui/tooltip";
import { ArrowDownIcon, ArrowRightIcon, BotIcon } from "lucide-react";

import { ProxiedServiceSubstitutionSurface } from "./managed-proxy-enums";
import {
  HeaderRewritingMode,
  type TCredentialSourceForm,
  type TProxiedServiceForm
} from "./managed-proxy-schema";

import styles from "./flows.module.css";

export type ProxyErrors = Record<string, string>;
export type SourceOption = {
  value: string;
  label: string;
  meta?: string;
  disabled?: boolean;
};

const genPlaceholder = () =>
  `placeholder_${Array.from(
    { length: 12 },
    () => "abcdefghijklmnopqrstuvwxyz"[Math.floor(Math.random() * 26)]
  ).join("")}`;

const emptySource = (): TCredentialSourceForm => ({
  secretKey: "",
  dynamicSecretName: "",
  dynamicSecretField: ""
});

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
const SURFACE_OPTIONS = Object.values(ProxiedServiceSubstitutionSurface).map((value) => ({
  value,
  label: capitalize(value)
}));

const encodeSource = (source: TCredentialSourceForm) => {
  if (source.dynamicSecretName)
    return `dynamic:${source.dynamicSecretName}:${source.dynamicSecretField}`;
  return source.secretKey ? `secret:${source.secretKey}` : "";
};
const decodeSource = (value: string): TCredentialSourceForm => {
  if (value.startsWith("secret:")) return { ...emptySource(), secretKey: value.slice(7) };
  if (value.startsWith("dynamic:")) {
    const [, name, field] = value.split(":");
    return { secretKey: "", dynamicSecretName: name, dynamicSecretField: field };
  }
  return emptySource();
};

export function CredentialSource({
  label,
  value,
  options,
  invalid,
  onChange,
  onCreateSecret
}: {
  label: string;
  value: TCredentialSourceForm;
  options: SourceOption[];
  invalid?: boolean;
  onChange: (value: TCredentialSourceForm) => void;
  onCreateSecret: (query: string) => void;
}) {
  const selected = encodeSource(value);
  return (
    <Combobox
      label={label}
      mono
      value={selected}
      placeholder="选择密钥"
      emptyText="暂无可用密钥"
      invalid={invalid}
      options={[...(selected ? [{ value: "clear", label: "清除选择" }] : []), ...options]}
      onValueChange={(next) => onChange(next === "clear" ? emptySource() : decodeSource(next))}
      onCreate={(query) => onCreateSecret(query)}
    />
  );
}

export function CreateSecretDialog({
  open,
  suggestedKey,
  existing,
  onOpenChange,
  onSubmit
}: {
  open: boolean;
  suggestedKey: string;
  existing: string[];
  onOpenChange: (open: boolean) => void;
  onSubmit: (key: string, value: string) => void;
}) {
  const [key, setKey] = useState(suggestedKey);
  const [value, setValue] = useState("");
  const [errors, setErrors] = useState<{ key?: string; value?: string }>({});
  const submit = () => {
    const next = {
      key: key.trim() ? undefined : "Secret key is required",
      value: value ? undefined : "Secret value is required"
    };
    if (!next.key && existing.includes(key.trim()))
      next.key = "A secret with this key already exists at this path";
    setErrors(next);
    if (next.key || next.value) return;
    onSubmit(key.trim(), value);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>创建密钥</DialogTitle>
          <DialogDescription>
            密钥将在当前密钥路径下创建。
          </DialogDescription>
        </DialogHeader>
        <form
          id="proxy-create-secret"
          noValidate
          className={styles.form}
          onSubmit={(event) => {
            event.preventDefault();
            event.stopPropagation();
            submit();
          }}
        >
          <Field label="密钥" error={errors.key}>
            <Input
              mono
              autoFocus={!suggestedKey}
              value={key}
              placeholder="API_KEY"
              autoComplete="off"
              invalid={Boolean(errors.key)}
              onChange={(event) => setKey(event.target.value)}
            />
          </Field>
          <Field label="值" error={errors.value}>
            <Input
              type="password"
              autoFocus={Boolean(suggestedKey)}
              value={value}
              autoComplete="off"
              invalid={Boolean(errors.value)}
              onChange={(event) => setValue(event.target.value)}
            />
          </Field>
        </form>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button type="submit" form="proxy-create-secret">
            创建和使用
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function DetailsFields({
  form,
  errors,
  isDuplicateName,
  onChange
}: {
  form: TProxiedServiceForm;
  errors: ProxyErrors;
  isDuplicateName: boolean;
  onChange: (value: Partial<TProxiedServiceForm>) => void;
}) {
  let nameError = errors.name;
  if (!nameError && isDuplicateName)
    nameError = "A proxied service with this name already exists in this folder.";
  return (
    <>
      <Field
        label="服务名称"
        description="仅限小写字母、数字和连字符。"
        error={nameError}
      >
        <Input
          value={form.name}
          placeholder="stripe-api"
          autoComplete="off"
          invalid={Boolean(nameError)}
          onChange={(event) => onChange({ name: event.target.value })}
        />
      </Field>
      <div className={styles.valueField}>
        <div className={styles.labelRow}>
          <FieldLabel htmlFor="proxy-host-pattern">主机模式</FieldLabel>
          <Tooltip content="此服务代理其流量的主机。多个主机请用逗号分隔，例如：api.stripe.com, *.github.com/v1/*, internal.corp.com:8443">
            <span className={styles.hint}>
              <Icon name="info" size="var(--cipher-size-icon-small)" label="关于主机模式" />
            </span>
          </Tooltip>
        </div>
        <Input
          id="proxy-host-pattern"
          value={form.hostPattern}
          placeholder="api.stripe.com, *.github.com/v1/*"
          invalid={Boolean(errors.hostPattern)}
          onChange={(event) => onChange({ hostPattern: event.target.value })}
        />
        {errors.hostPattern && <FieldError>{errors.hostPattern}</FieldError>}
      </div>
      <Switch
        layout="row"
        label="已启用"
        description="关闭时，代理将停止中转此服务的流量。"
        checked={form.isEnabled}
        onCheckedChange={(isEnabled) => onChange({ isEnabled })}
      />
    </>
  );
}

type CreateSecretHandler = (query: string, apply: (secretKey: string) => void) => void;

export function HeaderFields({
  form,
  errors,
  sourceOptions,
  onChange,
  onCreateSecret
}: {
  form: TProxiedServiceForm;
  errors: ProxyErrors;
  sourceOptions: SourceOption[];
  onChange: (value: Partial<TProxiedServiceForm>) => void;
  onCreateSecret: CreateSecretHandler;
}) {
  const basicAuth = form.basicAuth ?? { username: emptySource(), password: emptySource() };
  const setHeader = (index: number, value: Partial<TProxiedServiceForm["headers"][number]>) =>
    onChange({
      headers: form.headers.map((row, i) => (i === index ? { ...row, ...value } : row))
    });
  const setBasic = (which: "username" | "password", value: TCredentialSourceForm) =>
    onChange({ basicAuth: { ...basicAuth, [which]: value } });
  return (
    <Tabs
      value={form.headerMode}
      variant="segmented"
      onValueChange={(value) => onChange({ headerMode: value as HeaderRewritingMode })}
    >
      <div className={styles.tabsHead}>
        <div>
          <p className={styles.label}>请求头重写</p>
          <SmallText muted>在每次请求中设置这些请求头。</SmallText>
        </div>
        <TabsList aria-label="请求头重写模式" variant="segmented">
          <TabsTrigger value={HeaderRewritingMode.Headers}>自定义请求头</TabsTrigger>
          <TabsTrigger value={HeaderRewritingMode.BasicAuth}>Basic 认证</TabsTrigger>
        </TabsList>
      </div>
      <TabsContent value={HeaderRewritingMode.Headers}>
        <Stack gap={12}>
          <div className={styles.panel}>
            {form.headers.length === 0 && (
              <SmallText muted className={styles.emptyNote}>
                尚未添加请求头。点击下方以添加。
              </SmallText>
            )}
            {form.headers.map((row, index) => {
              const nameError = errors[`headers.${index}.headerName`];
              const sourceError =
                errors[`headers.${index}.secretKey`] ??
                errors[`headers.${index}.dynamicSecretField`];
              return (
                // eslint-disable-next-line react/no-array-index-key
                <div key={index} className={styles.headerRow}>
                  <div className={styles.grow}>
                    {index === 0 && <span className={styles.miniLabel}>名称</span>}
                    <Input
                      aria-label={`标头 ${index + 1} 名称`}
                      value={row.headerName}
                      placeholder="授权"
                      invalid={Boolean(nameError)}
                      onChange={(event) => setHeader(index, { headerName: event.target.value })}
                    />
                    {nameError && <FieldError>{nameError}</FieldError>}
                  </div>
                  <div className={styles.prefixCell}>
                    {index === 0 && <span className={styles.miniLabel}>前缀</span>}
                    <Input
                      aria-label={`标头 ${index + 1} 前缀`}
                      value={row.headerPrefix ?? ""}
                      placeholder="Bearer"
                      onChange={(event) => setHeader(index, { headerPrefix: event.target.value })}
                    />
                  </div>
                  <div className={styles.grow}>
                    {index === 0 && <span className={styles.miniLabel}>值</span>}
                    <CredentialSource
                      label={`标头 ${index + 1} 值`}
                      value={row}
                      options={sourceOptions}
                      invalid={Boolean(sourceError)}
                      onChange={(source) => setHeader(index, source)}
                      onCreateSecret={(query) =>
                        onCreateSecret(query, (secretKey) =>
                          setHeader(index, { ...emptySource(), secretKey })
                        )
                      }
                    />
                    {sourceError && <FieldError>{sourceError}</FieldError>}
                  </div>
                  <span className={styles.rowAction} data-first={index === 0 || undefined}>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      icon="trash"
                      iconOnly
                      onClick={() =>
                        onChange({ headers: form.headers.filter((_, i) => i !== index) })
                      }
                    >
                      移除请求头
                    </Button>
                  </span>
                </div>
              );
            })}
          </div>
          <div>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              icon="plus"
              onClick={() =>
                onChange({
                  headers: [...form.headers, { ...emptySource(), headerName: "", headerPrefix: "" }]
                })
              }
            >
              添加请求头
            </Button>
          </div>
        </Stack>
      </TabsContent>
      <TabsContent value={HeaderRewritingMode.BasicAuth}>
        <div className={styles.panel} data-row="">
          {(["username", "password"] as const).map((which) => {
            const error =
              errors[`basicAuth.${which}.secretKey`] ??
              errors[`basicAuth.${which}.dynamicSecretField`];
            const label = which === "username" ? "Username" : "Password";
            return (
              <Field
                key={which}
                className={styles.grow}
                label={label}
                optional={which === "password"}
                error={error}
              >
                <CredentialSource
                  label={label}
                  value={basicAuth[which]}
                  options={sourceOptions}
                  invalid={Boolean(error)}
                  onChange={(source) => setBasic(which, source)}
                  onCreateSecret={(query) =>
                    onCreateSecret(query, (secretKey) =>
                      setBasic(which, { ...emptySource(), secretKey })
                    )
                  }
                />
              </Field>
            );
          })}
        </div>
      </TabsContent>
    </Tabs>
  );
}

export function SubstitutionFields({
  form,
  errors,
  sourceOptions,
  showCredentialError,
  onChange,
  onClearCredentialError,
  onCreateSecret
}: {
  form: TProxiedServiceForm;
  errors: ProxyErrors;
  sourceOptions: SourceOption[];
  showCredentialError: boolean;
  onChange: (value: Partial<TProxiedServiceForm>) => void;
  onClearCredentialError: () => void;
  onCreateSecret: CreateSecretHandler;
}) {
  const setRow = (index: number, value: Partial<TProxiedServiceForm["substitutions"][number]>) =>
    onChange({
      substitutions: form.substitutions.map((row, i) => (i === index ? { ...row, ...value } : row))
    });
  return (
    <Stack gap={12}>
      {showCredentialError && (
        <Alert tone="bad" title="至少添加一个凭据">
          代理服务至少需要一个请求头重写或替换规则。请在下方添加替换规则，或返回“请求头重写”。
        </Alert>
      )}
      {form.substitutions.length === 0 && (
        <div className={styles.panel}>
          <SmallText muted className={styles.emptyNote}>
            未添加替换项。点击下方添加。
          </SmallText>
        </div>
      )}
      {form.substitutions.map((row, index) => {
        const keyError = errors[`substitutions.${index}.placeholderKey`];
        const valueError = errors[`substitutions.${index}.placeholderValue`];
        const surfaceError = errors[`substitutions.${index}.surfaces`];
        const sourceError =
          errors[`substitutions.${index}.secretKey`] ??
          errors[`substitutions.${index}.dynamicSecretField`];
        return (
          // eslint-disable-next-line react/no-array-index-key
          <div key={index} className={styles.panel}>
            <div className={styles.sentence}>
              <span className={styles.muted}>设置</span>
              <span className={styles.envVar}>
                <Input
                  mono
                  aria-label={`替换项 ${index + 1} 环境变量`}
                  value={row.placeholderKey}
                  placeholder="ENV_VAR_NAME"
                  invalid={Boolean(keyError)}
                  onChange={(event) => setRow(index, { placeholderKey: event.target.value })}
                />
              </span>
              <Tooltip content="Infisical 会为您在 Agent 上设置此环境变量，用于保存占位符值。">
                <span className={styles.hint}>
                  <Icon
                    name="info"
                    size="var(--cipher-size-icon-small)"
                    label="关于环境变量"
                  />
                </span>
              </Tooltip>
              <span className={styles.muted}>到占位符</span>
              <span className={styles.grow}>
                <Input
                  mono
                  aria-label={`替换 ${index + 1} 占位符`}
                  value={row.placeholderValue}
                  placeholder="placeholder_value"
                  invalid={Boolean(valueError)}
                  onChange={(event) => setRow(index, { placeholderValue: event.target.value })}
                />
              </span>
              <Tooltip content="Agent 发送的用于替代真实密钥的值，代理会在传输过程中将其替换。已预填为类似真实凭据的格式以便通过客户端格式校验。如果您的客户端需要不同格式，请进行编辑。">
                <span className={styles.hint}>
                  <Icon
                    name="info"
                    size="var(--cipher-size-icon-small)"
                    label="关于占位符"
                  />
                </span>
              </Tooltip>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                icon="trash"
                iconOnly
                onClick={() =>
                  onChange({ substitutions: form.substitutions.filter((_, i) => i !== index) })
                }
              >
                移除替换规则
              </Button>
            </div>
            {(keyError || valueError) && (
              <FieldError errors={[{ message: keyError }, { message: valueError }]} />
            )}
            <div className={styles.sentence}>
              <span className={styles.muted}>并将其替换到</span>
              <div className={styles.grow}>
                <MultiSelect
                  label={`替换项 ${index + 1} 适用范围`}
                  options={SURFACE_OPTIONS}
                  value={row.surfaces}
                  placeholder="选择作用面"
                  invalid={Boolean(surfaceError)}
                  onChange={(value) =>
                    setRow(index, { surfaces: value as ProxiedServiceSubstitutionSurface[] })
                  }
                />
                {surfaceError && <FieldError>{surfaceError}</FieldError>}
              </div>
            </div>
            <div className={styles.sentence}>
              <span className={styles.muted}>，值为</span>
              <div className={styles.grow}>
                <CredentialSource
                  label={`替换 ${index + 1} 值`}
                  value={row}
                  options={sourceOptions}
                  invalid={Boolean(sourceError)}
                  onChange={(source) => setRow(index, source)}
                  onCreateSecret={(query) =>
                    onCreateSecret(query || row.placeholderKey, (secretKey) =>
                      setRow(index, { ...emptySource(), secretKey })
                    )
                  }
                />
                {sourceError && <FieldError>{sourceError}</FieldError>}
              </div>
            </div>
          </div>
        );
      })}
      <div>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          icon="plus"
          onClick={() => {
            onChange({
              substitutions: [
                ...form.substitutions,
                {
                  ...emptySource(),
                  placeholderKey: "",
                  placeholderValue: genPlaceholder(),
                  surfaces: []
                }
              ]
            });
            onClearCredentialError();
          }}
        >
          添加替换项
        </Button>
      </div>
    </Stack>
  );
}

const sourceText = (source?: TCredentialSourceForm) => {
  if (source?.dynamicSecretName)
    return source.dynamicSecretField
      ? `${source.dynamicSecretName} → ${source.dynamicSecretField}`
      : source.dynamicSecretName;
  return source?.secretKey || undefined;
};
const hasSource = (source?: TCredentialSourceForm) =>
  Boolean(source?.secretKey || source?.dynamicSecretName);

function Detail({
  label,
  value,
  mono
}: {
  label: string;
  value?: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div className={styles.detail}>
      <span className={styles.detailLabel}>{label}</span>
      <span className={styles.detailValue} data-mono={mono || undefined}>
        {value ?? <span className={styles.none}>无</span>}
      </span>
    </div>
  );
}

export function ReviewFields({ form }: { form: TProxiedServiceForm }) {
  const activeHeaders = form.headers.filter((row) => row.headerName && hasSource(row));
  return (
    <Stack gap={32}>
      <section className={styles.reviewGroup}>
        <p className={styles.reviewHead}>详情</p>
        <div className={styles.details}>
          <Detail label="名称" value={form.name} />
          <Detail label="主机模式" value={form.hostPattern} mono />
          <Detail
            label="状态"
            value={
              <Badge tone={form.isEnabled ? "ok" : "outline"}>
                {form.isEnabled ? "已启用" : "已禁用"}
              </Badge>
            }
          />
        </div>
      </section>
      <section className={styles.reviewGroup}>
        <p className={styles.reviewHead}>请求头重写</p>
        {form.headerMode === HeaderRewritingMode.BasicAuth ? (
          <div className={styles.details}>
            <Detail label="类型" value="Basic Auth" />
            <Detail label="用户名" value={sourceText(form.basicAuth?.username)} mono />
            <Detail label="密码" value={sourceText(form.basicAuth?.password)} mono />
          </div>
        ) : (
          <Stack gap={12}>
            {activeHeaders.length === 0 && <span className={styles.none}>无</span>}
            {activeHeaders.map((row) => (
              <div key={`${row.headerName}-${encodeSource(row)}`} className={styles.details}>
                <Detail
                  label="请求头"
                  value={
                    row.headerPrefix ? `${row.headerName}: ${row.headerPrefix} …` : row.headerName
                  }
                  mono
                />
                <Detail label="值" value={sourceText(row)} mono />
              </div>
            ))}
          </Stack>
        )}
      </section>
      <section className={styles.reviewGroup}>
        <p className={styles.reviewHead}>替换</p>
        <Stack gap={12}>
          {form.substitutions.length === 0 && <span className={styles.none}>无</span>}
          {form.substitutions.map((row) => (
            <div key={`${row.placeholderKey}-${encodeSource(row)}`} className={styles.details}>
              <Detail label="环境变量" value={row.placeholderKey} mono />
              <Detail
                label="替换位置"
                value={row.surfaces.length ? row.surfaces.map(capitalize).join(", ") : undefined}
              />
              <Detail label="值" value={sourceText(row)} mono />
            </div>
          ))}
        </Stack>
      </section>
    </Stack>
  );
}

const truncate = (value: string, max = 16) =>
  value.length > max ? `${value.slice(0, max)}…` : value;

export function SubstitutionDiagram({ form }: { form: TProxiedServiceForm }) {
  const example = form.substitutions.find((row) => row.placeholderKey) ?? form.substitutions[0];
  const envVar = example?.placeholderKey || "API_KEY";
  const placeholder = truncate(example?.placeholderValue || "sk-xxxxxxxxxxxx");
  const connector = (label: string) => (
    <div className={styles.connector}>
      <Icon icon={ArrowDownIcon} size={12} />
      <span>{label}</span>
    </div>
  );
  return (
    <div className={styles.diagram}>
      <div className={styles.labelRow}>
        <span className={styles.diagramTitle}>传输中</span>
        <Tooltip content="当智能体通过 infisical secrets agent-proxy connect 启动时，Infisical 会将每个占位符设置为其环境变量。智能体在请求中发送占位符，代理会在传输过程中将其替换为真实密钥。">
          <span className={styles.hint}>
            <Icon
              name="info"
              size="var(--cipher-size-icon-caption)"
              label="关于 Agent 代理"
            />
          </span>
        </Tooltip>
      </div>
      <Inset className={styles.node}>
        <span className={styles.nodeTitle}>
          <Icon icon={BotIcon} size="var(--cipher-size-icon-small)" />
          您的 Agent
        </span>
        <code className={styles.nodeCode}>{`${envVar}=${placeholder}`}</code>
        <span className={styles.nodeNote}>
          Infisical 会将此环境变量设置为一个逼真的伪造值。
        </span>
      </Inset>
      {connector("Agent sends the placeholder in its request")}
      <Inset className={styles.node} data-accent="">
        <span className={styles.nodeTitle}>
          <Icon name="proxy" size="var(--cipher-size-icon-small)" />
          Agent Proxy
        </span>
        <span className={styles.nodeCode}>
          <s>{placeholder}</s>
          <Icon icon={ArrowRightIcon} size="var(--cipher-size-icon-caption)" />
          真实密钥
        </span>
        <span className={styles.nodeNote}>将占位符替换为真实密钥。</span>
      </Inset>
      {connector("Forwards the real request")}
      <Inset className={styles.node}>
        <span className={styles.nodeTitle}>
          <Icon name="globe" size="var(--cipher-size-icon-small)" />
          外部服务
        </span>
        <span className={styles.nodeNote}>
          接收真实凭据。您的 Agent 从未持有过它。
        </span>
      </Inset>
    </div>
  );
}
