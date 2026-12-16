import { Alert, AlertDescription } from "@infisical/cipher/ui/alert";
import { Button } from "@infisical/cipher/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { Field } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Stack } from "@infisical/cipher/ui/layout";
import { Snippet } from "@infisical/cipher/ui/snippet";

export type TOauthClientSecretData = {
  clientName: string;
  clientId: string;
  clientSecret: string;
};

export const OauthClientSecretDialog = ({
  data,
  onClose
}: {
  data?: TOauthClientSecretData;
  onClose: () => void;
}) => (
  <Dialog open={Boolean(data)} onOpenChange={(open) => !open && onClose()}>
    <DialogContent
      onInteractOutside={(event) => event.preventDefault()}
      onEscapeKeyDown={(event) => event.preventDefault()}
    >
      <DialogHeader>
        <DialogTitle>OAuth 客户端凭据</DialogTitle>
        <DialogDescription>
          使用这些凭据进行注册 {data?.clientName || "此应用"} 作为外部平台上的 OAuth 提供商。
        </DialogDescription>
      </DialogHeader>
      <Stack gap={16}>
        <Alert tone="warn">
          <Icon name="alert" />
          <AlertDescription>
            客户端密钥仅显示一次，请妥善保管。之后您将无法再次查看，只能对其进行轮换。
          </AlertDescription>
        </Alert>
        <Field label="客户端 ID" wide>
          <Snippet label="客户端 ID" copyLabel="Copy client ID" value={data?.clientId ?? ""} />
        </Field>
        <Field label="客户端密钥" wide>
          <Snippet
            label="客户端密钥"
            copyLabel="Copy client secret"
            value={data?.clientSecret ?? ""}
          />
        </Field>
      </Stack>
      <DialogFooter>
        <DialogClose asChild>
          <Button>完成</Button>
        </DialogClose>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);
