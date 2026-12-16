import { useState } from "react";
import { FingerprintIcon, PlusIcon, TrashIcon, TriangleAlertIcon } from "lucide-react";

import { EnrollmentStepUp } from "@app/components/mfa/setup";
import { createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertTitle,
  Button,
  Field,
  FieldLabel,
  Input,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  Skeleton
} from "@app/components/v3";
import { TMfaStepUpChallenge } from "@app/helpers/mfaSession";
import { useGetWebAuthnCredentials, useRegisterPasskey } from "@app/hooks/api/webauthn";

import { useRemovePasskey } from "./useRemovePasskey";

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

export const PasskeyManagerDialog = ({ isOpen, onOpenChange }: Props) => {
  const { data, isPending, isError, refetch } = useGetWebAuthnCredentials();
  const credentials = data?.credentials ?? [];
  const [stepUpChallenge, setStepUpChallenge] = useState<TMfaStepUpChallenge | null>(null);
  const { registerPasskey, isRegistering } = useRegisterPasskey({
    onStepUpRequired: setStepUpChallenge
  });
  const { removePasskey, isBusy: isRemoving } = useRemovePasskey();

  const [name, setName] = useState("");
  const [credentialToRemove, setCredentialToRemove] = useState<{ id: string; name: string } | null>(
    null
  );

  const handleAdd = async () => {
    if (await registerPasskey(name)) {
      setName("");
    }
  };

  // Hardware security keys registered before the server pinned ES256/RS256 may hold an
  // EdDSA credential that FIPS instances cannot verify at sign-in. We can't inspect the
  // credential's algorithm client-side, so on FIPS instances surface a soft notice
  // whenever a security-key credential is present. Platform and phone passkeys always
  // report "internal"/"hybrid" transports and are unaffected, and non-FIPS instances
  // verify EdDSA fine.
  const hasSecurityKeyCredential =
    Boolean(data?.fipsEnabled) &&
    credentials.some(
      (credential) =>
        !credential.transports?.length ||
        !credential.transports.some(
          (transport) => transport === "internal" || transport === "hybrid"
        )
    );

  // Removing weakens a login second factor, so it goes through the step-up MFA
  // challenge; the confirm dialog stays open until the challenge completes and the
  // removal succeeds.
  const handleDelete = () => {
    if (!credentialToRemove) return;
    removePasskey(credentialToRemove.id, () => setCredentialToRemove(null));
  };

  return (
    <>
      <Sheet
        open={isOpen}
        onOpenChange={(open) => {
          if (!open) setStepUpChallenge(null);
          onOpenChange(open);
        }}
      >
        <SheetContent side="right" className="flex flex-col gap-0 sm:max-w-lg">
          <SheetHeader className="border-b">
            <SheetTitle>管理通行密钥</SheetTitle>
            <SheetDescription>
              通行密钥使用 Face ID、Touch ID、安全密钥或您的设备进行登录。
            </SheetDescription>
          </SheetHeader>

          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
            <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-end">
              <Field className="flex-1">
                <FieldLabel htmlFor="new-passkey-name">通行密钥名称</FieldLabel>
                <Input
                  id="new-passkey-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="新通行密钥名称（可选）"
                />
              </Field>
              <Button
                variant="neutral"
                isPending={isRegistering}
                isDisabled={Boolean(stepUpChallenge)}
                onClick={handleAdd}
              >
                <PlusIcon /> 添加
              </Button>
            </div>

            {stepUpChallenge && (
              <div className="rounded-lg border border-border bg-container p-4">
                <EnrollmentStepUp
                  challenge={stepUpChallenge}
                  variant="neutral"
                  onVerified={() => {
                    setStepUpChallenge(null);
                    createNotification({
                      text: "已验证。选择“添加”以注册您的通行密钥。",
                      type: "success"
                    });
                  }}
                />
              </div>
            )}

            {hasSecurityKeyCredential && (
              <Alert variant="warning">
                <TriangleAlertIcon />
                <AlertTitle>正在使用硬件安全密钥吗？</AlertTitle>
                <AlertDescription>
                  <p>
                    此前添加的安全密钥（如 YubiKey）可能使用了在某些实例上会导致双因素认证失败的签名算法。如果使用安全密钥登录失败，请在此处将其移除并重新添加。
                  </p>
                </AlertDescription>
              </Alert>
            )}

            {isPending && (
              <div className="flex flex-col gap-2" aria-label="正在加载通行密钥">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            )}
            {!isPending && isError && (
              <Alert variant="danger">
                <TriangleAlertIcon />
                <AlertTitle>无法加载通行密钥</AlertTitle>
                <AlertDescription>
                  <Button size="sm" variant="outline" onClick={() => refetch()}>
                    重试
                  </Button>
                </AlertDescription>
              </Alert>
            )}
            {!isPending && !isError && (
              <div className="flex flex-col gap-2">
                {credentials.length === 0 && (
                  <p className="rounded-lg border border-border bg-container p-4 text-center text-sm text-muted">
                    尚未注册任何通行密钥。
                  </p>
                )}
                {credentials.map((credential) => (
                  <div
                    key={credential.id}
                    className="flex flex-col items-stretch justify-between gap-3 rounded-lg border border-border bg-container p-3 sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <FingerprintIcon className="text-muted" />
                      <div className="min-w-0">
                        <p className="truncate text-sm text-foreground">
                          {credential.name || "未命名的通行密钥"}
                        </p>
                        <p className="text-xs text-muted">
                          已添加 {new Date(credential.createdAt).toLocaleDateString()}
                          {credential.lastUsedAt &&
                            `· 上次使用：${new Date(credential.lastUsedAt).toLocaleDateString()}`}
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="danger"
                      size="sm"
                      className="self-end sm:self-auto"
                      onClick={() =>
                        setCredentialToRemove({
                          id: credential.id,
                          name: credential.name || "Unnamed passkey"
                        })
                      }
                    >
                      <TrashIcon /> 移除
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <AlertDialog
        open={credentialToRemove !== null}
        onOpenChange={(open) => !open && !isRemoving && setCredentialToRemove(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确定要移除通行密钥吗？</AlertDialogTitle>
            <AlertDialogDescription>
              {`“${credentialToRemove?.name}”将不再可用作第二验证因素。您随时可以重新注册。`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel isDisabled={isRemoving}>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              isPending={isRemoving}
              onClick={(event) => {
                event.preventDefault();
                handleDelete();
              }}
            >
              移除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
