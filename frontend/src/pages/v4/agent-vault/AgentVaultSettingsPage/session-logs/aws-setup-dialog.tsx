import { useEffect, useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import { Button } from "@infisical/cipher/ui/button";
import { Code } from "@infisical/cipher/ui/code";
import { CodeBlock } from "@infisical/cipher/ui/code-block";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { Stack } from "@infisical/cipher/ui/layout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@infisical/cipher/ui/tabs";
import { SmallText } from "@infisical/cipher/ui/text";

import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { ProviderLabel } from "@app/pages/v4/components/provider-label";

import { useProjectScope } from "../../../access/project/scope";
import { useV4Adapter } from "../../../data/adapters";

import css from "./aws-setup-dialog.module.css";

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
  <Stack gap={4}>
    {items.map((item, index) => (
      <SmallText key={item} muted>
        {index + 1}. {item}
      </SmallText>
    ))}
  </Stack>
);

export const HostBlockedMessage = ({ host }: { host: string }) => (
  <>
    您的浏览器无法访问 <Code>{host}</Code>，因为此 Infisical 实例不允许该主机。请联系 Infisical 管理员允许该主机。
  </>
);

type TabValue = "policy" | "cors";

export const AwsSetupDialog = ({
  open,
  onOpenChange,
  bucket,
  keyPrefix,
  unsaved = false
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bucket: string | null;
  keyPrefix: string | null;
  unsaved?: boolean;
}) => {
  const { orgId, projectId } = useProjectScope();
  const settings = useV4Adapter("agentVaultSettings");
  const { data: savedReadCheck } = settings.useSessionLogReadCheck(
    orgId,
    projectId,
    open && !unsaved
  );
  const { recheck } = settings.useSessionLogReadCheckActions(orgId, projectId);
  // The check reads the saved bucket, so it says nothing about a bucket that is only typed in.
  const readCheck = unsaved ? null : savedReadCheck;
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
    if (!next) recheck();
    onOpenChange(next);
  };

  useEffect(() => {
    if (!open) return;
    setTab(isCorsMissing ? "cors" : "policy");
    setHasPickedTab(false);
  }, [open]);

  useEffect(() => {
    if (isCorsMissing && !hasPickedTab) setTab("cors");
  }, [isCorsMissing, hasPickedTab]);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            <ProviderLabel kind="app-connection" value={AppConnection.AWS}>
              AWS 设置
            </ProviderLabel>
          </DialogTitle>
          <DialogDescription>
            {unsaved
              ? "开启会话日志并保存时，系统会检查 Infisical 是否可写入该存储桶，因此请先附加 IAM 策略。CORS 规则允许浏览器读回记录。"
              : "Infisical 需要该 IAM 策略才能写入记录，而您的浏览器需要该 CORS 规则才能将其读回。"}
          </DialogDescription>
        </DialogHeader>
        <Stack gap={16}>
          {readCheck?.status === "host-blocked" && (
            <Alert tone="warn" title="此主机已被阻止">
              <HostBlockedMessage host={readCheck.host} />
            </Alert>
          )}
          <Tabs value={tab} onChange={(next) => pickTab(next as TabValue)}>
            <TabsList aria-label="AWS 配置步骤">
              <TabsTrigger value="policy">1. IAM 策略</TabsTrigger>
              <TabsTrigger value="cors">2. CORS 规则</TabsTrigger>
            </TabsList>
            <div className={css.panels}>
              <TabsContent value="policy" forceMount className={css.fill}>
                <Stack gap={16}>
                  {readAccess === "access-denied" && (
                    <Alert
                      tone="warn"
                      title="此连接无权从此存储桶读取"
                    >
                      在附加此策略之前，任何人都无法回读会话日志，且新日志可能不会被存储。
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
                    className={css.fillCode}
                    label="IAM 策略"
                    language="json"
                    copyLabel="Copy IAM policy"
                    code={iamPolicyFor(bucket ?? "", keyPrefix ?? "")}
                  />
                </Stack>
              </TabsContent>
              <TabsContent value="cors" forceMount>
                <Stack gap={16}>
                  {isCorsMissing && (
                    <Alert
                      tone="warn"
                      title="此存储桶不允许来自此来源的请求"
                    >
                      会话日志仍会被存储，但在关联此规则之前任何人都无法回读。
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
                    label="CORS 规则"
                    language="json"
                    copyLabel="Copy CORS rule"
                    code={corsPolicyFor(window.location.origin)}
                  />
                </Stack>
              </TabsContent>
            </div>
          </Tabs>
        </Stack>
        <DialogFooter>
          {tab === "policy" && !hasCorsRule ? (
            <Button type="button" onClick={() => pickTab("cors")}>
              下一步
            </Button>
          ) : (
            <Button type="button" onClick={() => handleOpenChange(false)}>
              完成
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
