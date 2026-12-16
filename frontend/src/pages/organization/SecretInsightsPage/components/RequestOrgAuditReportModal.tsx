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
import { OrgAuditReportType, useRequestOrgAuditReport } from "@app/hooks/api/auditReports";

import {
  ORG_AUDIT_REPORT_TYPE_DESCRIPTIONS,
  ORG_AUDIT_REPORT_TYPE_LABELS,
  ORG_AUDIT_REPORT_TYPES_ORDERED,
  ORG_AUDIT_REPORT_TYPES_REQUIRING_AUDIT_LOG
} from "./orgAuditReportMeta";

const MAX_AUDIT_REPORT_RECIPIENTS = 20;

const formSchema = z.object({
  reportTypes: z.nativeEnum(OrgAuditReportType).array().min(1, "至少选择一种报告类型"),
  emailRecipients: emailListSchema({ max: MAX_AUDIT_REPORT_RECIPIENTS })
});

type TFormSchema = z.infer<typeof formSchema>;

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  isAuditLogSupported: boolean;
};

export const RequestOrgAuditReportModal = ({
  isOpen,
  onOpenChange,
  isAuditLogSupported
}: Props) => {
  const requestOrgAuditReport = useRequestOrgAuditReport();

  const availableReportTypes = ORG_AUDIT_REPORT_TYPES_ORDERED.filter(
    (type) => isAuditLogSupported || !ORG_AUDIT_REPORT_TYPES_REQUIRING_AUDIT_LOG.includes(type)
  );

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
      await requestOrgAuditReport.mutateAsync({
        reports: data.reportTypes.map((type) => ({ type })),
        emailRecipients: recipients.length ? recipients : undefined
      });
    } catch {
      // The global MutationCache.onError already surfaces the server message (a report is
      // already generating, the plan does not include it, audit logs are not enabled). Keep the
      // modal open with the selection intact so the user can retry, and do not toast twice.
      return;
    }
    createNotification({
      type: "success",
      text: "已请求生成报告。报告就绪后，收件人将收到电子邮件通知。"
    });
    reset();
    onOpenChange(false);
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
              const allSelected = field.value.length === availableReportTypes.length;
              return (
                <Field>
                  <div className="flex items-center justify-between">
                    <FieldLabel>报告</FieldLabel>
                    <button
                      type="button"
                      className="cursor-pointer text-xs font-medium text-muted transition-colors hover:text-label"
                      onClick={() => field.onChange(allSelected ? [] : [...availableReportTypes])}
                    >
                      {allSelected ? "取消全选" : "全选"}
                    </button>
                  </div>
                  <FieldContent>
                    <div className="flex flex-col gap-3">
                      {availableReportTypes.map((type) => {
                        const checkboxId = `org-audit-report-type-${type}`;
                        return (
                          <div key={type} className="flex items-start gap-3">
                            <Checkbox
                              id={checkboxId}
                              variant="org"
                              className="mt-0.5"
                              isChecked={field.value.includes(type)}
                              onCheckedChange={(isChecked) => {
                                if (isChecked) field.onChange([...field.value, type]);
                                else field.onChange(field.value.filter((value) => value !== type));
                              }}
                            />
                            <label htmlFor={checkboxId} className="cursor-pointer leading-tight">
                              <span className="block text-sm text-foreground">
                                {ORG_AUDIT_REPORT_TYPE_LABELS[type]}
                              </span>
                              <span className="block text-xs text-muted">
                                {ORG_AUDIT_REPORT_TYPE_DESCRIPTIONS[type]}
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
            <Button type="submit" variant="org" isPending={isSubmitting} isDisabled={isSubmitting}>
              生成报告
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
