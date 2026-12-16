import { useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import { Button } from "@infisical/cipher/ui/button";
import { Checkbox } from "@infisical/cipher/ui/checkbox";
import { Code } from "@infisical/cipher/ui/code";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { Field } from "@infisical/cipher/ui/field";
import { Stack } from "@infisical/cipher/ui/layout";
import { Snippet } from "@infisical/cipher/ui/snippet";

import type { TCreatedEncryptionKeyRotation } from "@app/hooks/api/admin/types";

import { saved } from "../../access/toast";

const GeneratedKey = ({
  generatedKey,
  onClose
}: {
  generatedKey: TCreatedEncryptionKeyRotation;
  onClose: () => void;
}) => {
  const [acceptsReplacement, setAcceptsReplacement] = useState(false);
  const removes = generatedKey.removesExpiringKey;
  return (
    <DialogContent style={{ maxWidth: 720 }}>
      <DialogHeader>
        <DialogTitle>复制您的新加密密钥</DialogTitle>
        <DialogDescription>
          这仅会显示一次。如果在应用前丢失，请将其废弃并重新生成。
        </DialogDescription>
      </DialogHeader>
      <Stack gap={16}>
        <Field label="设置此环境变量" wide>
          <Snippet
            label="加密密钥环境变量"
            value={`ENCRYPTION_KEY=${generatedKey.key}`}
            copyLabel="Copy encryption key"
            onCopy={() => saved("Copied encryption key")}
          />
        </Field>
        <Field
          wide
          label="标签"
          description="请将此内容与密钥一同保存，用于识别数据库备份所需的密钥。"
        >
          <Snippet
            label="密钥标签"
            value={generatedKey.label}
            copyLabel="Copy key label"
            onCopy={() => saved("Copied key label")}
          />
        </Field>
        {removes && (
          <Checkbox
            checked={acceptsReplacement}
            onChange={setAcceptsReplacement}
            label={
              <>
                应用此密钥将移除{" "}
                {removes.label ? (
                  <>
                    标记为以下的密钥： <Code>{removes.label}</Code>
                  </>
                ) : (
                  "来自之前轮换且仍在过期中的密钥"
                )}
                。任何基于此已移除密钥启动的实例都将失败。当前活动密钥不会被移除，它将成为新的即将过期密钥。
              </>
            }
          />
        )}
        <Alert tone="info">
          尚未发生更改。部署此值后，轮换将在首个实例使用该值启动时生效。
        </Alert>
      </Stack>
      <DialogFooter>
        <Button
          variant="primary"
          disabledReason={
            removes && !acceptsReplacement ? "Confirm that the expiring key is removed" : undefined
          }
          onClick={onClose}
        >
          我已保存密钥
        </Button>
      </DialogFooter>
    </DialogContent>
  );
};

export const GeneratedKeyDialog = ({
  generatedKey,
  onClose
}: {
  generatedKey: TCreatedEncryptionKeyRotation | null;
  onClose: () => void;
}) => (
  <Dialog open={Boolean(generatedKey)} onOpenChange={(open) => !open && onClose()}>
    {generatedKey && (
      <GeneratedKey key={generatedKey.label} generatedKey={generatedKey} onClose={onClose} />
    )}
  </Dialog>
);
