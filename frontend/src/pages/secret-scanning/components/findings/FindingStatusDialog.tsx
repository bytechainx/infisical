import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { InfoIcon } from "lucide-react";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  TextArea
} from "@app/components/v3";
import { SECRET_SCANNING_FINDING_STATUS_MAP } from "@app/helpers/secretScanningV2";
import {
  SecretScanningFindingStatus,
  TSecretScanningFinding,
  useUpdateMultipleSecretScanningFinding
} from "@app/hooks/api/secretScanningV2";

const formSchema = z.object({
  comment: z.string().trim().max(1024, "评论不能超过 1024 个字符")
});

type TFormData = z.infer<typeof formSchema>;

type Props = {
  findings: TSecretScanningFinding[];
  status: SecretScanningFindingStatus | null;
  onOpenChange: (isOpen: boolean) => void;
  onComplete?: (result: {
    status: SecretScanningFindingStatus;
    triageComment: string | null;
  }) => void;
};

export const FindingStatusDialog = ({ findings, status, onOpenChange, onComplete }: Props) => {
  const updateFindings = useUpdateMultipleSecretScanningFinding();

  const { control, handleSubmit, reset } = useForm<TFormData>({
    resolver: zodResolver(formSchema),
    defaultValues: { comment: "" }
  });

  const isOpen = Boolean(status && findings.length);

  useEffect(() => {
    if (isOpen) reset({ comment: "" });
  }, [isOpen, reset]);

  if (!status) return null;

  const { name, description } = SECRET_SCANNING_FINDING_STATUS_MAP[status];
  const isBulk = findings.length > 1;
  const hasExistingComment = findings.some((finding) => Boolean(finding.triageComment));
  const sharedFindings = findings.filter((finding) => finding.resources.length > 1);

  const renderSharedNotice = () => {
    if (isBulk) {
      return `${sharedFindings.length} of these secrets were found in more than one repository. The status applies everywhere each was found.`;
    }

    const names = findings[0].resources.map((resource) => resource.name);
    const renderName = (resourceName: string) => (
      <span className="font-medium text-foreground">{resourceName}</span>
    );

    // one paragraph, so the names stay inline instead of becoming rows of the description's grid
    return (
      <p>
        此密钥发现于 {renderName(names[0])}
        {names.length > 2 ? (
          <>
            , {renderName(names[1])} 和 {renderName(`${names.length - 2} more`)}
          </>
        ) : (
          <> 和 {renderName(names[1])}</>
        )}
        。该状态适用于它们全部。
      </p>
    );
  };

  const onSubmit = ({ comment }: TFormData) => {
    const triageComment = comment || null;

    updateFindings.mutate(
      findings.map((finding) => ({
        findingId: finding.id,
        projectId: finding.projectId,
        status,
        triageComment
      })),
      {
        onSuccess: () => {
          createNotification({
            type: "success",
            text: isBulk
              ? `已将 ${findings.length} 条发现标记为 ${name}`
              : `已将发现项标记为 ${name}`
          });
          onOpenChange(false);
          onComplete?.({ status, triageComment });
        }
      }
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {isBulk ? `将 ${findings.length} 个发现项标记为 ${name}` : `标记为 ${name}`}
          </DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          {sharedFindings.length > 0 && (
            <Alert variant="info">
              <InfoIcon />
              <AlertDescription>{renderSharedNotice()}</AlertDescription>
            </Alert>
          )}
          <Controller
            control={control}
            name="comment"
            render={({ field, fieldState: { error } }) => (
              <Field data-invalid={Boolean(error)}>
                <FieldLabel htmlFor="finding-status-comment">备注（可选）</FieldLabel>
                <TextArea
                  {...field}
                  id="finding-status-comment"
                  rows={3}
                  placeholder="说明原因，例如已在提供商处轮换并重新部署。"
                  isError={Boolean(error)}
                />
                <FieldDescription isOpen={hasExistingComment}>
                  留空以移除当前的 {isBulk ? "评论" : "评论"}.
                </FieldDescription>
                <FieldError>{error?.message}</FieldError>
              </Field>
            )}
          />
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost" type="button">
                取消
              </Button>
            </DialogClose>
            <Button
              variant="ss"
              type="submit"
              isPending={updateFindings.isPending}
              isDisabled={updateFindings.isPending}
            >
              确认
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
