import { ReactNode, useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  Button,
  Field,
  FieldContent,
  FieldError,
  FieldFeedback,
  FieldLabel,
  Label,
  RadioGroup,
  RadioGroupItem,
  TextArea
} from "@app/components/v3";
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
  icon: ReactNode;
  title: string;
  description: ReactNode;
  reasonLabel: string;
  confirmLabel: string;
  dismissLabel: string;
  isConfirmDisabled?: boolean;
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
  isConfirmDisabled,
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
      // The backend's message is surfaced by the global mutation error handler (reactQuery.tsx).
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
    <AlertDialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isSubmitting) {
          onDismiss();
        }
      }}
    >
      <AlertDialogContent className="sm:max-w-xl!">
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
          <AlertDialogHeader>
            <AlertDialogMedia>{icon}</AlertDialogMedia>
            <AlertDialogTitle>{title}</AlertDialogTitle>
            <AlertDialogDescription>{description}</AlertDialogDescription>
          </AlertDialogHeader>
          {children}
          <Controller
            control={control}
            name="reason"
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel id="cancellation-reason-label">{reasonLabel}</FieldLabel>
                <RadioGroup
                  aria-labelledby="cancellation-reason-label"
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
                  {CANCELLATION_REASONS.map((reason) => {
                    const id = `cancellation-reason-${reason.value}`;
                    return (
                      <div key={reason.value} className="flex items-center gap-3">
                        <RadioGroupItem
                          id={id}
                          value={reason.value}
                          isError={Boolean(fieldState.error)}
                        />
                        <Label htmlFor={id} className="font-normal">
                          {reason.label}
                        </Label>
                      </div>
                    );
                  })}
                </RadioGroup>
                <FieldError>{fieldState.error?.message}</FieldError>
              </Field>
            )}
          />
          <Controller
            control={control}
            name="comment"
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel htmlFor="cancellation-comment">
                  {isOther ? "评论" : "备注（可选）"}
                </FieldLabel>
                <FieldContent>
                  <TextArea
                    {...field}
                    onChange={(event) => {
                      field.onChange(event);
                      setIsCommentNudged(false);
                    }}
                    id="cancellation-comment"
                    aria-describedby="cancellation-comment-hint"
                    rows={3}
                    maxLength={COMMENT_MAX_LENGTH}
                    disabled={isSubmitting}
                    placeholder={
                      isOther ? "您取消的原因是什么？" : "告诉我们怎样才能挽留您"
                    }
                    isError={Boolean(fieldState.error)}
                  />
                  <div className="flex justify-between gap-4">
                    <FieldFeedback
                      id="cancellation-comment-hint"
                      error={fieldState.error?.message}
                      description={
                        isCommentNudged
                          ? "请添加备注以便我们改进，或再次提交以跳过。"
                          : "请勿包含密钥、凭据或个人数据。"
                      }
                    />
                    <span className="text-2xs leading-snug text-muted tabular-nums">
                      {field.value.length}/{COMMENT_MAX_LENGTH}
                    </span>
                  </div>
                </FieldContent>
              </Field>
            )}
          />
          <AlertDialogFooter>
            <AlertDialogCancel isDisabled={isSubmitting}>{dismissLabel}</AlertDialogCancel>
            <Button
              type="submit"
              variant="danger"
              size="sm"
              isDisabled={isSubmitting || isConfirmDisabled}
              isPending={isSubmitting}
            >
              {confirmLabel}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
};
