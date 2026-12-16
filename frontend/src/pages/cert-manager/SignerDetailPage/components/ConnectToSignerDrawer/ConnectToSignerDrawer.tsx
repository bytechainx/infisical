import { ReactNode, useEffect, useState } from "react";
import {
  CheckIcon,
  ChevronLeftIcon,
  CopyIcon,
  FileSignatureIcon,
  HardDriveIcon,
  KeyRoundIcon,
  MonitorIcon,
  TerminalIcon
} from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  Badge,
  Button,
  DocumentationLinkBadge,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Stepper,
  StepperList,
  StepperStep,
  Tabs,
  TabsList,
  TabsTrigger
} from "@app/components/v3";
import { cn } from "@app/components/v3/utils";
import {
  SignerPermissionActions,
  SignerPermissionSub,
  useSignerPermission
} from "@app/context/SignerPermissionContext";
import { copyToClipboard } from "@app/helpers/clipboard";
import { getAuthToken } from "@app/hooks/api/reactQuery";
import { TSigner, useExportSignerCertificate } from "@app/hooks/api/signers";

import { PkiDocsUrls } from "../../../pki-docs-urls";
import {
  jarsignerConfigSnippet,
  kspCertSnippet,
  kspConfigureSnippet,
  kspDownloadSnippet,
  kspRegisterSnippet,
  kspSignSnippet,
  OS,
  pkcs11ConfigureSnippet,
  pkcs11InstallSnippet,
  pkcs11SignSnippet,
  Pkcs11Tool,
  SignerAuth,
  Snippet
} from "./snippets";

type Props = {
  signer: TSigner;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
};

enum Method {
  Pkcs11 = "pkcs11",
  Ksp = "ksp"
}

enum AuthMethod {
  Token = "token",
  MachineIdentity = "machine-identity"
}

const STEP_TITLES: Record<1 | 2 | 3, string> = {
  1: "Choose a tool",
  2: "Authentication",
  3: "Install & sign"
};

const CommandBlock = ({ snippet }: { snippet: Snippet }) => {
  const [copied, setCopied] = useState(false);

  const onCopy = async () => {
    try {
      await copyToClipboard(snippet.code);
      setCopied(true);
    } catch {
      createNotification({ type: "error", text: "无法复制到剪贴板" });
    }
  };

  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <div className="overflow-hidden rounded-md border border-border bg-background">
      <div className="flex items-center justify-between border-b border-border px-3 py-1.5">
        <span className="font-mono text-xs text-muted">{snippet.language}</span>
        <button
          type="button"
          onClick={onCopy}
          className="flex items-center gap-1 text-xs text-accent transition hover:text-foreground"
        >
          {copied ? <CheckIcon className="size-3" /> : <CopyIcon className="size-3" />}
          {copied ? "已复制" : "复制"}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed text-foreground">
        {snippet.code}
      </pre>
    </div>
  );
};

const MethodCard = ({
  icon,
  title,
  description,
  platforms,
  isSelected,
  onSelect
}: {
  icon: ReactNode;
  title: string;
  description: string;
  platforms: string[];
  isSelected: boolean;
  onSelect: () => void;
}) => (
  <button
    type="button"
    aria-pressed={isSelected}
    onClick={onSelect}
    className={cn(
      "flex flex-col gap-3 rounded-lg border p-4 text-left transition",
      isSelected
        ? "border-project bg-project/10 ring-1 ring-project"
        : "border-border bg-card hover:bg-container-hover"
    )}
  >
    <div className="flex items-start justify-between">
      <div className="flex size-9 items-center justify-center rounded-md bg-container text-foreground">
        {icon}
      </div>
      {isSelected && (
        <span className="flex size-5 items-center justify-center rounded-full bg-project/15 text-project">
          <CheckIcon className="size-3" />
        </span>
      )}
    </div>
    <div>
      <p className="font-medium text-foreground">{title}</p>
      <p className="mt-1 text-sm text-accent">{description}</p>
    </div>
    <div className="flex flex-wrap gap-1.5">
      {platforms.map((p) => (
        <Badge key={p} variant="neutral">
          {p}
        </Badge>
      ))}
    </div>
  </button>
);

const SubStep = ({
  index,
  title,
  description,
  children
}: {
  index: number;
  title: string;
  description: string;
  children: ReactNode;
}) => (
  <div className="flex gap-3">
    <div className="flex size-6 flex-none items-center justify-center rounded-full border border-project/40 text-xs font-medium text-project">
      {index}
    </div>
    <div className="min-w-0 flex-1 space-y-2 pb-2">
      <p className="font-medium text-foreground">{title}</p>
      <p className="text-sm text-accent">{description}</p>
      {children}
    </div>
  </div>
);

