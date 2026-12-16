import { format } from "date-fns";
import {
  CheckIcon,
  ClockAlertIcon,
  Copy,
  Ellipsis,
  EyeIcon,
  GlobeIcon,
  HourglassIcon,
  Trash2
} from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  IconButton,
  OrgIcon,
  TableCell,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { copyToClipboard } from "@app/helpers/clipboard";
import {
  SecretSharingAccessType,
  TSharedSecret,
  useRevealSecretRequestValue
} from "@app/hooks/api/secretSharing";
import { UsePopUpState } from "@app/hooks/usePopUp";

export const RequestedSecretsRow = ({
  row,
  handlePopUpOpen
}: {
  row: TSharedSecret;
  handlePopUpOpen: (
    popUpName: keyof UsePopUpState<["deleteSecretRequestConfirmation", "revealSecretRequestValue"]>,
    data: unknown
  ) => void;
}) => {
  const { mutateAsync: revealSecretValue, isPending } = useRevealSecretRequestValue();

  let isExpired = false;
  if (row.expiresAt !== null && new Date(row.expiresAt) < new Date()) {
    isExpired = true;
  }

  return (
    <TableRow key={row.id}>
      <TableCell isTruncatable>
        {row.name || <span className="text-muted">未命名请求</span>}
      </TableCell>
      <TableCell>
        <Tooltip>
          <TooltipTrigger asChild>
            <span>
              <Badge
                variant={row.accessType === SecretSharingAccessType.Anyone ? "neutral" : "org"}
              >
                {row.accessType === SecretSharingAccessType.Anyone ? <GlobeIcon /> : <OrgIcon />}
                {row.accessType === SecretSharingAccessType.Anyone ? "任何人" : "组织"}
              </Badge>
            </span>
          </TooltipTrigger>
          <TooltipContent>
            {row.accessType === SecretSharingAccessType.Anyone
              ? "任何人都可以输入该密钥。"
              : "仅组织成员可以输入该密钥。"}
          </TooltipContent>
        </Tooltip>
      </TableCell>
      <TableCell>{format(new Date(row.createdAt), "MMM d, yyyy h:mm a")}</TableCell>
      <TableCell>
        {row.expiresAt ? (
          format(new Date(row.expiresAt), "MMM d, yyyy h:mm a")
        ) : (
          <span className="text-muted">从不</span>
        )}
      </TableCell>
      <TableCell>
        {isExpired && !row.encryptedSecret ? (
          <Badge variant="danger">
            <ClockAlertIcon />
            已过期
          </Badge>
        ) : (
          <Badge variant={row.encryptedSecret ? "success" : "warning"}>
            {row.encryptedSecret ? <CheckIcon /> : <HourglassIcon />}
            {row.encryptedSecret ? "已提供密钥" : "待处理密钥"}
          </Badge>
        )}
      </TableCell>
      <TableCell>
        <div className="flex items-center justify-end gap-x-4">
          {row.encryptedSecret && (
            <Button
              onClick={async () => {
                const secretRequest = await revealSecretValue({ id: row.id });
                handlePopUpOpen("revealSecretRequestValue", {
                  secretValue: secretRequest.secretValue,
                  secretRequestName: secretRequest.name
                });
              }}
              isPending={isPending}
              variant="ghost"
              size="xs"
            >
              <EyeIcon /> 显示密钥
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <IconButton
                className="ml-auto"
                variant="ghost"
                size="xs"
                aria-label={`${row.name || "secret request"} 的操作`}
              >
                <Ellipsis className="size-4" />
              </IconButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {!row.encryptedSecret && (
                <DropdownMenuItem
                  isDisabled={isExpired}
                  onClick={async () => {
                    try {
                      await copyToClipboard(
                        `${window.location.origin}/secret-request/secret/${row.id}`
                      );
                      createNotification({
                        text: "密钥请求链接已复制到剪贴板。",
                        type: "success"
                      });
                    } catch {
                      createNotification({
                        text: "无法复制链接。您的浏览器阻止了剪贴板访问。",
                        type: "error"
                      });
                    }
                  }}
                >
                  <Copy />
                  复制链接
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                variant="danger"
                onClick={() =>
                  handlePopUpOpen("deleteSecretRequestConfirmation", {
                    name: row.name || "this request",
                    id: row.id
                  })
                }
              >
                <Trash2 />
                删除
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </TableCell>
    </TableRow>
  );
};
