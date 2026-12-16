import { type MouseEvent, useRef } from "react";
import { Check, Copy } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  ButtonGroup,
  Field,
  FieldLabel,
  IconButton,
  Input,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { copyToClipboard } from "@app/helpers/clipboard";
import { useToggle } from "@app/hooks";

type Props = {
  invite: { email: string; link: string };
};

export const OrgInviteLink = ({ invite }: Props) => {
  const [isInviteLinkCopied, setInviteLinkCopied] = useToggle(false);
  const isCopying = useRef(false);

  const copyLinkToClipboard = async (event: MouseEvent<HTMLButtonElement>) => {
    if (isInviteLinkCopied || isCopying.current) return;
    isCopying.current = true;

    try {
      await copyToClipboard(invite.link, event.currentTarget);
      setInviteLinkCopied.timedToggle();

      createNotification({
        type: "info",
        text: "已将邀请链接复制到剪贴板"
      });
    } catch {
      createNotification({
        type: "error",
        text: "无法访问剪贴板。请选中字段中的链接并复制。"
      });
    } finally {
      isCopying.current = false;
    }
  };

  return (
    <Field>
      <FieldLabel htmlFor={`invite-link-${invite.email}`}>
        邀请对象 <span className="font-medium text-foreground">{invite.email}</span>
      </FieldLabel>
      <ButtonGroup className="w-full">
        <Input
          id={`invite-link-${invite.email}`}
          value={invite.link}
          readOnly
          aria-label={`${invite.email} 的邀请链接`}
          className="font-mono"
        />
        <Tooltip>
          <TooltipTrigger asChild>
            <IconButton
              variant="outline"
              aria-label={`复制 ${invite.email} 的邀请链接`}
              onClick={copyLinkToClipboard}
            >
              {isInviteLinkCopied ? <Check /> : <Copy />}
            </IconButton>
          </TooltipTrigger>
          <TooltipContent>{isInviteLinkCopied ? "已复制" : "复制"}</TooltipContent>
        </Tooltip>
      </ButtonGroup>
    </Field>
  );
};
