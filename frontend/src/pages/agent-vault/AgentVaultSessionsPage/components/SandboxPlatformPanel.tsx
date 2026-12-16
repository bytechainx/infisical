import { ReactNode, useMemo, useState } from "react";
import { IconType } from "react-icons";
import { SiGnubash, SiGo, SiPython, SiTypescript } from "react-icons/si";
import { CheckIcon, CopyIcon } from "lucide-react";

import { copyToClipboardOrNotify } from "@app/components/notifications";
import { Button, CodeBlock, Tabs, TabsList, TabsTrigger } from "@app/components/v3";
import { useTimedReset } from "@app/hooks";

import { AgentVaultDocsUrls } from "../../agent-vault-docs-urls";
import { codeLanguageForFile, highlight } from "./highlightCode";
import {
  hasScriptLanguages,
  sandboxScripts,
  ScriptLanguage,
  scriptLanguagesFor,
  ScriptProvider as SandboxPlatform,
  TSandboxScript
} from "./sandboxSnippets";

export { SandboxPlatform };

type TPlatformDetails = {
  name: string;
  // A file in /images/integrations, rendered with ProviderIcon so it has a light theme variant.
  logo: string;
  description: string;
  guideUrl: string;
};

export const PLATFORMS: Record<SandboxPlatform, TPlatformDetails> = {
  [SandboxPlatform.Modal]: {
    name: "Modal",
    logo: "Modal.svg",
    description: "代理运行在每个沙箱旁的 Sidecar 中，因此其他任何组件都无法访问它。",
    guideUrl: AgentVaultDocsUrls.modalGuide
  },
  [SandboxPlatform.Daytona]: {
    name: "Daytona",
    logo: "Daytona.png",
    description:
      "代理运行在独立沙箱中，仅关联的 Agent 沙箱可以访问它。",
    guideUrl: AgentVaultDocsUrls.daytonaGuide
  },
  [SandboxPlatform.E2B]: {
    name: "E2B",
    logo: "E2B.svg",
    description: "每个沙箱都会通过 SOCKS5 将其流量发送至您运行的一个代理。",
    guideUrl: AgentVaultDocsUrls.e2bGuide
  },
  [SandboxPlatform.Docker]: {
    name: "Docker",
    logo: "Docker.png",
    description:
      "代理运行在每个 Agent 容器旁边的容器中，且位于无互联网访问的网络中。",
    guideUrl: AgentVaultDocsUrls.dockerGuide
  },
  [SandboxPlatform.Kubernetes]: {
    name: "Kubernetes",
    logo: "Kubernetes.png",
    description:
      "代理运行在您的集群中，由编排器为每个 Agent 的 Pod 启动其专属会话。",
    guideUrl: AgentVaultDocsUrls.kubernetesSetupGuide
  },
  [SandboxPlatform.AwsNitro]: {
    name: "Nitro Sandboxes",
    logo: "Amazon Web Services.png",
    description:
      "每个 Agent 的 Pod 均在 Amazon EKS 上各自独立的 Nitro Sandbox 中运行，且只能连接到代理。",
    guideUrl: AgentVaultDocsUrls.awsNitroGuide
  },
  [SandboxPlatform.Cursor]: {
    name: "Cursor Cloud Agents",
    logo: "Cursor.svg",
    description:
      "Kubernetes 集群中的自托管 Worker，其中启动钩子会为每次运行分配独立会话。",
    guideUrl: AgentVaultDocsUrls.cursorGuide
  }
};

const LANGUAGE_NAMES: Record<ScriptLanguage, string> = {
  [ScriptLanguage.Bash]: "Bash",
  [ScriptLanguage.TypeScript]: "TypeScript",
  [ScriptLanguage.Python]: "Python",
  [ScriptLanguage.Go]: "Go"
};

const LANGUAGE_ICONS: Record<ScriptLanguage, IconType> = {
  [ScriptLanguage.Bash]: SiGnubash,
  [ScriptLanguage.TypeScript]: SiTypescript,
  [ScriptLanguage.Python]: SiPython,
  [ScriptLanguage.Go]: SiGo
};

