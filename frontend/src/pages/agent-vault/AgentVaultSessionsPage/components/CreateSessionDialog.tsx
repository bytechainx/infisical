import { ReactNode, useMemo, useState } from "react";
import { SiGo, SiPython, SiTypescript } from "react-icons/si";
import { Link } from "@tanstack/react-router";
import axios from "axios";
import {
  BoxIcon,
  ExternalLinkIcon,
  PackageIcon,
  TerminalIcon,
  TriangleAlertIcon,
  UserIcon
} from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  Button,
  CodeBlock,
  Combobox,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  Item,
  ItemMedia,
  ItemTitle,
  ProviderIcon,
  Tabs,
  TabsList,
  TabsTrigger
} from "@app/components/v3";
import {
  ProjectPermissionAgentVaultProxyActions,
  ProjectPermissionIdentityActions,
  ProjectPermissionSub,
  useOrganization,
  useProject,
  useProjectPermission,
  useUser
} from "@app/context";
import { useDebounce } from "@app/hooks";
import {
  CREATE_SESSION_HANDLED_ERROR_CODES,
  useCreateAgentVaultSession,
  useListAgentVaultAccessBundles,
  useListAgentVaultProxies
} from "@app/hooks/api/agentVault";
import {
  TAgentVaultAccessBundleListItem,
  TAgentVaultMintedSession
} from "@app/hooks/api/agentVault/types";

import { DashboardSessionForm, TDashboardSessionInput } from "./DashboardSessionForm";
import { CodeLanguage, highlight } from "./highlightCode";
import {
  CopyPromptButton,
  PLATFORMS,
  SandboxPlatform,
  SandboxPlatformPanel,
  setupPrompt
} from "./SandboxPlatformPanel";
import { hasScriptLanguages, resolveScriptLanguage, ScriptLanguage } from "./sandboxSnippets";
import { formatSessionExpiry } from "./SessionExpiry";
import { sessionFieldErrorOf } from "./sessionFormErrors";
import {
  SessionMachineIdentityField,
  TSnippetIdentity,
  useSnippetClientId
} from "./SessionMachineIdentityField";
import { createSessionSnippet, INSTALL_COMMANDS, SnippetLanguage } from "./sessionSnippets";

enum DialogStep {
  Platform = "platform",
  Setup = "setup"
}

const OWN_SANDBOX = "own";
type TPlatformTab = SandboxPlatform | typeof OWN_SANDBOX;
const OWN_SANDBOX_DESCRIPTION =
  "Create sessions from your own code, wherever your agent runs, or create one here to try it out.";

const CREATE_NOW_TAB = "create-now";
type TCreateSessionTab = SnippetLanguage | typeof CREATE_NOW_TAB;

const SNIPPET_CODE_LANGUAGES: Record<SnippetLanguage, CodeLanguage> = {
  [SnippetLanguage.TypeScript]: CodeLanguage.TypeScript,
  [SnippetLanguage.Python]: CodeLanguage.Python,
  [SnippetLanguage.Go]: CodeLanguage.Go,
  [SnippetLanguage.Cli]: CodeLanguage.Shell
};

// One stored choice serves both the session snippets and the platform scripts, so the CLI
// snippet and the Bash scripts share it.
const SCRIPT_LANGUAGES: Partial<Record<TCreateSessionTab, ScriptLanguage>> = {
  [SnippetLanguage.Python]: ScriptLanguage.Python,
  [SnippetLanguage.Go]: ScriptLanguage.Go,
  [SnippetLanguage.Cli]: ScriptLanguage.Bash
};

const TAB_STORAGE_KEY = "agentVaultCreateSessionTab";
const CREATE_NOW_FORM_ID = "agent-vault-create-session-form";

const isCreateSessionTab = (value: unknown): value is TCreateSessionTab =>
  value === CREATE_NOW_TAB || Object.values(SnippetLanguage).includes(value as SnippetLanguage);

// Storage can be blocked, e.g. in a private window; the choice just isn't remembered.
const readStored = <T,>(key: string, isValid: (value: unknown) => value is T, fallback: T): T => {
  try {
    const stored = localStorage.getItem(key);
    return isValid(stored) ? stored : fallback;
  } catch {
    return fallback;
  }
};

