import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, RefreshCw, ShieldAlert, TerminalSquare } from "lucide-react";

import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  CopyButton,
  Spinner
} from "@app/components/v3";
import {
  fetchPamDeviceVerification,
  PamAccessType,
  PamDeviceVerificationStatus,
  TPamDeviceVerification,
  TPamDeviceVerificationTicket,
  useStartPamDeviceVerification
} from "@app/hooks/api/pam";

const POLL_INTERVAL_MS = 2500;
const MAX_POLL_FAILURES = 3;
// Matches how long the server accepts a passed check
const CHECK_VALIDITY_MS = 5 * 60 * 1000;

type Props = {
  accountId: string;
  onVerified: (verificationId: string) => void;
  onExpired?: () => void;
  autoStart?: boolean;
  accessType?: PamAccessType;
  forRequest?: boolean;
};

export const DeviceVerification = ({
  accountId,
  onVerified,
  onExpired,
  autoStart,
  accessType,
  forRequest
}: Props) => {
  const startVerification = useStartPamDeviceVerification();
  const [ticket, setTicket] = useState<TPamDeviceVerificationTicket | null>(null);
  const [result, setResult] = useState<TPamDeviceVerification | null>(null);
  const [isStale, setIsStale] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const staleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onExpiredRef = useRef(onExpired);
  onExpiredRef.current = onExpired;
  // Bumped on every start and unmount so a poll from an earlier attempt can't overwrite the current one.
  const attemptRef = useRef(0);
  const onVerifiedRef = useRef(onVerified);
  onVerifiedRef.current = onVerified;

  const stopPolling = () => {
    attemptRef.current += 1;
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = null;
    if (staleTimerRef.current) clearTimeout(staleTimerRef.current);
    staleTimerRef.current = null;
  };

  const start = useCallback(async () => {
    stopPolling();
    const attempt = attemptRef.current;
    setResult(null);
    setIsStale(false);
    let next: TPamDeviceVerificationTicket;
    try {
      next = await startVerification.mutateAsync({
        accountId,
        accessType,
        forRequest
      });
    } catch {
      setTicket(null);
      return;
    }
    if (attempt !== attemptRef.current) return;
    setTicket(next);
    let failures = 0;
    const handle = setInterval(async () => {
      if (attempt !== attemptRef.current) {
        clearInterval(handle);
        return;
      }
      try {
        const verification = await fetchPamDeviceVerification(next.id);
        failures = 0;
        if (attempt !== attemptRef.current) return;
        if (verification.status === PamDeviceVerificationStatus.Pending) return;
        stopPolling();
        setResult(verification);
        if (verification.status === PamDeviceVerificationStatus.Passed) {
          const validForMs =
            verification.validForSeconds !== undefined
              ? verification.validForSeconds * 1000
              : CHECK_VALIDITY_MS;
          if (validForMs <= 0) {
            setIsStale(true);
            return;
          }
          onVerifiedRef.current(verification.id);
          staleTimerRef.current = setTimeout(() => {
            setIsStale(true);
            onExpiredRef.current?.();
          }, validForMs);
        }
      } catch {
        failures += 1;
        if (attempt !== attemptRef.current || failures < MAX_POLL_FAILURES) return;
        stopPolling();
        setResult({ id: next.id, status: PamDeviceVerificationStatus.Error });
      }
    }, POLL_INTERVAL_MS);
    pollRef.current = handle;
  }, [accountId, accessType, forRequest]);

  useEffect(() => {
    if (autoStart) start();
    return stopPolling;
  }, []);

  if (!ticket) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm text-muted">
          您将在本设备上运行一条 Infisical CLI 命令来进行检查。
        </p>
        <Button variant="pam" isFullWidth isPending={startVerification.isPending} onClick={start}>
          <TerminalSquare className="mr-1.5 size-4" />
          验证设备
        </Button>
      </div>
    );
  }

  if (!result) {
    const command = `infisical pam verify-device ${ticket.code} --domain '${window.location.origin}'`;
    return (
      <div className="flex flex-col gap-3">
        <span className="text-sm text-foreground">在此设备上运行此命令</span>
        <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-container px-4 py-3">
          <code className="font-mono text-sm break-all text-foreground">
            <span className="text-product-pam">$</span> {command}
          </code>
          <CopyButton ariaLabel="Copy command" value={command} />
        </div>
        <div className="flex items-center gap-2 text-xs text-muted">
          <Spinner size="xs" />
          正在等待 Infisical CLI。验证码将在 5 分钟后过期。
        </div>
      </div>
    );
  }

  if (result.status === PamDeviceVerificationStatus.Passed && isStale) {
    return (
      <div className="flex flex-col gap-4">
        <Alert variant="warning">
          <ShieldAlert />
          <AlertTitle>设备检查已过期</AlertTitle>
          <AlertDescription>
            设备检查有效期为 5 分钟。请重新检查此设备。
          </AlertDescription>
        </Alert>
        <Button
          variant="outline"
          isFullWidth
          onClick={start}
          isPending={startVerification.isPending}
        >
          <RefreshCw className="mr-1.5 size-4" />
          重新检查
        </Button>
      </div>
    );
  }

  if (result.status === PamDeviceVerificationStatus.Passed) {
    return (
      <div className="flex flex-col gap-3">
        <Alert variant="success">
          <CheckCircle2 />
          <AlertTitle>设备已验证</AlertTitle>
        </Alert>
      </div>
    );
  }

  if (result.status === PamDeviceVerificationStatus.Failed) {
    return (
      <div className="flex flex-col gap-4">
        <Alert variant="danger">
          <ShieldAlert />
          <AlertTitle>设备检查失败</AlertTitle>
          <AlertDescription>
            {result.message ??
              "此设备不符合您组织的设备要求。请联系您的 IT 团队。"}
          </AlertDescription>
        </Alert>
        <Button
          variant="outline"
          isFullWidth
          onClick={start}
          isPending={startVerification.isPending}
        >
          <RefreshCw className="mr-1.5 size-4" />
          重新检查
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Alert variant="warning">
        <ShieldAlert />
        <AlertTitle>
          {result.status === PamDeviceVerificationStatus.Expired
            ? "验证超时"
            : "无法验证此设备"}
        </AlertTitle>
        <AlertDescription>
          {result.status === PamDeviceVerificationStatus.Expired
            ? "在 Infisical CLI 检查此设备之前，验证码已过期。请重试以获取新的验证码。"
            : (result.message ?? "Infisical 无法检查此设备。请重试。")}
        </AlertDescription>
      </Alert>
      <Button variant="outline" isFullWidth onClick={start} isPending={startVerification.isPending}>
        <RefreshCw className="mr-1.5 size-4" />
        重试
      </Button>
    </div>
  );
};
