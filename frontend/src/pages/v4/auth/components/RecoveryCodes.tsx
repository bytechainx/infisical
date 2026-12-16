import { useState } from "react";
import { Button } from "@infisical/cipher/ui/button";
import { Checkbox } from "@infisical/cipher/ui/checkbox";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { toast } from "@infisical/cipher/ui/sonner";

import { copyText } from "../../clipboard";
import { AuthPage } from "./AuthPage";

import styles from "../auth.module.css";

export const RecoveryCodesPanel = ({ recoveryCodes }: { recoveryCodes: string[] }) => {
  const handleDownload = () => {
    const blob = new Blob([recoveryCodes.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `infisical-recovery-codes-${new Date().toISOString().split("T")[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopy = async () => {
    if (
      await copyText(
        recoveryCodes.join("\n"),
        "Failed to copy recovery codes. Please download them instead."
      )
    ) {
      toast.success("恢复代码已复制");
    }
  };

  return (
    <Stack gap={12}>
      <ol className={styles.codes}>
        {recoveryCodes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ol>
      <Inline gap={8} wrap={false}>
        <Button
          type="button"
          variant="outline"
          icon="download"
          className="flex-1"
          onClick={handleDownload}
        >
          下载
        </Button>
        <Button type="button" variant="outline" icon="copy" className="flex-1" onClick={handleCopy}>
          复制
        </Button>
      </Inline>
    </Stack>
  );
};

type Props = {
  recoveryCodes: string[];
  isPending?: boolean;
  onContinue: () => void;
};

export const RecoveryCodes = ({ recoveryCodes, isPending, onContinue }: Props) => {
  const [isAcknowledged, setIsAcknowledged] = useState(false);

  return (
    <AuthPage
      variant="focused"
      pageTitle="Two-Factor Authentication"
      title="保存您的恢复码"
      description="每个备用码仅可使用一次，在您无法使用其他验证方式时可用于登录。"
    >
      <RecoveryCodesPanel recoveryCodes={recoveryCodes} />
      <Checkbox
        label="我已将恢复代码保存在安全的地方"
        checked={isAcknowledged}
        onCheckedChange={(checked) => setIsAcknowledged(checked === true)}
      />
      <Button
        type="button"
        variant="accent"
        size="lg"
        className="w-full"
        loading={isPending}
        disabledReason={isAcknowledged ? undefined : "Confirm you saved your recovery codes first"}
        onClick={onContinue}
      >
        继续
      </Button>
    </AuthPage>
  );
};
