import { type ReactNode, useState } from "react";
import { CodeBlock } from "@infisical/cipher/ui/code-block";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { Field } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Stack } from "@infisical/cipher/ui/layout";
import { MultiStep } from "@infisical/cipher/ui/multi-step";
import { RadioGroup, RadioGroupCard } from "@infisical/cipher/ui/radio-group";
import { Tabs } from "@infisical/cipher/ui/tabs";

import type { TSigner } from "@app/hooks/api/signers/types";

import { Muted } from "../../access/ui";
import { useV4Adapter } from "../../data/adapters";
import { CODE_SIGNING_DOCS, SignerStatusBadge } from "../CodeSigningPage/signer-shared";
import {
  jarsignerConfigSnippet,
  kspCertSnippet,
  kspConfigureSnippet,
  kspDownloadSnippet,
  kspRegisterSnippet,
  kspSignSnippet,
  type OS,
  pkcs11ConfigureSnippet,
  pkcs11InstallSnippet,
  pkcs11SignSnippet,
  type Pkcs11Tool,
  type SignerAuth,
  type Snippet
} from "./snippets";

type Method = "pkcs11" | "ksp";
type AuthMethod = "token" | "machine-identity";

const Command = ({ snippet }: { snippet: Snippet }) => (
  <CodeBlock label={snippet.language} code={snippet.code} copyable />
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
  <Field group label={`${index}. ${title}`} description={description}>
    <Stack gap={8}>{children}</Stack>
  </Field>
);

