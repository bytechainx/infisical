import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmailInput,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel
} from "@app/components/v3";
import { emailListSchema } from "@app/helpers/email";
import { AuditReportType, useRequestAuditReport } from "@app/hooks/api/auditReports";

import {
  AUDIT_REPORT_TYPE_DESCRIPTIONS,
  AUDIT_REPORT_TYPE_LABELS,
  AUDIT_REPORT_TYPES_ORDERED
} from "./auditReportMeta";

const formSchema = z.object({
  reportTypes: z.nativeEnum(AuditReportType).array().min(1, "至少选择一种报告类型"),
  emailRecipients: emailListSchema()
});

type TFormSchema = z.infer<typeof formSchema>;

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  projectId: string;
};

export const RequestAuditReportModal = ({ isOpen, onOpenChange, projectId }: Props) => {
  const requestAuditReport = useRequestAuditReport();

  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting }
  } = useForm<TFormSchema>({
    resolver: zodResolver(formSchema),
    defaultValues: { reportTypes: [], emailRecipients: [] }
  });

  const handleClose = (open: boolean) => {
    onOpenChange(open);
    if (!open) reset();
  };

  const onSubmit = async (data: TFormSchema) => {
    const recipients = data.emailRecipients;
    try {
      await requestAuditReport.mutateAsync({
        projectId,
        reports: data.reportTypes.map((type) => ({ type })),
        emailRecipients: recipients.length ? recipients : undefined
      });
      createNotification({
        type: "success",
        text: "已请求生成报告。报告就绪后，收件人将收到电子邮件通知。"
      });
      reset();
      onOpenChange(false);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to request report. Please try again.";
      createNotification({ type: "error", text: message });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>生成报告</DialogTitle>
          <DialogDescription>
            选择要生成的报告。报告就绪后将以 CSV 附件形式发送到您的邮箱。
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Controller
            control={control}
            name="reportTypes"
            render={({ field, fieldState: { error } }) => {
              const allSelected = field.value.length === AUDIT_REPORT_TYPES_ORDERED.length;
              return (
                <Field>
                  <div className="flex items-center justify-between">
                    <FieldLabel>报告</FieldLabel>
                    <button
                      type="button"
                      className="cursor-pointer text-xs font-medium text-muted transition-colors hover:text-label"
                      onClick={() =>
                        field.onChange(allSelected ? [] : [...AUDIT_REPORT_TYPES_ORDERED])
                      }
                    >
                      {allSelected ? "取消全选" : "全选"}
                    </button>
                  </div>
                  <FieldContent>
                    <div className="flex flex-col gap-3">
                      {AUDIT_REPORT_TYPES_ORDERED.map((type) => {
                        const checkboxId = `audit-report-type-${type}`;
                        return (
                          <div key={type} className="flex items-start gap-3">
                            <Checkbox
                              id={checkboxId}
                              variant="project"
                              className="mt-0.5"
                              isChecked={field.value.includes(type)}
                              onCheckedChange={(isChecked) => {
                                if (isChecked) field.onChange([...field.value, type]);
                                else field.onChange(field.value.filter((value) => value !== type));
                              }}
                            />
                            <label htmlFor={checkboxId} className="cursor-pointer leading-tight">
                              <span className="block text-sm text-foreground">
                                {AUDIT_REPORT_TYPE_LABELS[type]}
                              </span>
                              <span className="block text-xs text-muted">
                                {AUDIT_REPORT_TYPE_DESCRIPTIONS[type]}
                              </span>
                            </label>
                          </div>
                        );
                      })}
                    </div>
                    <FieldError errors={[error]} />
                  </FieldContent>
                </Field>
              );
            }}
          />
          <Controller
            control={control}
            name="emailRecipients"
            render={({ field, fieldState: { error } }) => (
              <Field>
                <FieldLabel>邮件收件人</FieldLabel>
                <FieldContent>
                  <EmailInput
                    ref={field.ref}
                    value={field.value}
                    onValueChange={field.onChange}
                    aria-label="邮件收件人"
                    isError={Boolean(error)}
                    placeholder="auditor@example.com, compliance@example.com"
                  />
                  <FieldDescription>留空时默认使用您自己的邮箱。</FieldDescription>
                  <FieldError errors={[error]} />
                </FieldContent>
              </Field>
            )}
          />
          <DialogFooter className="gap-2 sm:gap-2">
            <Button type="button" variant="ghost" onClick={() => handleClose(false)}>
              取消
            </Button>
            <Button
              type="submit"
              variant="project"
              isPending={isSubmitting}
              isDisabled={isSubmitting}
            >
              生成报告
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