type TPromptValues = {
  language?: ScriptLanguage;
  siteUrl: string;
  projectId: string;
  accessBundle: string;
  clientId: string | null;
};

export const setupPrompt = (platform: TPlatformDetails, values: TPromptValues) =>
  [
    `Set up my code to run an AI agent in ${platform.name} with Infisical Agent Vault, following this guide: ${platform.guideUrl}`,
    "",
    `- Infisical URL: ${values.siteUrl}`,
    `- Project ID: ${values.projectId}`,
    `- Access bundle: ${values.accessBundle}`,
    ...(values.clientId ? [`- Machine identity client ID: ${values.clientId}`] : []),
    `- Language: ${values.language ? LANGUAGE_NAMES[values.language] : "the language my codebase already uses"}`,
    "",
    "Read the guide first, then adapt its code to my codebase. My code creates each session as a machine identity, with the client ID and client secret in INFISICAL_UNIVERSAL_AUTH_CLIENT_ID and INFISICAL_UNIVERSAL_AUTH_CLIENT_SECRET. Never put those credentials or the proxy token where the agent can read them."
  ].join("\n");

const ScriptPreview = ({ script }: { script: TSandboxScript }) => {
  const highlighted = useMemo(
    () => highlight(script.code, codeLanguageForFile(script.fileName)),
    [script.code, script.fileName]
  );

  return (
    <CodeBlock value={script.code} aria-label={script.fileName}>
      {highlighted}
    </CodeBlock>
  );
};

export const CopyPromptButton = ({ prompt }: { prompt: string }) => {
  const [, isCopied, setCopied] = useTimedReset<string>({ initialState: "" });

  return (
    <Button
      variant="av"
      onClick={async () => {
        if (!(await copyToClipboardOrNotify(prompt))) return;
        setCopied("copied");
      }}
    >
      {isCopied ? <CheckIcon /> : <CopyIcon />}
      {isCopied ? "已复制" : "复制提示词"}
    </Button>
  );
};

type Props = {
  platform: SandboxPlatform;
  language: ScriptLanguage;
  onLanguageChange: (language: ScriptLanguage) => void;
  siteUrl: string;
  projectId: string;
  accessBundle: string;
  values: ReactNode;
};

export const SandboxPlatformPanel = ({
  platform,
  language,
  onLanguageChange,
  siteUrl,
  projectId,
  accessBundle,
  values
}: Props) => {
  const hasLanguages = hasScriptLanguages(platform);
  // Stable across renders, so ScriptPreview only re-highlights when a script's text changes.
  const scripts = useMemo(
    () => sandboxScripts(platform, language, { siteUrl, projectId, accessBundle }),
    [platform, language, siteUrl, projectId, accessBundle]
  );
  // An index, since the same file has a different name in each language.
  const [fileIndex, setFileIndex] = useState(0);
  const activeIndex = Math.min(fileIndex, scripts.length - 1);
  const activeScript = scripts[activeIndex];

  return (
    <div className="flex flex-col gap-4">
      {values}

      {hasLanguages && (
        <Tabs value={language} onValueChange={(value) => onLanguageChange(value as ScriptLanguage)}>
          <TabsList aria-label="语言">
            {scriptLanguagesFor(platform).map((scriptLanguage) => {
              const Icon = LANGUAGE_ICONS[scriptLanguage];
              return (
                <TabsTrigger key={scriptLanguage} value={scriptLanguage}>
                  <Icon />
                  {LANGUAGE_NAMES[scriptLanguage]}
                </TabsTrigger>
              );
            })}
          </TabsList>
        </Tabs>
      )}

      <Tabs value={String(activeIndex)} onValueChange={(value) => setFileIndex(Number(value))}>
        <TabsList variant="av" aria-label="文件">
          {scripts.map((script, index) => (
            <TabsTrigger key={script.fileName} value={String(index)}>
              {script.fileName}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {activeScript && <ScriptPreview key={activeScript.fileName} script={activeScript} />}
    </div>
  );
};