export const ConnectSignerSheet = ({
  signer,
  canExportCertificate,
  onClose
}: {
  signer: TSigner;
  canExportCertificate: boolean;
  onClose: () => void;
}) => {
  const [step, setStep] = useState(0);
  const [method, setMethod] = useState<Method>("ksp");
  const [authMethod, setAuthMethod] = useState<AuthMethod>("token");
  const [os, setOs] = useState<OS>("linux");
  const [tool, setTool] = useState<Pkcs11Tool>("jarsigner");
  const token = useV4Adapter("org").getSessionToken();
  const canExport = Boolean(signer.certificateId) && canExportCertificate;
  const { data: certificate } = useV4Adapter("codeSigning").useSignerCertificate(
    signer.id,
    method === "ksp" && canExport
  );
  const serverUrl = window.location.origin;
  const auth: SignerAuth =
    authMethod === "token"
      ? { mode: "token", token: token || "<your-access-token>" }
      : { mode: "machine-identity" };
  const authNote =
    authMethod === "token"
      ? "This uses your personal access token, which expires, so this setup is temporary. For unattended or CI/CD signing, use a machine identity instead."
      : "Replace <client-id> and <client-secret> with your machine identity's Universal Auth credentials.";
  const configureDescription =
    authMethod === "token"
      ? "Set your Infisical address and access token as environment variables."
      : "Set your Infisical address and machine identity credentials as environment variables.";

  return (
    <MultiStep
      variant="sheet"
      size="lg"
      title={`为 ${signer.name} 设置签名`}
      badges={
        <>
          <SignerStatusBadge signer={signer} />
          <DocumentationLink href={CODE_SIGNING_DOCS.connect} subject="Code signing" />
        </>
      }
      open
      step={step}
      onStepChange={setStep}
      onOpenChange={(next) => !next && onClose()}
      completeLabel="Done"
      onComplete={onClose}
      steps={[
        {
          title: "选择工具",
          heading: "选择您的签名工具",
          summary: method === "ksp" ? "Windows signtool" : "标准签名工具",
          description:
            "Infisical 可无缝集成到您现有的签名工具中，同时私钥始终保留在 Infisical 内。",
          content: (
            <RadioGroup
              columns={2}
              aria-label="签名工具"
              value={method}
              onValueChange={(next) => setMethod(next as Method)}
            >
              <RadioGroupCard
                value="pkcs11"
                media={<Icon name="terminal" />}
                title="标准签名工具"
                description="通过 Infisical PKCS#11 模块在 Linux、macOS 和 Windows 上使用 jarsigner、osslsigncode、cosign 及其他常用工具。"
              />
              <RadioGroupCard
                value="ksp"
                media={<Icon name="monitor" />}
                title="Windows signtool"
                description="通过 Infisical Key Storage Provider 使用 Microsoft signtool 进行原生 Windows Authenticode 签名。"
              />
            </RadioGroup>
          )
        },
        {
          title: "认证",
          heading: "选择身份验证方式",
          summary: authMethod === "token" ? "您的凭据" : "机器身份",
          content: (
            <RadioGroup
              columns={2}
              aria-label="认证"
              value={authMethod}
              onValueChange={(next) => setAuthMethod(next as AuthMethod)}
            >
              <RadioGroupCard
                value="token"
                media={<Icon name="key" />}
                title="使用我的凭据"
                description="使用您自己的访问令牌以您的身份进行签名。设置最快捷，但属于临时方式，因为令牌会过期。"
              />
              <RadioGroupCard
                value="machine-identity"
                media={<Icon name="machine" />}
                title="使用机器身份"
                description="使用机器身份的 Universal Auth 凭据进行认证。最适合 CI/CD 和无人值守签名。"
              />
            </RadioGroup>
          )
        },
        {
          title: "安装并签名",
          description: (
            <DocumentationLink
              href={method === "ksp" ? CODE_SIGNING_DOCS.ksp : CODE_SIGNING_DOCS.pkcs11}
              subject={method === "ksp" ? "Windows Key Storage Provider" : "PKCS#11 module"}
            />
          ),
          content:
            method === "ksp" ? (
              <Stack gap={24}>
                <SubStep
                  index={1}
                  title="下载提供程序"
                  description="下载适用于 64 位 Windows 的密钥存储提供程序 DLL。"
                >
                  <Command snippet={kspDownloadSnippet()} />
                </SubStep>
                <SubStep
                  index={2}
                  title="向 Windows 注册"
                  description="将 DLL 复制到 System32 并添加注册表项。请在每台机器上以管理员身份运行一次，然后重启以便 Windows 加载。签名还需要 Windows SDK 中的 signtool。"
                >
                  <Command snippet={kspRegisterSnippet()} />
                </SubStep>
                <SubStep index={3} title="配置" description={configureDescription}>
                  <Command snippet={kspConfigureSnippet(serverUrl, auth)} />
                  <Muted>{authNote}</Muted>
                </SubStep>
                <SubStep
                  index={4}
                  title="添加签名者证书"
                  description="运行此命令以保存证书。signtool 将通过 /f 参数读取该证书。"
                >
                  {canExport ? (
                    <Command snippet={kspCertSnippet(signer.name, certificate?.certificatePem)} />
                  ) : (
                    <Muted>
                      您需要拥有“导出证书”权限才能查看此证书。请联系签名者管理员为您导出。
                    </Muted>
                  )}
                </SubStep>
                <SubStep
                  index={5}
                  title="签名"
                  description="通过 /kc 按名称选择签名者。"
                >
                  <Command snippet={kspSignSnippet(signer.name)} />
                </SubStep>
              </Stack>
            ) : (
              <Stack gap={24}>
                <SubStep
                  index={1}
                  title="安装模块"
                  description="下载并解压适用于您平台的模块。解压后为 libinfisical-pkcs11-<os>-<arch>，即为下方使用的模块路径。"
                >
                  <Tabs
                    variant="segmented"
                    label="平台"
                    value={os}
                    onValueChange={(next) => setOs(next as OS)}
                    tabs={[
                      { value: "linux", label: "Linux" },
                      { value: "macos", label: "macOS" },
                      { value: "windows", label: "Windows" }
                    ]}
                  />
                  <Command snippet={pkcs11InstallSnippet(os)} />
                </SubStep>
                <SubStep index={2} title="配置" description={configureDescription}>
                  <Command snippet={pkcs11ConfigureSnippet(os, serverUrl, auth)} />
                  <Muted>{authNote}</Muted>
                </SubStep>
                <SubStep
                  index={3}
                  title="签名"
                  description="使用您的工具进行签名。系统将按名称选择签名者。"
                >
                  <Tabs
                    variant="segmented"
                    label="签名工具"
                    value={tool}
                    onValueChange={(next) => setTool(next as Pkcs11Tool)}
                    tabs={[
                      { value: "jarsigner", label: "jarsigner" },
                      { value: "osslsigncode", label: "osslsigncode" },
                      { value: "pkcs11-tool", label: "pkcs11-tool" }
                    ]}
                  />
                  {tool === "jarsigner" && (
                    <>
                      <Muted>首先，将 SunPKCS11 配置指向该模块。</Muted>
                      <Command snippet={jarsignerConfigSnippet(os)} />
                    </>
                  )}
                  <Command snippet={pkcs11SignSnippet(tool, signer.name, signer.keyAlgorithm)} />
                </SubStep>
              </Stack>
            )
        }
      ]}
    />
  );
};