const AuthOptionCard = ({
  icon,
  title,
  description,
  isSelected,
  onSelect
}: {
  icon: ReactNode;
  title: string;
  description: string;
  isSelected: boolean;
  onSelect: () => void;
}) => (
  <button
    type="button"
    aria-pressed={isSelected}
    onClick={onSelect}
    className={cn(
      "flex items-start gap-3 rounded-lg border p-4 text-left transition",
      isSelected
        ? "border-project bg-project/10 ring-1 ring-project"
        : "border-border bg-card hover:bg-container-hover"
    )}
  >
    <div className="flex size-8 flex-none items-center justify-center rounded-md bg-container text-foreground">
      {icon}
    </div>
    <div className="min-w-0">
      <p className="font-medium text-foreground">{title}</p>
      <p className="mt-1 text-sm text-accent">{description}</p>
    </div>
  </button>
);

export const ConnectToSignerDrawer = ({ signer, isOpen, onOpenChange }: Props) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [method, setMethod] = useState<Method>(Method.Ksp);
  const [os, setOs] = useState<OS>("linux");
  const [tool, setTool] = useState<Pkcs11Tool>("jarsigner");
  const [authMethod, setAuthMethod] = useState<AuthMethod>(AuthMethod.Token);

  useEffect(() => {
    if (isOpen) setStep(1);
  }, [isOpen]);

  const { name, keyAlgorithm } = signer;
  const serverUrl = window.location.origin;

  const { permission } = useSignerPermission();
  const canExportCert =
    Boolean(signer.certificateId) &&
    permission.can(SignerPermissionActions.ExportCertificate, SignerPermissionSub.Signer);

  const { data: signerCert } = useExportSignerCertificate(
    signer.id,
    isOpen && method === Method.Ksp && canExportCert
  );

  const auth: SignerAuth =
    authMethod === AuthMethod.Token
      ? { mode: "token", token: getAuthToken() || "<your-access-token>" }
      : { mode: "machine-identity" };

  const authNote =
    authMethod === AuthMethod.Token ? (
      <p className="mt-2 text-xs text-warning">
        此处使用您的个人访问令牌（会过期），因此该配置为临时配置。对于无人值守或 CI/CD 签名，请改用机器身份。
      </p>
    ) : (
      <p className="mt-2 text-xs text-accent">
        替换 <span className="font-mono">&lt;client-id&gt;</span> 和{" "}
        <span className="font-mono">&lt;client-secret&gt;</span> 使用您机器身份的 Universal Auth 凭据。
      </p>
    );

  const rightDocHref =
    method === Method.Ksp
      ? PkiDocsUrls.codeSigning.windowsKsp
      : PkiDocsUrls.codeSigning.pkcs11Module;

  const renderRightPanel = () => {
    if (step === 1) {
      return (
        <>
          <p className="mt-4 text-sm font-semibold text-foreground">此步骤的作用</p>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            选择您当前用于签名的工具。{" "}
            <span className="font-medium">标准签名工具</span> （如 jarsigner、osslsigncode 和 cosign）可在 Linux、macOS 和 Windows 上运行。{" "}
            <span className="font-medium">Windows signtool</span> 是 Windows 上的原生 Authenticode 签名。无论采用哪种方式，私钥都始终保留在 Infisical 中。
          </p>
        </>
      );
    }
    if (step === 2) {
      return (
        <>
          <p className="mt-4 text-sm font-semibold text-foreground">此步骤的作用</p>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            选择签名机器登录 Infisical 的方式。{" "}
            <span className="font-medium">您自己的访问令牌</span> 最为快捷，但具有临时性，因为令牌会过期。 <span className="font-medium">机器身份</span>{" "}
            最适合无人值守或 CI/CD 签名。
          </p>
        </>
      );
    }
    return (
      <>
        <p className="mt-4 text-sm font-semibold text-foreground">此步骤的作用</p>
        {method === Method.Ksp ? (
          <p className="mt-2 text-sm leading-relaxed text-muted">
            每台计算机只需下载并注册一次密钥存储提供程序（KSP），设置您的凭据，然后使用以下方式签名 <span className="font-mono text-xs">signtool</span>。签名者通过名称选择，使用 <span className="font-mono text-xs">/kc</span>.
          </p>
        ) : (
          <p className="mt-2 text-sm leading-relaxed text-muted">
            下载该模块，将配置文件指向它并设置您的凭据。然后按名称针对此签名者运行您的工具： <span className="font-mono text-xs">{name}</span>.
          </p>
        )}
      </>
    );
  };

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-screen flex-col gap-0 p-0 sm:max-w-5xl">
        <SheetHeader className="flex-row items-center gap-3 border-b">
          <div className="flex size-10 flex-none items-center justify-center rounded-md border border-project/40 bg-project/10 text-project">
            <FileSignatureIcon className="size-5" />
          </div>
          <div className="flex-1">
            <SheetTitle className="flex items-center gap-2 text-lg">
              为以下对象设置签名 {name}
              <DocumentationLinkBadge href={PkiDocsUrls.codeSigning.connect} />
            </SheetTitle>
            <SheetDescription>
              使用您常用的工具通过此签名者进行签名。
            </SheetDescription>
          </div>
        </SheetHeader>

        <div className="flex min-h-0 flex-1 overflow-hidden">
          <aside className="flex w-60 shrink-0 flex-col border-r border-border px-5 py-6">
            <p className="mb-5 text-[11px] font-medium tracking-wider text-muted uppercase">
              设置步骤
            </p>
            <Stepper
              activeStep={step - 1}
              orientation="vertical"
              onStepChange={(i) => {
                if (i < step - 1) setStep((i + 1) as 1 | 2 | 3);
              }}
            >
              <StepperList>
                <StepperStep index={0} title="选择工具" description="用于签名的凭据" />
                <StepperStep index={1} title="认证" description="登录方式" />
                <StepperStep index={2} title="安装并签名" description="设置您的机器" />
              </StepperList>
            </Stepper>
          </aside>

          <div className="flex min-w-0 flex-1 flex-col overflow-y-auto px-8 py-6">
            {step === 1 && (
              <>
                <h2 className="text-lg font-normal text-foreground">选择您的签名工具</h2>
                <p className="mt-1 mb-6 text-sm text-muted">
                  选择您当前用于签名的工具。Infisical 将直接接入其中，确保您的构建流程保持不变。
                </p>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <MethodCard
                    icon={<TerminalIcon className="size-5" />}
                    title="标准签名工具"
                    description="jarsigner、osslsigncode、cosign 及其他常用工具。使用 Infisical PKCS#11 模块。"
                    platforms={["Linux", "macOS", "Windows"]}
                    isSelected={method === Method.Pkcs11}
                    onSelect={() => setMethod(Method.Pkcs11)}
                  />
                  <MethodCard
                    icon={<MonitorIcon className="size-5" />}
                    title="Windows signtool"
                    description="使用 Microsoft signtool 进行原生 Windows Authenticode 签名。调用 Infisical Key Storage Provider。"
                    platforms={["Windows"]}
                    isSelected={method === Method.Ksp}
                    onSelect={() => setMethod(Method.Ksp)}
                  />
                </div>
              </>
            )}
            {step === 2 && (
              <>
                <h2 className="text-lg font-normal text-foreground">选择身份验证方式</h2>
                <p className="mt-1 mb-6 text-sm text-muted">
                  选择签名工具在签名操作期间向 Infisical 验证身份的方式。
                </p>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <AuthOptionCard
                    icon={<KeyRoundIcon className="size-4" />}
                    title="使用我的凭据"
                    description="使用您自己的 Infisical 访问令牌以您的身份进行签名。设置最快捷，但属于临时方式，因为令牌会过期。"
                    isSelected={authMethod === AuthMethod.Token}
                    onSelect={() => setAuthMethod(AuthMethod.Token)}
                  />
                  <AuthOptionCard
                    icon={<HardDriveIcon className="size-4" />}
                    title="使用机器身份"
                    description="使用机器身份的 Universal Auth 凭据进行认证。最适合 CI/CD 和无人值守签名。"
                    isSelected={authMethod === AuthMethod.MachineIdentity}
                    onSelect={() => setAuthMethod(AuthMethod.MachineIdentity)}
                  />
                </div>
              </>
            )}
            {step === 3 && (
              <>
                <h2 className="text-lg font-normal text-foreground">安装并签名</h2>
                <p className="mt-1 mb-6 text-sm text-muted">
                  {method === Method.Ksp
                    ? "安装 Infisical 密钥存储提供程序，然后使用 Microsoft signtool 签名。"
                    : "安装 Infisical PKCS#11 模块，然后使用 jarsigner、osslsigncode 或任何 PKCS#11 工具签名。"}
                </p>

                {method === Method.Ksp ? (
                  <div className="space-y-5">
                    <SubStep
                      index={1}
                      title="下载提供程序"
                      description="下载适用于 64 位 Windows 的密钥存储提供程序 DLL。"
                    >
                      <CommandBlock snippet={kspDownloadSnippet()} />
                    </SubStep>
                    <SubStep
                      index={2}
                      title="向 Windows 注册"
                      description="将 DLL 复制到 System32 并添加注册表项。请在每台机器上以管理员身份运行一次，然后重启以便 Windows 加载。签名还需要 Windows SDK 中的 signtool。"
                    >
                      <CommandBlock snippet={kspRegisterSnippet()} />
                    </SubStep>
                    <SubStep
                      index={3}
                      title="配置"
                      description={
                        authMethod === AuthMethod.Token
                          ? "将您的 Infisical 地址和访问令牌设为环境变量。"
                          : "将您的 Infisical 地址和机器身份凭据设为环境变量。"
                      }
                    >
                      <CommandBlock snippet={kspConfigureSnippet(serverUrl, auth)} />
                      {authNote}
                    </SubStep>
                    <SubStep
                      index={4}
                      title="添加签名者证书"
                      description="下方已自动填入证书内容。运行此命令以保存证书；signtool 将通过 /f 参数读取该证书。"
                    >
                      {canExportCert ? (
                        <CommandBlock snippet={kspCertSnippet(name, signerCert?.certificatePem)} />
                      ) : (
                        <p className="text-sm text-accent">
                          您需要拥有“导出证书”权限才能查看此证书。请联系签名者管理员为您导出。
                        </p>
                      )}
                    </SubStep>
                    <SubStep
                      index={5}
                      title="签名"
                      description="通过 /kc 按名称选择签名者。"
                    >
                      <CommandBlock snippet={kspSignSnippet(name)} />
                    </SubStep>
                  </div>
                ) : (
                  <div className="space-y-5">
                    <SubStep
                      index={1}
                      title="安装模块"
                      description="从 GitHub Releases 页面下载并解压适用于您平台的模块。解压后为 libinfisical-pkcs11-<os>-<arch>；请在下方需要模块路径的位置使用该路径。"
                    >
                      <Tabs value={os} onValueChange={(v) => setOs(v as OS)}>
                        <TabsList variant="filled">
                          <TabsTrigger value="linux">Linux</TabsTrigger>
                          <TabsTrigger value="macos">macOS</TabsTrigger>
                          <TabsTrigger value="windows">Windows</TabsTrigger>
                        </TabsList>
                      </Tabs>
                      <CommandBlock snippet={pkcs11InstallSnippet(os)} />
                    </SubStep>
                    <SubStep
                      index={2}
                      title="配置"
                      description={
                        authMethod === AuthMethod.Token
                          ? "将您的 Infisical 地址和访问令牌设为环境变量。"
                          : "将您的 Infisical 地址和机器身份凭据设为环境变量。"
                      }
                    >
                      <CommandBlock snippet={pkcs11ConfigureSnippet(os, serverUrl, auth)} />
                      {authNote}
                    </SubStep>
                    <SubStep
                      index={3}
                      title="签名"
                      description="使用您的工具进行签名。系统将按名称选择签名者。"
                    >
                      <Tabs value={tool} onValueChange={(v) => setTool(v as Pkcs11Tool)}>
                        <TabsList variant="filled">
                          <TabsTrigger value="jarsigner">jarsigner</TabsTrigger>
                          <TabsTrigger value="osslsigncode">osslsigncode</TabsTrigger>
                          <TabsTrigger value="pkcs11-tool">pkcs11-tool</TabsTrigger>
                        </TabsList>
                      </Tabs>
                      {tool === "jarsigner" && (
                        <>
                          <p className="text-xs text-muted">
                            首先，将 SunPKCS11 配置指向该模块：
                          </p>
                          <CommandBlock snippet={jarsignerConfigSnippet(os)} />
                        </>
                      )}
                      <CommandBlock snippet={pkcs11SignSnippet(tool, name, keyAlgorithm)} />
                    </SubStep>
                  </div>
                )}
              </>
            )}
          </div>

          <aside className="hidden w-80 shrink-0 flex-col gap-4 overflow-y-auto border-l border-border px-6 py-6 lg:flex">
            <div className="mb-auto">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-medium tracking-wider text-muted uppercase">
                  步骤 {step} · {STEP_TITLES[step]}
                </p>
                <DocumentationLinkBadge
                  href={step === 3 ? rightDocHref : PkiDocsUrls.codeSigning.connect}
                />
              </div>
              {renderRightPanel()}
            </div>
          </aside>
        </div>

        <SheetFooter className="flex-row items-center justify-between border-t">
          <span className="text-sm text-muted">步骤 {step} / 3</span>
          <div className="flex gap-2">
            {step > 1 && (
              <Button variant="outline" onClick={() => setStep((step - 1) as 1 | 2 | 3)}>
                <ChevronLeftIcon />
                返回
              </Button>
            )}
            {step < 3 ? (
              <Button variant="project" onClick={() => setStep((step + 1) as 1 | 2 | 3)}>
                继续
              </Button>
            ) : (
              <Button variant="project" onClick={() => onOpenChange(false)}>
                完成
              </Button>
            )}
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
};
