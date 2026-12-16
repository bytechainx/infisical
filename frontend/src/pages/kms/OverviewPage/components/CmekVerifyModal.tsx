import { useEffect, useId, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { faFileSignature, faInfoCircle } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { zodResolver } from "@hookform/resolvers/zod";
import { CircleCheckIcon, CircleXIcon } from "lucide-react";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import { decodeBase64 } from "@app/components/utilities/cryptography/crypto";
import {
  Badge,
  Button,
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DiscardChangesAlertDialog,
  Field,
  FieldError,
  FieldLabel,
  IconButton,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TextArea,
  Toggle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { getAllowedSigningAlgorithms, getDefaultSigningAlgorithm } from "@app/helpers/kms";
import { useDiscardChangesGuard } from "@app/hooks";
import { SigningAlgorithm, TCmek, useCmekVerify } from "@app/hooks/api/cmeks";
import { isBase64 } from "@app/lib/fn/base64";

const formSchema = z.object({
  data: z.string().min(1, { message: "数据不能为空" }),
  signature: z
    .string()
    .min(1, { message: "签名不能为空" })
    .superRefine((val, ctx) => {
      if (!isBase64(val)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Signature must be base64-encoded"
        });
      }
    }),
  signingAlgorithm: z.nativeEnum(SigningAlgorithm),
  isBase64Encoded: z.boolean()
});

export type FormData = z.infer<typeof formSchema>;

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  cmek: TCmek;
};

type FormProps = Pick<Props, "cmek"> & {
  cmekVerify: ReturnType<typeof useCmekVerify>;
  onDirtyChange: (isDirty: boolean) => void;
};

