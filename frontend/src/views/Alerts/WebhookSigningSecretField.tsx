import { useFormContext, useWatch } from "react-hook-form";
import { PlusIcon, TrashIcon } from "lucide-react";

import { FieldLabelWithTooltip } from "@app/components/secret-rotations-v2/forms/shared";
import { Button, Field, FieldContent, FieldError, IconButton } from "@app/components/v3";
import { TChannelsForm } from "@app/hooks/api/alerts";

import { getChannelErrors, useChannelPath } from "./channelPath";
import { ChannelSecretInput, KEEP_PLACEHOLDER } from "./ChannelSecretInput";

type Props = {
  index: number;
};

export const WebhookSigningSecretField = ({ index }: Props) => {
  const {
    control,
    register,
    setValue,
    formState: { errors }
  } = useFormContext<TChannelsForm>();
  const channelPath = useChannelPath(index);
  const [isEnabled, hasSigningSecret, channelId] = useWatch({
    control,
    name: [
      `${channelPath}.signingSecretEnabled`,
      `${channelPath}.hasSigningSecret`,
      `${channelPath}.id`
    ]
  });

  const setEnabled = (enabled: boolean) => {
    setValue(`${channelPath}.signingSecretEnabled`, enabled, { shouldDirty: true });
    setValue(`${channelPath}.signingSecret`, "");
  };

  return (
    <Field>
      <FieldLabelWithTooltip
        htmlFor={isEnabled ? `${channelPath}-signingSecret` : undefined}
        tooltip="在 x-infisical-signature 请求头中对每个请求进行签名，以便您的端点验证请求是否来自 Infisical。"
      >
        签名密钥 <span className="text-muted">（可选）</span>
      </FieldLabelWithTooltip>
      <FieldContent>
        {isEnabled ? (
          <>
            <div className="flex items-start gap-2">
              <div className="grow">
                <ChannelSecretInput
                  id={`${channelPath}-signingSecret`}
                  placeholder={channelId && hasSigningSecret ? KEEP_PLACEHOLDER : ""}
                  isError={Boolean(getChannelErrors(errors, channelPath)?.signingSecret)}
                  registration={register(`${channelPath}.signingSecret`)}
                />
              </div>
              <IconButton
                aria-label="移除签名密钥"
                variant="outline"
                onClick={() => setEnabled(false)}
              >
                <TrashIcon className="size-4" />
              </IconButton>
            </div>
            <FieldError errors={[getChannelErrors(errors, channelPath)?.signingSecret]} />
          </>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="xs"
            className="self-start"
            onClick={() => setEnabled(true)}
          >
            <PlusIcon className="size-3.5" />
            添加签名密钥
          </Button>
        )}
      </FieldContent>
    </Field>
  );
};
