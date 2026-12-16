import { useEffect, useId, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import {
  Button,
  Combobox,
  DiscardChangesAlertDialog,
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
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  TextArea
} from "@app/components/v3";
import {
  SignerMemberRole,
  TEffectiveSignerMember,
  useGetSignerPolicy,
  useListEffectiveSignerMembers,
  usePreApproveSigning
} from "@app/hooks/api/signers";
import { useDiscardChangesGuard } from "@app/hooks/useDiscardChangesGuard";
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

type MemberOption = { value: string; label: string; kind: "user" | "identity" };

const schema = z
  .object({
    granteeKey: z.string().min(1, "选择成员"),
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

export const PreApproveSigningSheet = ({ isOpen, onOpenChange, signerId }: Props) => {
  const memberId = useId();
  const users = useListEffectiveSignerMembers({ signerId, kind: "user" });
  const identities = useListEffectiveSignerMembers({ signerId, kind: "identity" });
  const { data: policy } = useGetSignerPolicy(signerId);
  const preApprove = usePreApproveSigning();
  const [submitting, setSubmitting] = useState(false);

  const maxSignings = policy?.constraints?.maxSignings ?? null;
  const maxWindowDuration = policy?.constraints?.maxWindowDuration ?? null;
  const memberOptions: MemberOption[] = useMemo(() => {
    const opts: MemberOption[] = [];
    (users.data?.members ?? []).forEach((m: TEffectiveSignerMember) => {
      if (!m.actorUserId) return;
      if (m.role === SignerMemberRole.Auditor) return;
      opts.push({
        value: `user:${m.actorUserId}`,
        label: m.details?.name || m.details?.username || m.details?.email || m.actorUserId,
        kind: "user"
      });
    });
    (identities.data?.members ?? []).forEach((m: TEffectiveSignerMember) => {
      if (!m.actorIdentityId) return;
      if (m.role === SignerMemberRole.Auditor) return;
      opts.push({
        value: `identity:${m.actorIdentityId}`,
        label: m.details?.name || m.actorIdentityId,
        kind: "identity"
      });
    });
    return opts;
  }, [users.data, identities.data]);

  const buildDefaults = (): FormData => ({
    granteeKey: "",
    requestedSignings: maxSignings ?? null,
    requestedWindowDuration: getDefaultSigningWindow(maxWindowDuration),
    justification: "",
    scope: []
  });

  const {
    control,
    handleSubmit,
    reset,
    formState: { isDirty }
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: buildDefaults()
  });

  useEffect(() => {
    if (!isOpen) reset(buildDefaults());
  }, [maxSignings, maxWindowDuration]);

  const close = () => {
    reset(buildDefaults());
    onOpenChange(false);
  };
  const { confirmDiscard, isDiscardDialogOpen, requestDiscard, setIsDiscardDialogOpen } =
    useDiscardChangesGuard({ isDirty, onDiscard: close });
  const handleClose = (open: boolean) => {
    if (submitting) return;
    if (open) onOpenChange(true);
    else requestDiscard();
  };

  const onSubmit = async (data: FormData) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const [kind, id] = data.granteeKey.split(":");
      await preApprove.mutateAsync({
        signerId,
        granteeUserId: kind === "user" ? id : undefined,
        granteeIdentityId: kind === "identity" ? id : undefined,
        justification: data.justification,
        requestedSignings: data.requestedSignings ?? undefined,
        requestedWindowDuration: resolveSigningWindow(data.requestedWindowDuration),
        scope: pickDeclaredScope(data.scope)
      });
      close();
    } catch {
      // The mutation cache reports the failure, so showing it here would duplicate the toast.
      // Caught only so the sheet stays open for another attempt.
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Sheet open={isOpen} onOpenChange={handleClose}>
        <SheetContent size="wide" isPending={submitting}>
          <SheetHeader>
            <SheetTitle>预审批签名</SheetTitle>
            <SheetDescription>
              向操作员或机器身份授予无需审批流程的签批窗口期。
            </SheetDescription>
          </SheetHeader>

          <form className="flex min-h-0 flex-1 flex-col" onSubmit={handleSubmit(onSubmit)}>
            <div className="flex min-h-0 flex-1 overflow-hidden">
              <fieldset
                disabled={submitting}
                className="flex min-w-0 flex-1 flex-col gap-y-2 overflow-y-auto px-8 py-6"
              >
                <FieldGroup>
                  <Controller
                    name="granteeKey"
                    control={control}
                    render={({ field, fieldState: { error } }) => (
                      <Field>
                        <FieldLabel htmlFor={memberId}>成员</FieldLabel>
                        <FieldContent>
                          <Combobox
                            ref={field.ref}
                            id={memberId}
                            name={field.name}
                            onBlur={field.onBlur}
                            options={memberOptions}
                            getOptionValue={(option) => option.value}
                            getOptionLabel={(option) => option.label}
                            value={memberOptions.find((o) => o.value === field.value) ?? null}
                            onValueChange={(selected) => field.onChange(selected?.value ?? "")}
                            isLoading={users.isPending || identities.isPending}
                            isDisabled={submitting}
                            placeholder="选择成员..."
                            isError={Boolean(error)}
                          />
                          <FieldError errors={[error]} />
                        </FieldContent>
                      </Field>
                    )}
                  />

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
                              : "留空以使用时间窗口。"}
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
                            placeholder="为什么要预先审批此请求？"
                            rows={3}
                            isError={Boolean(error)}
                          />
                          <FieldError errors={[error]} />
                        </FieldContent>
                      </Field>
                    )}
                  />
                </FieldGroup>
              </fieldset>

              <aside className="hidden w-80 shrink-0 flex-col gap-4 overflow-y-auto border-l border-border px-6 py-6 lg:flex">
                <div className="mb-auto">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-medium tracking-wider text-muted uppercase">
                      预批准
                    </p>
                    <DocumentationLinkBadge href={PkiDocsUrls.codeSigning.approvals.preApprove} />
                  </div>
                  <p className="mt-4 text-sm font-semibold text-foreground">功能说明</p>
                  <p className="mt-2 text-sm leading-relaxed text-muted">
                    预批准将跳过审核步骤：保存后，您选择的成员即可立即签名。它会生成与已批准请求相同的访问记录，因此会显示在“审批”选项卡中，并附带独立的签名计数器和过期时间，您可随时在此撤销。
                  </p>
                </div>
              </aside>
            </div>

            <SheetFooter className="flex-row items-center justify-end border-t">
              <Button
                type="button"
                variant="ghost"
                onClick={() => handleClose(false)}
                isDisabled={submitting}
              >
                取消
              </Button>
              <Button type="submit" variant="project" isPending={submitting}>
                预批准
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
      <DiscardChangesAlertDialog
        open={isDiscardDialogOpen}
        onOpenChange={setIsDiscardDialogOpen}
        onDiscard={confirmDiscard}
        title="放弃更改？"
        description="您对签名预审批的更改将会丢失。"
      />
    </>
  );
};
