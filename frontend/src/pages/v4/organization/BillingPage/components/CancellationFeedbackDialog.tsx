import { type ReactNode, useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@infisical/cipher/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { Field } from "@infisical/cipher/ui/field";
import type { IconName } from "@infisical/cipher/ui/icon";
import { Media } from "@infisical/cipher/ui/item";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { RadioGroup, RadioGroupItem } from "@infisical/cipher/ui/radio-group";
import { SmallText } from "@infisical/cipher/ui/text";
import { Textarea } from "@infisical/cipher/ui/textarea";
import { z } from "zod";

import { analytics, AnalyticsEvent, type BillingCancellationAction } from "@app/lib/analytics";

// Values match Stripe's subscription cancellation_details.feedback enum, the same reasons the Stripe
// Customer Portal collects, so in-app and portal feedback share one vocabulary.
const CANCELLATION_REASONS = [
  { value: "too_expensive", label: "价格过高" },
  { value: "missing_features", label: "缺失功能" },
  { value: "switched_service", label: "正在切换到其他服务" },
  { value: "unused", label: "使用频率不够" },
  { value: "too_complex", label: "使用过于复杂" },
  { value: "low_quality", label: "质量问题" },
  { value: "customer_service", label: "客户服务体验差" },
  { value: "other", label: "其他" }
] as const;

const COMMENT_MAX_LENGTH = 500;

type CancellationReason = (typeof CANCELLATION_REASONS)[number]["value"];

const formSchema = z.object({
  reason: z.enum(
    CANCELLATION_REASONS.map((reason) => reason.value) as [
      CancellationReason,
      ...CancellationReason[]
    ],
    { message: "Select a reason to continue." }
  ),
  comment: z
    .string()
    .trim()
    .max(COMMENT_MAX_LENGTH, `请将评论控制在 ${COMMENT_MAX_LENGTH} 个字符以内。`)
});

type FormData = z.infer<typeof formSchema>;

type Props = {
  orgId: string;
  productId: string;
  action: BillingCancellationAction;
  icon: IconName;
  title: string;
  description: ReactNode;
  reasonLabel: string;
  confirmLabel: string;
  dismissLabel: string;
  confirmDisabledReason?: string;
  children?: ReactNode;
  // Runs the cancellation; rejects when it fails so the dialog stays open and no reason is recorded.
  onConfirm: () => Promise<unknown>;
  onConfirmed: () => void;
  onDismiss: () => void;
};

export const CancellationFeedbackDialog = ({
  orgId,
  productId,
  action,
  icon,
  title,
  description,
  reasonLabel,
  confirmLabel,
  dismissLabel,
  confirmDisabledReason,
  children,
  onConfirm,
  onConfirmed,
  onDismiss
}: Props) => {
  const {
    control,
    handleSubmit,
    setFocus,
    formState: { isSubmitting }
  } = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: { comment: "" }
  });

  const isOther = useWatch({ control, name: "reason" }) === "other";
  const [isCommentNudged, setIsCommentNudged] = useState(false);

  useEffect(() => {
    if (isCommentNudged && !isSubmitting) {
      setFocus("comment");
    }
  }, [isCommentNudged, isSubmitting, setFocus]);

  const onSubmit = async ({ reason, comment }: FormData) => {
    if (reason === "other" && !comment && !isCommentNudged) {
      setIsCommentNudged(true);
      return;
    }
    try {
      await onConfirm();
    } catch {
      return;
    }
    analytics.captureForOrganization(AnalyticsEvent.BillingCancellationReasonSubmitted, orgId, {
      action,
      productId,
      reason,
      ...(comment && { comment })
    });
    onConfirmed();
  };

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isSubmitting) {
          onDismiss();
        }
      }}
    >
      <DialogContent pending={isSubmitting}>
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogHeader>
            <Inline gap={12} align="start" wrap={false}>
              <Media icon={icon} tone="bad" />
              <div className="flex min-w-0 flex-col gap-1">
                <DialogTitle>{title}</DialogTitle>
                <DialogDescription>{description}</DialogDescription>
              </div>
            </Inline>
          </DialogHeader>
          {children}
          <Controller
            control={control}
            name="reason"
            render={({ field, fieldState }) => (
              <Field group label={reasonLabel} error={fieldState.error?.message}>
                <RadioGroup
                  aria-label={reasonLabel}
                  value={field.value ?? ""}
                  onValueChange={(value) => {
                    field.onChange(value);
                    setIsCommentNudged(false);
                    if (value === "other") {
                      setFocus("comment");
                    }
                  }}
                  disabled={isSubmitting}
                  className="sm:grid-cols-2"
                >
                  {CANCELLATION_REASONS.map((reason) => (
                    <RadioGroupItem
                      key={reason.value}
                      id={`cancellation-reason-${reason.value}`}
                      value={reason.value}
                      label={reason.label}
                      aria-invalid={Boolean(fieldState.error) || undefined}
                    />
                  ))}
                </RadioGroup>
              </Field>
            )}
          />
          <Controller
            control={control}
            name="comment"
            render={({ field, fieldState }) => (
              <Stack gap={4}>
                <Field
                  label="评论"
                  optional={!isOther}
                  error={fieldState.error?.message}
                  description={
                    isCommentNudged
                      ? "请添加备注以便我们改进，或再次提交以跳过。"
                      : "请勿包含密钥、凭据或个人数据。"
                  }
                >
                  <Textarea
                    {...field}
                    onChange={(event) => {
                      field.onChange(event);
                      setIsCommentNudged(false);
                    }}
                    rows={3}
                    maxLength={COMMENT_MAX_LENGTH}
                    disabled={isSubmitting}
                    placeholder={
                      isOther ? "您取消的原因是什么？" : "告诉我们怎样才能挽留您"
                    }
                  />
                </Field>
                <div className="self-end tabular-nums">
                  <SmallText muted>
                    {field.value.length}/{COMMENT_MAX_LENGTH}
                  </SmallText>
                </div>
              </Stack>
            )}
          />
          <DialogFooter>
            <Button
              variant="outline"
              onClick={onDismiss}
              disabledReason={isSubmitting ? "Wait for the cancellation to finish" : undefined}
            >
              {dismissLabel}
            </Button>
            <Button
              type="submit"
              variant="destructive"
              disabledReason={confirmDisabledReason}
              loading={isSubmitting}
            >
              {confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
