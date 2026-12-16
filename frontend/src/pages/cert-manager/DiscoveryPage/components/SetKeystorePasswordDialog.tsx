import { useEffect, useState } from "react";
import { EyeIcon, EyeOffIcon } from "lucide-react";

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldDescription,
  FieldLabel,
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput
} from "@app/components/v3";
import { TPkiInstallation, useUpdatePkiInstallation } from "@app/hooks/api";

export const RESCAN_POLL_INTERVAL_MS = 3000;
export const RESCAN_POLL_TIMEOUT_MS = 2 * 60 * 1000;

const MAX_PASSWORD_LENGTH = 1024;

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  projectId: string;
  installation?: TPkiInstallation;
  onSaved?: () => void;
};

export const SetKeystorePasswordDialog = ({
  isOpen,
  onOpenChange,
  projectId,
  installation,
  onSaved
}: Props) => {
  const [password, setPassword] = useState("");
  const [isRevealed, setIsRevealed] = useState(false);
  const updateInstallation = useUpdatePkiInstallation();

  useEffect(() => {
    if (!isOpen) return;
    setPassword("");
    setIsRevealed(false);
  }, [isOpen]);

  if (!installation) return null;

  const isChange = Boolean(installation.hasKeystorePassword);
  const filePath = installation.locationDetails.filePath ?? installation.name ?? "";

  const handleSave = async () => {
    await updateInstallation.mutateAsync({
      installationId: installation.id,
      keystorePassword: password,
      projectId
    });
    onSaved?.();
    onOpenChange(false);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && updateInstallation.isPending) return;
    onOpenChange(nextOpen);
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isChange ? "更改密码" : "设置密码"}</DialogTitle>
          <DialogDescription>
            密码适用于 <span className="font-mono text-foreground">{filePath}</span>。保存后将立即重新扫描该文件。
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSave().catch(() => undefined);
          }}
        >
          <Field>
            <FieldLabel>密钥库密码</FieldLabel>
            <InputGroup>
              <InputGroupInput
                type={isRevealed ? "text" : "password"}
                value={password}
                maxLength={MAX_PASSWORD_LENGTH}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                autoFocus
              />
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  size="xs"
                  aria-label={isRevealed ? "隐藏密码" : "显示密码"}
                  onClick={() => setIsRevealed((prev) => !prev)}
                >
                  {isRevealed ? <EyeOffIcon /> : <EyeIcon />}
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
            <FieldDescription>
              将加密存储且仅用于打开此文件。不会导入私钥。
            </FieldDescription>
          </Field>
          <DialogFooter className="mt-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              isDisabled={updateInstallation.isPending}
            >
              取消
            </Button>
            <Button
              type="submit"
              variant="project"
              isDisabled={!password || updateInstallation.isPending}
              isPending={updateInstallation.isPending}
            >
              保存
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