const VerifyForm = ({ cmek, cmekVerify, onDirtyChange }: FormProps) => {
  const fieldId = useId();
  const formId = `${fieldId}-form`;
  const { reset: resetVerifyResult } = cmekVerify;

  useEffect(() => resetVerifyResult, [resetVerifyResult]);

  const {
    handleSubmit,
    register,
    watch,
    control,
    formState: { dirtyFields, isSubmitting, errors }
  } = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      signingAlgorithm: getDefaultSigningAlgorithm(cmek),
      isBase64Encoded: false
    }
  });

  const handleVerifyData = async (formData: FormData) => {
    const result = await cmekVerify.mutateAsync({ ...formData, keyId: cmek.id });

    if (result.signatureValid) {
      createNotification({
        text: "签名验证成功",
        type: "success"
      });
    } else {
      createNotification({
        title: "签名验证失败",
        text: "签名无效。此签名未使用与签署数据时相同的签名算法和密钥生成。数据和签名可能已被篡改。",
        type: "error"
      });
    }
  };

  const signature = watch("signature");
  const data = watch("data");
  const isBase64Encoded = watch("isBase64Encoded");

  const signatureValid = cmekVerify.data?.signatureValid;
  const signingAlgorithm = cmekVerify.data?.signingAlgorithm;
  const isDirty = Object.keys(dirtyFields).length > 0;

  useEffect(() => {
    onDirtyChange(isDirty && signatureValid === undefined);
    return () => onDirtyChange(false);
  }, [isDirty, onDirtyChange, signatureValid]);

  const allowedSigningAlgorithms = getAllowedSigningAlgorithms(cmek);

  return (
    <>
      <DialogBody>
        <form id={formId} onSubmit={handleSubmit(handleVerifyData)}>
          {signatureValid !== undefined ? (
            <div className="mb-6 flex flex-col gap-2">
              <div className="flex items-center justify-between space-x-2">
                <span className="text-sm opacity-60">签名状态：</span>
                <Tooltip hoverable selectable={false} delayDuration={50}>
                  <TooltipTrigger asChild>
                    <Badge variant={signatureValid ? "success" : "danger"} tabIndex={0}>
                      {signatureValid ? <CircleCheckIcon /> : <CircleXIcon />}
                      {signatureValid ? "有效" : "无效"}
                    </Badge>
                  </TooltipTrigger>
                  <TooltipContent className="max-w-xs" sideOffset={5}>
                    {signatureValid
                      ? "签名有效。该签名使用了与签署数据时相同的签名算法和密钥生成。"
                      : "签名无效。此签名未使用与签署数据时相同的签名算法和密钥生成。数据和签名可能已被篡改。"}
                  </TooltipContent>
                </Tooltip>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-sm opacity-60">签名算法：</span>
                <Badge variant="info">{signingAlgorithm}</Badge>
              </div>
              <div className="mt-3">
                <span className="text-sm opacity-60">签名：</span>{" "}
                <div className="rounded-md border border-border bg-container p-2 font-mono text-sm break-words whitespace-pre-wrap">
                  {signature}
                </div>
              </div>
              <div>
                <span className="text-sm opacity-60">数据：</span>{" "}
                <div className="rounded-md border border-border bg-container p-2 text-sm">
                  {isBase64Encoded ? decodeBase64(data).toString() : data}
                </div>
              </div>
            </div>
          ) : (
            <>
              <Field className="mb-4" data-invalid={Boolean(errors.data)}>
                <FieldLabel htmlFor={`${fieldId}-data`}>待验证数据</FieldLabel>
                <TextArea
                  {...register("data")}
                  rows={7}
                  id={`${fieldId}-data`}
                  isError={Boolean(errors.data)}
                  aria-describedby={errors.data ? `${fieldId}-data-error` : undefined}
                />
                <FieldError id={`${fieldId}-data-error`} errors={[errors.data]} />
              </Field>

              <Field className="mb-4" data-invalid={Boolean(errors.signature)}>
                <div className="flex items-center gap-1">
                  <FieldLabel htmlFor={`${fieldId}-signature`}>数据签名</FieldLabel>
                  <Tooltip hoverable selectable={false} delayDuration={50}>
                    <TooltipTrigger asChild>
                      <IconButton variant="ghost" size="2xs" aria-label="关于签名编码">
                        <FontAwesomeIcon icon={faInfoCircle} className="text-muted" />
                      </IconButton>
                    </TooltipTrigger>
                    <TooltipContent className="max-w-xs" sideOffset={5}>
                      必须经过 base64 编码，与您签名数据时收到的签名一致。
                    </TooltipContent>
                  </Tooltip>
                </div>
                <TextArea
                  {...register("signature")}
                  rows={7}
                  id={`${fieldId}-signature`}
                  isError={Boolean(errors.signature)}
                  aria-describedby={errors.signature ? `${fieldId}-signature-error` : undefined}
                />
                <FieldError id={`${fieldId}-signature-error`} errors={[errors.signature]} />
              </Field>

              <div className="mb-6 flex flex-col gap-2">
                <Controller
                  control={control}
                  name="signingAlgorithm"
                  render={({ field: { onChange, value } }) => (
                    <Field className="mb-4" data-invalid={Boolean(errors.signingAlgorithm)}>
                      <FieldLabel htmlFor={`${fieldId}-signing-algorithm`}>
                        签名算法
                      </FieldLabel>
                      <Select onValueChange={onChange} value={value}>
                        <SelectTrigger
                          id={`${fieldId}-signing-algorithm`}
                          className="w-full"
                          isError={Boolean(errors.signingAlgorithm)}
                          aria-describedby={
                            errors.signingAlgorithm
                              ? `${fieldId}-signing-algorithm-error`
                              : undefined
                          }
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent position="popper">
                          {allowedSigningAlgorithms.map((a) => (
                            <SelectItem key={a} value={a}>
                              {a.replaceAll("_", " ")}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FieldError
                        id={`${fieldId}-signing-algorithm-error`}
                        errors={[errors.signingAlgorithm]}
                      />
                    </Field>
                  )}
                />

                <Controller
                  control={control}
                  name="isBase64Encoded"
                  render={({ field: { onChange, value } }) => (
                    <Field orientation="horizontal">
                      <Toggle
                        id={`${fieldId}-encode-base-64`}
                        checked={value}
                        onCheckedChange={onChange}
                      />
                      <FieldLabel htmlFor={`${fieldId}-encode-base-64`}>
                        数据采用 Base64 编码
                      </FieldLabel>
                      <Tooltip hoverable selectable={false} delayDuration={50}>
                        <TooltipTrigger asChild>
                          <IconButton variant="ghost" size="xs" aria-label="关于 Base64 编码">
                            <FontAwesomeIcon icon={faInfoCircle} className="text-muted" />
                          </IconButton>
                        </TooltipTrigger>
                        <TooltipContent className="max-w-xs" sideOffset={5}>
                          如果您的数据已采用 Base64 编码，请开启此开关以避免重复编码。
                        </TooltipContent>
                      </Tooltip>
                    </Field>
                  )}
                />
              </div>
            </>
          )}
        </form>
      </DialogBody>
      <DialogFooter>
        <DialogClose asChild>
          <Button
            variant={signatureValid === undefined ? "ghost" : "project"}
            isDisabled={isSubmitting}
          >
            {signatureValid !== undefined ? "关闭" : "取消"}
          </Button>
        </DialogClose>
        {signatureValid === undefined && (
          <Button
            className="w-44"
            size="sm"
            variant="project"
            type="submit"
            form={formId}
            isPending={isSubmitting}
            isDisabled={isSubmitting}
          >
            <FontAwesomeIcon icon={faFileSignature} />
            验证
          </Button>
        )}
      </DialogFooter>
    </>
  );
};

export const CmekVerifyModal = ({ isOpen, onOpenChange, cmek }: Props) => {
  const cmekVerify = useCmekVerify();
  const [isDirty, setIsDirty] = useState(false);
  const { confirmDiscard, isDiscardDialogOpen, requestDiscard, setIsDiscardDialogOpen } =
    useDiscardChangesGuard({ isDirty, onDiscard: () => onOpenChange(false) });

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => (open ? onOpenChange(true) : requestDiscard())}>
        <DialogContent isPending={cmekVerify.isPending}>
          <DialogHeader>
            <DialogTitle>验证签名</DialogTitle>
            <DialogDescription>
              验证签名，使用 <span className="font-bold">{cmek?.name}</span>.
            </DialogDescription>
          </DialogHeader>
          <VerifyForm cmek={cmek} cmekVerify={cmekVerify} onDirtyChange={setIsDirty} />
        </DialogContent>
      </Dialog>
      <DiscardChangesAlertDialog
        open={isDiscardDialogOpen}
        onOpenChange={setIsDiscardDialogOpen}
        onDiscard={confirmDiscard}
        title="确定要放弃验证数据吗？"
        description="您尚未发送的验证数据和签名将会丢失。"
      />
    </>
  );
};
