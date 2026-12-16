import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { TriangleAlertIcon } from "lucide-react";

import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  CodeBlock,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger
} from "@app/components/v3";
import { useOrganization, useProject } from "@app/context";
import { agentVaultKeys, useGetAgentVaultSessionLogCorsProbe } from "@app/hooks/api/agentVault";

const iamPolicyFor = (bucket: string, keyPrefix: string) => {
  const folder = keyPrefix ? `${keyPrefix}/` : "";
  return JSON.stringify(
    {
      Version: "2012-10-17",
      Statement: [
        {
          Effect: "Allow",
          Action: ["s3:PutObject", "s3:GetObject"],
          Resource: `arn:aws:s3:::${bucket || "<bucket>"}/${folder}*`
        },
        {
          Effect: "Allow",
          Action: ["s3:ListBucket"],
          Resource: `arn:aws:s3:::${bucket || "<bucket>"}`,
          ...(folder && { Condition: { StringLike: { "s3:prefix": [`${folder}*`] } } })
        }
      ]
    },
    null,
    2
  );
};

const corsPolicyFor = (origin: string) =>
  JSON.stringify(
    [
      {
        AllowedHeaders: ["*"],
        AllowedMethods: ["GET"],
        AllowedOrigins: [origin],
        MaxAgeSeconds: 3000
      }
    ],
    null,
    2
  );

const Steps = ({ items }: { items: string[] }) => (
  <ol className="flex flex-col gap-1.5 text-xs text-muted">
    {items.map((item, index) => (
      <li key={item} className="flex gap-2">
        <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-container text-[10px] font-medium text-foreground">
          {index + 1}
        </span>
        {item}
      </li>
    ))}
  </ol>
);

export const HostBlockedMessage = ({ host }: { host: string }) => (
  <>
    您的浏览器无法访问 <span className="font-mono">{host}</span>，因为此 Infisical 实例不允许该主机。请联系 Infisical 管理员允许该主机。
  </>
);

type TabValue = "policy" | "cors";

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  bucket: string | null;
  keyPrefix: string | null;
  isUnsaved?: boolean;
};

export const AwsSetupDialog = ({
  isOpen,
  onOpenChange,
  bucket,
  keyPrefix,
  isUnsaved = false
}: Props) => {
  const { projectId } = useProject();
  const { currentOrg } = useOrganization();
  const queryClient = useQueryClient();
  const { data: savedReadCheck } = useGetAgentVaultSessionLogCorsProbe(
    projectId,
    isOpen && !isUnsaved
  );
  // The check reads the saved bucket, so it says nothing about a bucket that is only typed in.
  const readCheck = isUnsaved ? null : savedReadCheck;
  const readAccess = readCheck?.status;
  const isCorsMissing = readAccess === "cors-missing";
  // Any answer S3 let the browser read proves the CORS rule is already attached.
  const hasCorsRule = readAccess === "access-denied" || readAccess === "readable";
  const [tab, setTab] = useState<TabValue>("policy");
  const [hasPickedTab, setHasPickedTab] = useState(false);

  const pickTab = (next: TabValue) => {
    setHasPickedTab(true);
    setTab(next);
  };

  const handleOpenChange = (next: boolean) => {
    // Re-checked on close, so the page's warning clears once the rule or policy is attached.
    if (!next) {
      queryClient.invalidateQueries({
        queryKey: agentVaultKeys.sessionLogCorsProbe(currentOrg.id, projectId)
      });
    }
    onOpenChange(next);
  };

  useEffect(() => {
    if (!isOpen) return;
    setTab(isCorsMissing ? "cors" : "policy");
    setHasPickedTab(false);
  }, [isOpen]);

  useEffect(() => {
    if (isCorsMissing && !hasPickedTab) setTab("cors");
  }, [isCorsMissing, hasPickedTab]);

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>AWS 设置</DialogTitle>
          <DialogDescription>
            {isUnsaved
              ? "开启会话日志并保存时，系统会检查 Infisical 是否可写入该存储桶，因此请先附加 IAM 策略。CORS 规则允许浏览器读回记录。"
              : "需要在 AWS 中完成两项配置，以便 Infisical 写入记录且您的浏览器可以读取它们。"}
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="space-y-4">
          {readCheck?.status === "host-blocked" && (
            <Alert variant="warning">
              <TriangleAlertIcon />
              <AlertDescription>
                <HostBlockedMessage host={readCheck.host} />
              </AlertDescription>
            </Alert>
          )}
          <Tabs value={tab} onValueChange={(next) => pickTab(next as TabValue)}>
            <TabsList variant="av">
              <TabsTrigger value="policy">1. IAM 策略</TabsTrigger>
              <TabsTrigger value="cors">2. CORS 规则</TabsTrigger>
            </TabsList>

            <TabsContent value="policy" className="space-y-4">
              {readAccess === "access-denied" && (
                <Alert variant="warning">
                  <TriangleAlertIcon />
                  <AlertTitle>此连接无权从此存储桶读取。</AlertTitle>
                  <AlertDescription>
                    在附加此策略之前，任何人都无法回读会话日志，且新日志可能不会被存储。
                  </AlertDescription>
                </Alert>
              )}
              <Steps
                items={[
                  "In AWS, open IAM, then Policies, then Create policy.",
                  "Select the JSON tab and paste the policy below.",
                  "Attach it to the IAM user or role this connection authenticates as."
                ]}
              />
              <CodeBlock
                label="允许连接的凭据读写对象"
                value={iamPolicyFor(bucket ?? "", keyPrefix ?? "")}
              />
            </TabsContent>

            <TabsContent value="cors" className="space-y-4">
              {isCorsMissing && (
                <Alert variant="warning">
                  <TriangleAlertIcon />
                  <AlertTitle>此存储桶不允许来自此来源的请求。</AlertTitle>
                  <AlertDescription>
                    会话日志仍会被存储，但在关联此规则之前任何人都无法回读。
                  </AlertDescription>
                </Alert>
              )}
              <Steps
                items={[
                  `In AWS, open S3 and select the ${bucket ? `${bucket} bucket` : "bucket"}.`,
                  "Open the Permissions tab and find Cross-origin resource sharing (CORS).",
                  "Select Edit, paste the rule below, and save."
                ]}
              />
              <CodeBlock
                label="允许您的浏览器读回记录"
                value={corsPolicyFor(window.location.origin)}
              />
            </TabsContent>
          </Tabs>
        </DialogBody>

        <DialogFooter>
          {tab === "policy" && !hasCorsRule ? (
            <Button variant="av" type="button" onClick={() => pickTab("cors")}>
              下一步
            </Button>
          ) : (
            <Button variant="av" type="button" onClick={() => handleOpenChange(false)}>
              完成
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