const store = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // See readStored
  }
};

const runCommand = (token: string, siteUrl: string) =>
  `infisical agent-vault run \\
  --session-token ${token} \\
  --proxy <proxy-host>:17323 \\
  --domain ${siteUrl} \\
  -- <agent-command>`;

const Mono = ({ children }: { children: React.ReactNode }) => (
  <span className="font-mono">{children}</span>
);

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

export const CreateSessionDialog = ({ isOpen, onOpenChange }: Props) => {
  const { projectId } = useProject();
  const { currentOrg } = useOrganization();
  const { permission } = useProjectPermission();
  const { user } = useUser();
  const userName = [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email;
  // The picker lists the project's machine identities, which takes Read on them.
  const canPickIdentity = permission.can(
    ProjectPermissionIdentityActions.Read,
    ProjectPermissionSub.Identity
  );
  // The no-proxy notice reads the proxy list, so without Read on proxies it stays hidden.
  const canReadProxies = permission.can(
    ProjectPermissionAgentVaultProxyActions.Read,
    ProjectPermissionSub.AgentVaultProxies
  );

  const [platform, setPlatform] = useState<TPlatformTab>(() => SandboxPlatform.Modal);
  const [tab, setTab] = useState<TCreateSessionTab>(() =>
    readStored(TAB_STORAGE_KEY, isCreateSessionTab, SnippetLanguage.TypeScript)
  );
  const [step, setStep] = useState(DialogStep.Platform);
  const [createdSession, setCreatedSession] = useState<TAgentVaultMintedSession | null>(null);
  const [accessBundle, setAccessBundle] = useState<TAgentVaultAccessBundleListItem | null>(null);
  const [identity, setIdentity] = useState<TSnippetIdentity | null>(null);

  const [bundleSearch, setBundleSearch] = useState("");
  const [debouncedBundleSearch] = useDebounce(bundleSearch);
  const { data: accessBundles, isFetching: isSearchingBundles } = useListAgentVaultAccessBundles(
    projectId,
    {
      search: debouncedBundleSearch.trim() || undefined,
      orderBy: "name",
      orderDirection: "asc",
      limit: 50
    }
  );
  const { data: proxies } = useListAgentVaultProxies(
    projectId,
    { limit: 1 },
    // The dialog stays mounted on the sessions page, so it must not poll while closed. Its notice
    // links to the proxies page in a new tab, so check again on return.
    { enabled: isOpen && canReadProxies, refetchOnWindowFocus: "always" }
  );
  // Unknown until the list loads, so the notice doesn't flash for a project that has proxies.
  const hasNoProxy = proxies !== undefined && proxies.totalCount === 0;
  const snippet = useSnippetClientId(identity);
  const { clientId } = snippet;
  const createSession = useCreateAgentVaultSession(projectId);

  // Reset while rendering, not in an effect, so the first render after opening already shows the
  // platform picker instead of the last session's one-time token.
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) {
      setStep(DialogStep.Platform);
      setCreatedSession(null);
      setAccessBundle(null);
      setIdentity(null);
      setBundleSearch("");
    }
  }

  const { protocol, hostname, port } = window.location;
  const siteUrl = `${protocol}//${hostname}${port && port !== "80" ? `:${port}` : ""}`;
  const accessBundleName = accessBundle?.name ?? "<access-bundle-name>";
  const isOwnSandbox = platform === OWN_SANDBOX;
  const isCreateNow = isOwnSandbox && tab === CREATE_NOW_TAB;
  const language = tab === CREATE_NOW_TAB ? SnippetLanguage.Cli : tab;
  const preferredScriptLanguage = SCRIPT_LANGUAGES[tab] ?? ScriptLanguage.TypeScript;
  const scriptLanguage = isOwnSandbox
    ? preferredScriptLanguage
    : resolveScriptLanguage(platform, preferredScriptLanguage);

  const onPlatformPick = (value: TPlatformTab) => {
    setPlatform(value);
    setStep(DialogStep.Setup);
  };

  const onTabChange = (value: string) => {
    if (!isCreateSessionTab(value)) return;
    setTab(value);
    store(TAB_STORAGE_KEY, value);
  };

  const onCreateNowSubmit = async ({
    label,
    metadata,
    ttl,
    services,
    skills
  }: TDashboardSessionInput) => {
    try {
      const session = await createSession.mutateAsync({
        accessBundle: accessBundle?.name,
        services: services.length ? services : undefined,
        skills: skills.length ? skills : undefined,
        ttl,
        label,
        metadata
      });
      createNotification({ text: "已创建会话", type: "success" });
      setCreatedSession(session);
      return undefined;
    } catch (error) {
      // The global request handler toasts every failure but these, which this dialog reports itself.
      const serverResponse = axios.isAxiosError(error)
        ? (error.response?.data as { error?: unknown; message?: unknown } | undefined)
        : undefined;
      if (
        typeof serverResponse?.error !== "string" ||
        !CREATE_SESSION_HANDLED_ERROR_CODES.includes(serverResponse.error)
      ) {
        return undefined;
      }
      const fieldErrors = sessionFieldErrorOf(serverResponse, { services, skills });
      if (fieldErrors) return fieldErrors;
      createNotification({
        title: "错误请求",
        text: String(serverResponse.message),
        type: "error"
      });
      return undefined;
    }
  };

  // Switching away after Create Now would hide a token that can't be shown again.
  const isLocked = Boolean(createdSession);

  const platformOptions: { value: TPlatformTab; name: string; icon: ReactNode }[] = [
    ...Object.values(SandboxPlatform).map((value) => ({
      value,
      name: PLATFORMS[value].name,
      icon: (
        <ProviderIcon
          icon={PLATFORMS[value].logo}
          alt=""
          className="size-8 rounded-sm object-contain"
        />
      )
    })),
    {
      value: OWN_SANDBOX,
      name: "Your Own Sandbox",
      icon: <BoxIcon className="size-7 text-accent" aria-hidden />
    }
  ];

  const bundleField = (
    <Field>
      <FieldLabel htmlFor="agent-vault-session-bundle">访问权限包</FieldLabel>
      <FieldContent>
        <Combobox
          id="agent-vault-session-bundle"
          options={accessBundles?.accessBundles ?? []}
          value={accessBundle}
          shouldFilter={false}
          isLoading={isSearchingBundles}
          includeMissingSelectedOptions
          onInputValueChange={setBundleSearch}
          getOptionValue={(bundle) => bundle.id}
          getOptionLabel={(bundle) => bundle.name}
          placeholder="选择访问包"
          searchPlaceholder="搜索访问包..."
          emptyMessage="没有匹配的访问包。"
          modal
          renderOption={(bundle) => (
            <span className="flex min-w-0 items-center gap-2">
              <PackageIcon className="size-4 shrink-0 text-muted" />
              <span className="truncate">{bundle.name}</span>
            </span>
          )}
          renderValue={(bundle) => (
            <span className="flex min-w-0 items-center gap-2">
              <PackageIcon className="size-4 shrink-0 text-muted" />
              <span className="truncate">{bundle.name}</span>
            </span>
          )}
          onValueChange={setAccessBundle}
          onClear={() => setAccessBundle(null)}
          // The created session keeps the bundle it was made with.
          isDisabled={isLocked}
        />
        <FieldDescription>
          {isCreateNow
            ? "在下方选择服务或技能时为可选项。"
            : "Agent 可通过此会话访问的服务。"}
        </FieldDescription>
      </FieldContent>
    </Field>
  );

  const values = (
    <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
      {bundleField}
      {isCreateNow && (
        // Shaped like the identity field it replaces, so the tabs below don't move.
        <Field>
          <FieldLabel>创建为</FieldLabel>
          <FieldContent>
            {/* As tall as the picker beside it, so the two columns line up. */}
            <span className="flex h-9 min-w-0 items-center gap-2 text-sm">
              <UserIcon className="size-4 shrink-0 text-muted" />
              <span className="truncate">{userName}</span>
            </span>
            <FieldDescription className="min-h-8">
              您在此处创建的会话将归属于您。
            </FieldDescription>
          </FieldContent>
        </Field>
      )}
      {!isCreateNow && canPickIdentity && (
        <SessionMachineIdentityField
          identity={identity}
          onIdentityChange={setIdentity}
          accessBundle={accessBundle}
          snippet={snippet}
          hasEnvCredentials={!isOwnSandbox}
        />
      )}
      {!isCreateNow && !canPickIdentity && (
        // Labeled like the picker admins see here, so it lines up with the bundle field beside it.
        <Field>
          <FieldLabel>机器身份</FieldLabel>
          <FieldContent>
            <FieldDescription>
              您的代码以机器身份创建会话。请向 Agent Vault 管理员索取已授予此访问包的客户端 ID 和客户端密钥。
            </FieldDescription>
          </FieldContent>
        </Field>
      )}
    </div>
  );

  const createSnippet = createSessionSnippet(language, {
    siteUrl,
    projectId,
    accessBundle: accessBundleName,
    clientId: clientId ?? "<client-id>",
    clientSecret: "<client-secret>"
  });
  const highlightedInstall = useMemo(
    () => highlight(INSTALL_COMMANDS[language], CodeLanguage.Shell),
    [language]
  );
  const highlightedCreateSnippet = useMemo(
    () => highlight(createSnippet, SNIPPET_CODE_LANGUAGES[language]),
    [createSnippet, language]
  );

  const ownSandbox = (
    <div className="flex flex-col gap-4">
      {values}

      <Tabs value={tab} onValueChange={onTabChange}>
        <TabsList aria-label="如何创建会话">
          <TabsTrigger value={SnippetLanguage.TypeScript} disabled={isLocked}>
            <SiTypescript />
            TypeScript
          </TabsTrigger>
          <TabsTrigger value={SnippetLanguage.Python} disabled={isLocked}>
            <SiPython />
            Python
          </TabsTrigger>
          <TabsTrigger value={SnippetLanguage.Go} disabled={isLocked}>
            <SiGo />
            Go
          </TabsTrigger>
          <TabsTrigger value={SnippetLanguage.Cli} disabled={isLocked}>
            <TerminalIcon />
            CLI
          </TabsTrigger>
          <TabsTrigger value={CREATE_NOW_TAB}>立即创建</TabsTrigger>
        </TabsList>
      </Tabs>

      {createdSession && (
        <div className="flex flex-col gap-4">
          <Alert variant="warning">
            <TriangleAlertIcon />
            <AlertDescription>
              此命令仅显示一次。请立即复制，后续无法再找回会话令牌。
            </AlertDescription>
          </Alert>
          <div className="flex flex-col gap-2">
            <CodeBlock
              label="使用它运行 Agent"
              value={runCommand(createdSession.token, siteUrl)}
            />
            <p className="text-xs text-accent">
              在您的 Agent 运行环境中执行。请替换 <Mono>&lt;proxy-host&gt;</Mono> 替换为运行代理的主机，并 <Mono>&lt;agent-command&gt;</Mono> 供代理运行，例如 <Mono>claude</Mono>.{" "}
              {createdSession.expiresAt
                ? `该会话将于 ${formatSessionExpiry(createdSession.expiresAt)} 过期。`
                : "会话将持续有效，直到有人将其撤销。"}
            </p>
          </div>
        </div>
      )}

      {!createdSession && isCreateNow && (
        <DashboardSessionForm
          formId={CREATE_NOW_FORM_ID}
          accessBundle={accessBundle}
          onSubmit={onCreateNowSubmit}
        />
      )}

      {!isCreateNow && (
        <>
          <CodeBlock label="安装" value={INSTALL_COMMANDS[language]}>
            {highlightedInstall}
          </CodeBlock>
          <div className="flex flex-col gap-2">
            <CodeBlock label="创建会话" value={createSnippet}>
              {highlightedCreateSnippet}
            </CodeBlock>
            <p className="text-xs text-accent">
              {language === SnippetLanguage.Cli ? (
                <>
                  该命令将会话令牌存储在{" "}
                  <Mono>INFISICAL_AGENT_VAULT_SESSION_TOKEN</Mono>，其中{" "}
                  <Mono>infisical agent-vault run</Mono> 读取它。
                </>
              ) : (
                "在 Agent 结束时撤销会话可使其凭据失效，即使 Agent 失败也不例外。"
              )}
            </p>
          </div>
        </>
      )}
    </div>
  );

  const platformDetails = platform === OWN_SANDBOX ? null : PLATFORMS[platform];
  const prompt =
    platform === OWN_SANDBOX
      ? null
      : setupPrompt(PLATFORMS[platform], {
          language: hasScriptLanguages(platform) ? scriptLanguage : undefined,
          siteUrl,
          projectId,
          accessBundle: accessBundleName,
          clientId
        });

  return (
    <>
      <Dialog open={isOpen && step === DialogStep.Platform} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>创建会话</DialogTitle>
            <DialogDescription>
              使用此会话运行的 Agent 仅能访问创建会话时关联的服务。
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {platformOptions.map((option) => (
              <Item key={option.value} variant="outline" asChild>
                <button
                  type="button"
                  // Item only styles hover for links, so a button adds its own.
                  className="cursor-pointer hover:border-product-av/30 hover:bg-product-av/5"
                  onClick={() => onPlatformPick(option.value)}
                >
                  <ItemMedia className="size-8">{option.icon}</ItemMedia>
                  <ItemTitle>{option.name}</ItemTitle>
                </button>
              </Item>
            ))}
          </DialogBody>
        </DialogContent>
      </Dialog>

      <Dialog open={isOpen && step === DialogStep.Setup} onOpenChange={onOpenChange}>
        <DialogContent
          className="max-w-3xl"
          height="fixed"
          isPending={createSession.isPending}
          // The token is shown only once, so a stray click outside mustn't close the dialog.
          onInteractOutside={(event) => {
            if (createdSession) event.preventDefault();
          }}
        >
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {platformDetails ? (
                <ProviderIcon
                  icon={platformDetails.logo}
                  alt=""
                  className="size-5 shrink-0 rounded-sm object-contain"
                />
              ) : (
                <BoxIcon className="size-5 shrink-0" aria-hidden />
              )}
              {platformDetails?.name ?? "您自己的沙盒"}
            </DialogTitle>
            <DialogDescription>
              {platformDetails?.description ?? OWN_SANDBOX_DESCRIPTION}
            </DialogDescription>
          </DialogHeader>

          <DialogBody className="flex flex-col gap-4">
            {hasNoProxy && (
              <p className="text-xs text-accent">
                Agent 需要通过代理访问其服务，而当前项目尚未配置任何代理。{" "}
                <Link
                  to="/organizations/$orgId/projects/agent-vault/$projectId/proxies"
                  params={{ orgId: currentOrg.id, projectId }}
                  // A new tab, so the dialog keeps its picks while the user sets up a proxy.
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-2 hover:text-foreground"
                >
                  创建代理
                </Link>{" "}
                首先。
              </p>
            )}

            {isOwnSandbox ? (
              ownSandbox
            ) : (
              <SandboxPlatformPanel
                key={platform}
                platform={platform}
                language={scriptLanguage}
                onLanguageChange={(value) =>
                  onTabChange(value === ScriptLanguage.Bash ? SnippetLanguage.Cli : value)
                }
                siteUrl={siteUrl}
                projectId={projectId}
                accessBundle={accessBundleName}
                values={values}
              />
            )}
          </DialogBody>

          <DialogFooter>
            {!createdSession && (
              <Button
                variant="ghost"
                className="mr-auto"
                isDisabled={createSession.isPending}
                onClick={() => setStep(DialogStep.Platform)}
              >
                返回
              </Button>
            )}
            {platformDetails && prompt && (
              <>
                <Button variant="outline" asChild>
                  <a href={platformDetails.guideUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLinkIcon />
                    查看指南
                  </a>
                </Button>
                <CopyPromptButton prompt={prompt} />
              </>
            )}
            {isCreateNow && !createdSession && (
              <Button
                type="submit"
                form={CREATE_NOW_FORM_ID}
                variant="av"
                isPending={createSession.isPending}
              >
                创建会话
              </Button>
            )}
            {isOwnSandbox && (!isCreateNow || createdSession) && (
              <Button variant="av" onClick={() => onOpenChange(false)}>
                完成
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
