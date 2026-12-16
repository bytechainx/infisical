import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DocumentationLinkBadge
} from "@app/components/v3";

const STEPS = [
  "Deploy this KMIP server on a target host using the Deployment card above.",
  "Create a KMIP client in a KMS project's KMIP settings.",
  "Generate a client certificate for that client.",
  "Point your KMIP application at the server address using the client certificate."
];

export const KmipServerClientsSection = () => {
  return (
    <Card className="min-w-0" aria-labelledby="kmip-server-clients-title">
      <CardHeader>
        <CardTitle>
          <h2 id="kmip-server-clients-title">连接 KMIP 客户端</h2>
          <DocumentationLinkBadge href="https://infisical.com/docs/documentation/platform/kms/kmip-clients" />
        </CardTitle>
        <CardDescription>
          KMIP 客户端使用客户端证书向此服务器进行身份验证以执行密钥操作。客户端按项目在 KMS 项目的 KMIP 设置中进行管理。
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="flex flex-col gap-y-3">
          {STEPS.map((step, idx) => (
            <li key={step} className="flex items-start gap-x-3 text-sm text-label">
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full border border-border bg-container text-xs font-medium text-foreground">
                {idx + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
};
