import { useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import { Button } from "@infisical/cipher/ui/button";
import { Checkbox } from "@infisical/cipher/ui/checkbox";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { Select } from "@infisical/cipher/ui/select";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import { Snippet } from "@infisical/cipher/ui/snippet";

import { useV4Adapter } from "../../data/adapters";
import { failed, saved } from "../toast";

import styles from "./tokens-roles.module.css";

const apiTokenExpiry = [
  { label: "1 天", value: "86400" },
  { label: "7 天", value: "604800" },
  { label: "1 个月", value: "2592000" },
  { label: "6 个月", value: "15552000" },
  { label: "12 个月", value: "31104000" },
  { label: "从不", value: "never" }
];

type Scope = { key: number; environment: string; secretPath: string };

const trimPath = (path: string) =>
  path.at(-1) === "/" && path.length > 1 ? path.slice(0, -1) : path;

const randomHex = (bytes: number) =>
  Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");

export const ServiceTokenCreateSheet = ({
  projectId,
  open,
  onOpenChange
}: {
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const access = useV4Adapter("access");
  const project = access.useProject(projectId);
  const createToken = access.useCreateServiceToken();
  const environments = (project.data?.environments ?? []).map((environment) => ({
    value: environment.slug,
    label: environment.name
  }));
  const defaultEnvironment = environments[0]?.value ?? "";
  const newScope = (key: number): Scope => ({
    key,
    environment: defaultEnvironment,
    secretPath: "/"
  });
  const [name, setName] = useState("");
  const [scopes, setScopes] = useState<Scope[]>(() => [newScope(0)]);
  const [expiresIn, setExpiresIn] = useState(apiTokenExpiry[0].value);
  const [write, setWrite] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const [token, setToken] = useState("");

  const reset = () => {
    setName("");
    setScopes([newScope(0)]);
    setExpiresIn(apiTokenExpiry[0].value);
    setWrite(false);
    setSubmitted(false);
    setToken("");
  };
  const close = () => {
    reset();
    onOpenChange(false);
  };

  const nameError = name.length > 100 ? "Name must be 100 characters or fewer" : undefined;
  const pathError = (scope: Scope) =>
    submitted && !scope.secretPath ? "Secret path cannot be empty" : undefined;
  const environmentError = (scope: Scope) =>
    submitted && !(scope.environment || defaultEnvironment) ? "Select an environment" : undefined;
  const setScope = (key: number, patch: Partial<Scope>) =>
    setScopes((current) => current.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  const isOnlyScope = scopes.length === 1;

  const submit = async () => {
    setSubmitted(true);
    const resolved = scopes.map((scope) => ({
      environment: scope.environment || defaultEnvironment,
      secretPath: trimPath(scope.secretPath)
    }));
    if (nameError || resolved.some((scope) => !scope.secretPath || !scope.environment)) return;
    setPending(true);
    try {
      const { serviceToken } = await createToken.mutateAsync({
        encryptedKey: "",
        iv: "",
        tag: "",
        scopes: resolved,
        expiresIn: expiresIn === "never" ? 0 : Number(expiresIn),
        name,
        workspaceId: projectId,
        randomBytes: randomHex(16),
        permissions: write ? ["read", "write"] : ["read"]
      });
      setToken(serviceToken);
      saved("Successfully created a service token");
    } catch (error) {
      failed("Failed to create service token", error);
    } finally {
      setPending(false);
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <SheetContent size="lg" pending={pending}>
        <SheetHeader>
          <SheetTitle>
            {project.data ? `为 ${project.data.name} 添加服务令牌` : "添加服务令牌"}
          </SheetTitle>
          <SheetDescription>令牌仅显示一次。请将其保存在安全的地方。</SheetDescription>
        </SheetHeader>
        {token ? (
          <SheetBody>
            <Stack gap={16}>
              <Field label="复制您的服务令牌" wide>
                <Snippet
                  value={token}
                  label="服务令牌"
                  copyLabel="Copy service token"
                  size="md"
                />
              </Field>
              <Alert tone="info" title="立即复制此令牌">
                关闭此弹窗后，您将无法再次查看此服务令牌。
              </Alert>
            </Stack>
          </SheetBody>
        ) : (
          <SheetBody>
            <form
              id="add-service-token-form"
              autoComplete="off"
              onSubmit={(event) => {
                event.preventDefault();
                submit();
              }}
            >
              <Stack gap={16}>
                <Field label="服务令牌名称" error={nameError} wide>
                  <Input
                    autoFocus
                    placeholder="输入您的令牌名称"
                    value={name}
                    invalid={Boolean(nameError)}
                    onChange={(event) => setName(event.target.value)}
                  />
                </Field>
                <Stack gap={12} align="start">
                  {scopes.map((scope, index) => (
                    <div key={scope.key} className={styles.scopeRow}>
                      <Field
                        label={index === 0 ? "环境" : undefined}
                        error={environmentError(scope)}
                      >
                        <Combobox
                          label="环境"
                          placeholder="选择环境"
                          value={scope.environment || defaultEnvironment}
                          options={environments}
                          loading={project.isPending}
                          onChange={(environment) => setScope(scope.key, { environment })}
                        />
                      </Field>
                      <Field
                        label={index === 0 ? "密钥路径" : undefined}
                        error={pathError(scope)}
                      >
                        <Input
                          aria-label="密钥路径"
                          placeholder="可为 /, /nested/**, /**/deep"
                          value={scope.secretPath}
                          invalid={Boolean(pathError(scope))}
                          onChange={(event) =>
                            setScope(scope.key, { secretPath: event.target.value })
                          }
                        />
                      </Field>
                      <div className={index === 0 ? styles.firstRowAction : styles.rowAction}>
                        <Button
                          variant="ghost"
                          size="icon"
                          icon="trash"
                          iconOnly
                          disabledReason={
                            isOnlyScope ? "At least one scope is required" : undefined
                          }
                          onClick={() =>
                            setScopes((current) => current.filter((s) => s.key !== scope.key))
                          }
                        >
                          移除范围
                        </Button>
                      </div>
                    </div>
                  ))}
                  <Button
                    variant="ghost"
                    size="xs"
                    icon="plus"
                    onClick={() =>
                      setScopes((current) => [
                        ...current,
                        newScope(Math.max(...current.map((s) => s.key)) + 1)
                      ])
                    }
                  >
                    添加作用域
                  </Button>
                </Stack>
                <Field label="过期时间" wide>
                  <Select
                    label="过期时间"
                    placeholder="选择过期时间"
                    value={expiresIn}
                    options={apiTokenExpiry}
                    onChange={setExpiresIn}
                  />
                </Field>
                <Field label="权限" group>
                  <Stack gap={8}>
                    <Checkbox label="读取（默认）" checked disabled />
                    <Checkbox label="写入（可选）" checked={write} onChange={setWrite} />
                  </Stack>
                </Field>
              </Stack>
            </form>
          </SheetBody>
        )}
        <SheetFooter>
          <Inline gap={8} justify="end">
            {token ? (
              <Button variant="primary" onClick={close}>
                完成
              </Button>
            ) : (
              <>
                <Button
                  variant="outline"
                  disabledReason={pending ? "Wait for the token to be created" : undefined}
                  onClick={close}
                >
                  取消
                </Button>
                <Button
                  variant="accent"
                  type="submit"
                  form="add-service-token-form"
                  loading={pending}
                >
                  创建
                </Button>
              </>
            )}
          </Inline>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
};
