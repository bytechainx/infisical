import { useState } from "react";
import { Button } from "@infisical/cipher/ui/button";
import { Field } from "@infisical/cipher/ui/field";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { Popover, PopoverContent, PopoverTrigger } from "@infisical/cipher/ui/popover";
import { Textarea } from "@infisical/cipher/ui/textarea";

import { ApprovalStatus } from "@app/hooks/api/secretApprovalRequest/types";
import { analytics, AnalyticsEvent } from "@app/lib/analytics";

import { failed, toast } from "../../../access/toast";
import { useV4Adapter, useV4Mode } from "../../../data/adapters";
import { useV4Session } from "../../../data/session/contract";
import type { ChangeRequest } from "./parts";

export const ReviewPopover = ({
  request,
  projectId,
  myReview,
  mergesOnApprove,
  disabledReason,
  emphasis
}: {
  request: ChangeRequest;
  projectId: string;
  myReview?: ChangeRequest["reviewers"][number];
  mergesOnApprove: boolean;
  disabledReason?: string;
  emphasis: boolean;
}) => {
  const secrets = useV4Adapter("secrets");
  const review = secrets.useReviewApprovalRequest();
  const merge = secrets.useMergeApprovalRequest();
  const mode = useV4Mode();
  const { organization } = useV4Session();
  const [open, setOpen] = useState(false);
  const [comment, setComment] = useState("");
  const [running, setRunning] = useState<"approve" | "merge" | "reject">();

  const submit = async (status: ApprovalStatus, andMerge = false) => {
    setRunning(andMerge ? "merge" : (status === ApprovalStatus.APPROVED && "approve") || "reject");
    if (mode === "live")
      analytics.captureForOrganization(
        AnalyticsEvent.SecretApprovalReviewSubmitted,
        organization.id,
        {
          projectId,
          mode: "single",
          decision: status === ApprovalStatus.APPROVED ? "approved" : "rejected",
          requestCount: 1,
          entryPoint: "request-detail",
          mergeRequested: andMerge
        }
      );
    try {
      await review.mutateAsync({ id: request.id, projectId, status, comment });
    } catch (error) {
      failed("Your review could not be saved", error);
      setRunning(undefined);
      return;
    }
    setOpen(false);
    setComment("");
    if (!andMerge) {
      setRunning(undefined);
      toast({
        tone: "ok",
        title:
          status === ApprovalStatus.APPROVED
            ? "您已批准此变更请求"
            : "您已拒绝此更改请求"
      });
      return;
    }
    try {
      await merge.mutateAsync({
        id: request.id,
        projectId,
        environment: request.environment,
        secretPath: request.secretPath
      });
      toast({ tone: "ok", title: "变更请求已合并" });
    } catch (error) {
      failed("Approved, but the change request could not be merged", error, Infinity);
    } finally {
      setRunning(undefined);
    }
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) setComment(myReview?.comment ?? "");
        setOpen(next);
      }}
    >
      <PopoverTrigger asChild>
        <Button variant={emphasis ? "primary" : "outline"} disabledReason={disabledReason}>
          {myReview ? "更新审核" : "审核更改"}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" style={{ width: 384 }}>
        <Stack gap={12}>
          <strong>{myReview ? "更新您的审核" : "完成您的审核"}</strong>
          <Field label="评论" optional>
            <Textarea
              rows={3}
              placeholder="添加评论"
              value={comment}
              onChange={(event) => setComment(event.target.value)}
            />
          </Field>
          <Inline gap={8} justify="end">
            <Button
              variant="outline"
              loading={running === "reject"}
              disabledReason={running ? "Wait for your review to submit" : undefined}
              onClick={() => submit(ApprovalStatus.REJECTED)}
            >
              拒绝
            </Button>
            <Button
              variant={mergesOnApprove ? "outline" : "accent"}
              loading={running === "approve"}
              disabledReason={running ? "Wait for your review to submit" : undefined}
              onClick={() => submit(ApprovalStatus.APPROVED)}
            >
              批准
            </Button>
            {mergesOnApprove && (
              <Button
                variant="accent"
                loading={running === "merge"}
                disabledReason={running ? "Wait for your review to submit" : undefined}
                onClick={() => submit(ApprovalStatus.APPROVED, true)}
              >
                批准并合并
              </Button>
            )}
          </Inline>
        </Stack>
      </PopoverContent>
    </Popover>
  );
};
