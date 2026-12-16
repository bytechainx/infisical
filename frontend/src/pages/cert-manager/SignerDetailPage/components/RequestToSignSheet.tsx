import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { PenToolIcon } from "lucide-react";
import { z } from "zod";

import {
  Button,
  DocumentationLinkBadge,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input,
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  TextArea
} from "@app/components/v3";
import { useGetSignerPolicy, useRequestToSign } from "@app/hooks/api/signers";
import {
  pickDeclaredScope,
  ScopeFieldsFormSection,
  SigningScopeSchema
} from "@app/pages/cert-manager/components/ScopeFieldsFormSection";
import { PkiDocsUrls } from "@app/pages/cert-manager/pki-docs-urls";

import {
  getDefaultSigningWindow,
  resolveSigningWindow,
  SigningWindowField
} from "../../components/SigningWindowField";

type Props = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  signerId: string;
};

const schema = z
  .object({
    requestedSignings: z.preprocess(
      (v) => {
        if (v === "" || v === null || v === undefined) return null;
        const n = typeof v === "number" ? v : Number(v);
        return Number.isNaN(n) ? v : n;
      },
      z
        .union([z.number().int("必须是整数").min(1, "必须至少为 1"), z.null()])
        .optional()
    ),
    requestedWindowDuration: z.string().optional(),
    justification: z.string().trim().min(1, "原因为必填项").max(2048),
    scope: SigningScopeSchema
  })
  .refine((d) => d.requestedSignings || resolveSigningWindow(d.requestedWindowDuration), {
    message: "请提供签名次数或审批有效期",
    path: ["requestedSignings"]
  });

type FormData = z.infer<typeof schema>;

export const RequestToSignSheet = ({ isOpen, onOpenChange, signerId }: Props) => {
  const requestToSign = useRequestToSign();
  const { data: policy } = useGetSignerPolicy(signerId);
  const [submitting, setSubmitting] = useState(false);

  const maxSignings = policy?.constraints?.maxSignings ?? null;
  const maxWindowDuration = policy?.constraints?.maxWindowDuration ?? null;

  const buildDefaults = (): FormData => ({
    requestedSignings: maxSignings ?? null,
    requestedWindowDuration: getDefaultSigningWindow(maxWindowDuration),
    justification: "",
    scope: []
  });

  const { control, handleSubmit, reset } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: buildDefaults()
  });

  useEffect(() => {
    if (!isOpen) reset(buildDefaults());
  }, [maxSignings, maxWindowDuration]);

  const handleClose = (open: boolean) => {
    if (!open) reset(buildDefaults());
    onOpenChange(open);
  };

  const onSubmit = async (data: FormData) => {
    setSubmitting(true);
    try {
      await requestToSign.mutateAsync({
        signerId,
        justification: data.justification,
        requestedSignings: data.requestedSignings ?? undefined,
        requestedWindowDuration: resolveSigningWindow(data.requestedWindowDuration),
        scope: pickDeclaredScope(data.scope)
      });
      handleClose(false);
    } catch {
      // The mutation cache reports the failure, so showing it here would duplicate the toast.
      // Caught only so the sheet stays open for another attempt.
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={handleClose}>
      <SheetContent size="wide" className="flex h-full max-h-full flex-col gap-y-0">
        <SheetHeader className="border-b">
          <SheetTitle>
            <div className="flex w-full items-start gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-project/10 text-project">
                <PenToolIcon className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-x-2 text-label">请求签名</div>
                <p className="text-sm leading-4 text-muted">
                  请求审批人允许您签名。选择所需的签名数量和时间。
                </p>
              </div>
            </div>
          </SheetTitle>
        </SheetHeader>

        <form className="flex min-h-0 flex-1 flex-col" onSubmit={handleSubmit(onSubmit)}>
          <div className="flex min-h-0 flex-1 overflow-hidden">
            <div className="flex min-w-0 flex-1 flex-col gap-y-2 overflow-y-auto px-8 py-6">
              <FieldGroup>
                <Controller
                  name="requestedSignings"
                  control={control}
                  render={({ field, fieldState: { error } }) => (
                    <Field>
                      <FieldLabel>签名次数</FieldLabel>
                      <FieldContent>
                        <Input
                          type="number"
                          min={1}
                          max={maxSignings ?? undefined}
                          value={field.value ?? ""}
                          onChange={(e) => {
                            const raw = e.target.value;
                            field.onChange(raw === "" ? null : Number(raw));
                          }}
                          placeholder={
                            maxSignings
                              ? `最多 ${maxSignings}`
                              : "留空表示仅依赖时间窗口"
                          }
                          isError={Boolean(error)}
                        />
                        <FieldDescription>
                          {maxSignings
                            ? `策略限制每次审批最多 ${maxSignings} 个签名${maxSignings === 1 ? "" : "s"}。`
                            : "留空以改用时间窗口。"}
                        </FieldDescription>
                        <FieldError errors={[error]} />
                      </FieldContent>
                    </Field>
                  )}
                />

                <SigningWindowField
                  control={control}
                  name="requestedWindowDuration"
                  maxWindowDuration={maxWindowDuration}
                />

                <ScopeFieldsFormSection control={control} />

                <Controller
                  name="justification"
                  control={control}
                  render={({ field, fieldState: { error } }) => (
                    <Field>
                      <FieldLabel>原因</FieldLabel>
                      <FieldContent>
                        <TextArea
                          {...field}
                          placeholder="您要签名什么内容？"
                          rows={3}
                          isError={Boolean(error)}
                        />
                        <FieldError errors={[error]} />
                      </FieldContent>
                    </Field>
                  )}
                />
              </FieldGroup>
            </div>

            <aside className="hidden w-80 shrink-0 flex-col gap-4 overflow-y-auto border-l border-border px-6 py-6 lg:flex">
              <div className="mb-auto">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-medium tracking-wider text-muted uppercase">
                    正在请求访问权限
                  </p>
                  <DocumentationLinkBadge href={PkiDocsUrls.codeSigning.approvals.requestToSign} />
                </div>
                <p className="mt-4 text-sm font-semibold text-foreground">后续流程</p>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  您的请求将发送给此签名者的审批人，在其中一位审批人批准前您无法进行签名。批准后，它将生成包含您所请求的签名和有效期窗口的访问记录。该窗口从批准时开始计时，因此等待审核不会占用窗口时间。
                </p>
              </div>
            </aside>
          </div>

          <SheetFooter className="flex-row items-center justify-end border-t">
            <Button type="button" variant="outline" onClick={() => handleClose(false)}>
              取消
            </Button>
            <Button type="submit" variant="project" isPending={submitting}>
              发送请求
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
};
