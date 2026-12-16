import { useEffect, useId } from "react";
import { Controller, useForm } from "react-hook-form";
import { faFileSignature, faInfoCircle } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Badge,
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldError,
  FieldLabel,
  IconButton,
  TextArea,
  Toggle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { TCmek, useCmekVerifyMac } from "@app/hooks/api/cmeks";
import { isBase64 } from "@app/lib/fn/base64";

const formSchema = z.object({
  data: z.string().min(1, { message: "数据不能为空" }),
  mac: z
    .string()
    .min(1, { message: "MAC 不能为空" })
    .superRefine((val, ctx) => {
      if (!isBase64(val)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "MAC must be base64-encoded"
        });
      }
    }),
  isBase64Encoded: z.boolean()
});

export type FormData = z.infer<typeof formSchema>;

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  cmek: TCmek;
};

type FormProps = Pick<Props, "cmek"> & {
  cmekVerifyMac: ReturnType<typeof useCmekVerifyMac>;
};

const VerifyMacForm = ({ cmek, cmekVerifyMac }: FormProps) => {
  const fieldId = useId();
  const { reset: resetMacResult } = cmekVerifyMac;

  useEffect(() => resetMacResult, [resetMacResult]);

  const {
    handleSubmit,
    register,
    control,
    formState: { isSubmitting, errors }
  } = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      isBase64Encoded: false
    }
  });

  const handleVerifyMac = async (formData: FormData) => {
    const result = await cmekVerifyMac.mutateAsync({ ...formData, keyId: cmek.id });

    if (result.macValid) {
      createNotification({
        text: "MAC 验证成功",
        type: "success"
      });
    } else {
      createNotification({
        title: "MAC 验证失败",
        text: "MAC 无效。它不是使用与验证相同的密钥生成的，或者数据已被篡改。",
        type: "error"
      });
    }
  };

  const macValid = cmekVerifyMac.data?.macValid;
  const macAlgorithm = cmekVerifyMac.data?.macAlgorithm;

  return (
    <form onSubmit={handleSubmit(handleVerifyMac)}>
      {macValid !== undefined ? (
        <div className="mb-6 flex flex-col gap-2">
          <div className="flex items-center justify-between space-x-2">
            <span className="text-sm opacity-60">MAC 状态：</span>
            <Tooltip hoverable selectable={false} delayDuration={50}>
              <TooltipTrigger asChild>
                <Badge variant={macValid ? "success" : "danger"} tabIndex={0}>
                  {macValid ? "有效" : "无效"}
                </Badge>
              </TooltipTrigger>
              <TooltipContent className="max-w-xs" sideOffset={5}>
                {macValid
                  ? "MAC 有效。它使用与验证时相同的密钥生成。"
                  : "MAC 无效。它不是使用与验证相同的密钥生成的，或者数据已被篡改。"}
              </TooltipContent>
            </Tooltip>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-sm opacity-60">MAC 算法：</span>
            <Badge variant="info">{macAlgorithm}</Badge>
          </div>
        </div>
      ) : (
        <>
          <Field className="mb-4" data-invalid={Boolean(errors.data)}>
            <FieldLabel htmlFor={`${fieldId}-data`}>待验证数据</FieldLabel>
            <TextArea
              {...register("data")}
              id={`${fieldId}-data`}
              isError={Boolean(errors.data)}
              aria-describedby={errors.data ? `${fieldId}-data-error` : undefined}
            />
            <FieldError id={`${fieldId}-data-error`} errors={[errors.data]} />
          </Field>

          <Field className="mb-4" data-invalid={Boolean(errors.mac)}>
            <div className="flex items-center gap-1">
              <FieldLabel htmlFor={`${fieldId}-mac`}>消息认证码</FieldLabel>
              <Tooltip hoverable selectable={false} delayDuration={50}>
                <TooltipTrigger asChild>
                  <IconButton variant="ghost" size="2xs" aria-label="关于 MAC 编码">
                    <FontAwesomeIcon icon={faInfoCircle} className="text-muted" />
                  </IconButton>
                </TooltipTrigger>
                <TooltipContent className="max-w-xs" sideOffset={5}>
                  必须经过 base64 编码，与您生成时收到的 MAC 一致。
                </TooltipContent>
              </Tooltip>
            </div>
            <TextArea
              {...register("mac")}
              id={`${fieldId}-mac`}
              isError={Boolean(errors.mac)}
              aria-describedby={errors.mac ? `${fieldId}-mac-error` : undefined}
            />
            <FieldError id={`${fieldId}-mac-error`} errors={[errors.mac]} />
          </Field>

          <Controller
            control={control}
            name="isBase64Encoded"
            render={({ field: { onChange, value } }) => (
              <Field orientation="horizontal" className="mb-6">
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
        </>
      )}
      <DialogFooter>
        <DialogClose asChild>
          <Button variant={macValid === undefined ? "ghost" : "project"}>
            {macValid !== undefined ? "关闭" : "取消"}
          </Button>
        </DialogClose>
        {macValid === undefined && (
          <Button
            className="w-44"
            variant="project"
            type="submit"
            isPending={isSubmitting}
            isDisabled={isSubmitting}
          >
            <FontAwesomeIcon icon={faFileSignature} />
            验证 MAC
          </Button>
        )}
      </DialogFooter>
    </form>
  );
};

export const CmekVerifyMacModal = ({ isOpen, onOpenChange, cmek }: Props) => {
  const cmekVerifyMac = useCmekVerifyMac();

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent isPending={cmekVerifyMac.isPending}>
        <DialogHeader>
          <DialogTitle>验证 MAC</DialogTitle>
          <DialogDescription>
            验证消息认证码，使用{" "}
            <span className="font-bold">{cmek?.name}</span>.
          </DialogDescription>
        </DialogHeader>
        <VerifyMacForm cmek={cmek} cmekVerifyMac={cmekVerifyMac} />
      </DialogContent>
    </Dialog>
  );
};
