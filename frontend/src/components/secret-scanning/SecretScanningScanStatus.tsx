import { formatDistance } from "date-fns";
import { CheckIcon, ClockIcon, RotateCwIcon, XIcon } from "lucide-react";

import { Badge, Tooltip, TooltipContent, TooltipTrigger } from "@app/components/v3";
import { SecretScanningScanStatus } from "@app/hooks/api/secretScanningV2";

type Props = {
  status: SecretScanningScanStatus;
  statusMessage?: string | null;

  scannedAt?: string | null;
};

export const SecretScanningScanStatusBadge = ({
  status,
  statusMessage,

  scannedAt
}: Props) => {
  if (status === SecretScanningScanStatus.Failed) {
    let errorMessage = statusMessage;
    if (statusMessage) {
      try {
        errorMessage = JSON.stringify(JSON.parse(statusMessage), null, 2);
      } catch {
        errorMessage = statusMessage;
      }
    }

    return (
      <Tooltip selectable delayDuration={50}>
        <TooltipTrigger asChild>
          <Badge asChild variant="danger">
            <button
              type="button"
              aria-label="扫描错误：失败原因"
              onClick={(event) => event.stopPropagation()}
              className="outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <XIcon />
              扫描错误
            </button>
          </Badge>
        </TooltipTrigger>
        <TooltipContent side="left" sideOffset={5} className="max-w-sm">
          <div className="flex flex-col gap-2 py-1 whitespace-normal">
            <div>
              <div className="mb-2 flex self-start text-danger">
                <XIcon aria-hidden className="mr-1.5 ml-1 size-3.5" />
                <div className="text-xs">失败原因</div>
              </div>
              <div className="rounded-sm bg-surface-active p-2 text-xs break-words">
                {errorMessage}
              </div>
              {scannedAt && (
                <div className="mt-1 text-xs text-muted">
                  已尝试 {formatDistance(new Date(scannedAt), new Date(), { addSuffix: true })}
                </div>
              )}
            </div>
          </div>
        </TooltipContent>
      </Tooltip>
    );
  }

  if (status === SecretScanningScanStatus.Queued) {
    return (
      <Badge variant="neutral">
        <ClockIcon />
        排队中
      </Badge>
    );
  }

  if (status === SecretScanningScanStatus.Scanning) {
    return (
      <Badge variant="info">
        <RotateCwIcon className="animate-spin" />
        扫描中
      </Badge>
    );
  }

  return (
    <Badge variant="success">
      <CheckIcon />
      完成
    </Badge>
  );
};
