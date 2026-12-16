import { useEffect, useState } from "react";
import { FingerprintIcon } from "lucide-react";
import QRCode from "qrcode";

import { createNotification } from "@app/components/notifications";
import {
  Button,
  Field,
  FieldDescription,
  FieldLabel,
  Input,
  Skeleton,
  VerificationCodeForm
} from "@app/components/v3";
import { getMfaStepUpChallenge, TMfaStepUpChallenge } from "@app/helpers/mfaSession";
import { MfaMethod } from "@app/hooks/api/auth/types";
import { useEnrollMfa, useGetUserTotpRegistration } from "@app/hooks/api/users";
import { useRegisterPasskey } from "@app/hooks/api/webauthn";

import { EnrollmentStepUp } from "./EnrollmentStepUp";

type Props = {
  method: MfaMethod;
  onVerified: () => void | Promise<void>;
  variant?: React.ComponentProps<typeof Button>["variant"];
};

const TotpVerify = ({
  onVerified,
  variant
}: {
  onVerified: Props["onVerified"];
  variant: Props["variant"];
}) => {
  const [hasRegistered, setHasRegistered] = useState(false);
  const {
    data: registration,
    isPending,
    error: registrationError,
    refetch: refetchRegistration
  } = useGetUserTotpRegistration({ enabled: !hasRegistered });
  const { mutateAsync: enrollMfa, isPending: isVerifying } = useEnrollMfa();
  const [enrollStepUpChallenge, setEnrollStepUpChallenge] = useState<TMfaStepUpChallenge | null>(
    null
  );
  const stepUpChallenge = enrollStepUpChallenge ?? getMfaStepUpChallenge(registrationError);
  const [qrCodeUrl, setQrCodeUrl] = useState("");
  const [totp, setTotp] = useState("");
  const [verificationError, setVerificationError] = useState<string>();

  useEffect(() => {
    if (registration?.otpUrl) {
      setHasRegistered(true);
      QRCode.toDataURL(registration.otpUrl).then(setQrCodeUrl);
    }
  }, [registration?.otpUrl]);

  const manualSecret = registration?.otpUrl?.split("secret=")[1]?.split("&")[0];

  const handleVerify = async () => {
    setVerificationError(undefined);
    try {
      await enrollMfa({ method: MfaMethod.TOTP, totp: totp.trim() });
      createNotification({ text: "验证器应用已配置", type: "success" });
      await onVerified();
    } catch (error) {
      const challenge = getMfaStepUpChallenge(error);
      if (challenge) {
        setEnrollStepUpChallenge(challenge);
        return;
      }
      // The mutation's global error handler already surfaces the (more detailed)
      // failure toast; keep a local signal so the manual Retry action appears.
      setVerificationError("Invalid code. Please try again.");
    }
  };

  if (stepUpChallenge) {
    return (
      <EnrollmentStepUp
        challenge={stepUpChallenge}
        variant={variant}
        onVerified={async () => {
          setEnrollStepUpChallenge(null);
          if (registrationError) await refetchRegistration();
        }}
      />
    );
  }

  if (isPending) {
    return (
      <div className="space-y-4" aria-label="正在加载身份验证器设置">
        <Skeleton className="mx-auto h-44 w-44" />
        <Skeleton className="h-9 w-full" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        使用身份验证器应用扫描 QR 码，然后输入生成的 6 位验证码。
      </p>
      <div className="flex items-center justify-center rounded-lg bg-white p-4">
        {qrCodeUrl ? (
          <img src={qrCodeUrl} alt="验证器二维码" className="h-44 w-44" />
        ) : (
          <div className="h-44 w-44" />
        )}
      </div>
      {manualSecret && (
        <p className="text-xs text-muted">
          无法扫描？请手动输入此密钥：{" "}
          <code className="rounded border border-border bg-container px-2 py-0.5 font-mono text-foreground">
            {manualSecret}
          </code>
        </p>
      )}
      <VerificationCodeForm
        name="totp-enrollment-code"
        value={totp}
        onChange={(value, reason) => {
          setTotp(value.replace(/\D/g, "").slice(0, 6));
          if (reason === "input") setVerificationError(undefined);
        }}
        onSubmit={handleVerify}
        submitVariant={variant}
        isPending={isVerifying}
        error={verificationError}
      />
    </div>
  );
};

const WebAuthnVerify = ({
  onVerified,
  variant
}: {
  onVerified: Props["onVerified"];
  variant: Props["variant"];
}) => {
  const [stepUpChallenge, setStepUpChallenge] = useState<TMfaStepUpChallenge | null>(null);
  const { registerPasskey, isRegistering } = useRegisterPasskey({
    onStepUpRequired: setStepUpChallenge
  });
  const { mutateAsync: enrollMfa } = useEnrollMfa();
  const [name, setName] = useState("");

  const handleRegister = async () => {
    const ok = await registerPasskey(name, async (registrationResponse, resolvedName) => {
      await enrollMfa({
        method: MfaMethod.WEBAUTHN,
        registrationResponse,
        name: resolvedName
      });
    });
    if (ok) {
      await onVerified();
    }
  };

  // Browsers only open the passkey prompt from a user gesture, so after the step-up
  // the user selects Register again instead of it retrying on its own.
  if (stepUpChallenge) {
    return (
      <EnrollmentStepUp
        challenge={stepUpChallenge}
        variant={variant}
        onVerified={() => {
          setStepUpChallenge(null);
          createNotification({
            text: "已验证。选择“注册通行密钥”以继续。",
            type: "success"
          });
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        使用 Face ID、Touch ID、安全密钥或您的设备注册通行密钥。您还可以为其命名以便日后识别。
      </p>
      <Field>
        <FieldLabel htmlFor="mfa-passkey-name">通行密钥名称</FieldLabel>
        <Input
          id="mfa-passkey-name"
          variant="outlined"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="可选"
        />
        <FieldDescription>使用便于您识别此设备的名称。</FieldDescription>
      </Field>
      <Button variant={variant} isPending={isRegistering} onClick={handleRegister}>
        <FingerprintIcon /> 注册通行密钥
      </Button>
    </div>
  );
};

export const VerifyStep = ({ method, onVerified, variant = "project" }: Props) => {
  if (method === MfaMethod.TOTP) return <TotpVerify onVerified={onVerified} variant={variant} />;
  return <WebAuthnVerify onVerified={onVerified} variant={variant} />;
};
