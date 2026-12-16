import { useEffect, useId, useState } from "react";
import { useForm } from "react-hook-form";
import { faCheckCircle, faCopy, faInfoCircle, faLockOpen } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import { decodeBase64 } from "@app/components/utilities/cryptography/crypto";
import {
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
import { useTimedReset } from "@app/hooks";
import { TCmek, useCmekDecrypt } from "@app/hooks/api/cmeks";

const formSchema = z.object({
  ciphertext: z.string()
});

export type FormData = z.infer<typeof formSchema>;

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  cmek: TCmek;
};

type FormProps = Pick<Props, "cmek"> & {
  cmekDecrypt: ReturnType<typeof useCmekDecrypt>;
};

const DecryptForm = ({ cmek, cmekDecrypt }: FormProps) => {
  const fieldId = useId();
  const { reset: resetDecryptResult } = cmekDecrypt;
  const [shouldDecode, setShouldDecode] = useState(false);
  const [plaintext, setPlaintext] = useState("");

  const {
    handleSubmit,
    register,
    formState: { isSubmitting, errors }
  } = useForm<FormData>({
    resolver: zodResolver(formSchema)
  });

  const [copyCiphertext, isCopyingCiphertext, setCopyCipherText] = useTimedReset<string>({
    initialState: "Copy to Clipboard"
  });

  const handleDecryptData = async (formData: FormData) => {
    const data = await cmekDecrypt.mutateAsync({ ...formData, keyId: cmek.id });
    createNotification({
      text: "数据解密成功",
      type: "success"
    });

    setPlaintext(
      shouldDecode ? Buffer.from(decodeBase64(data.plaintext)).toString("utf8") : data.plaintext
    );
  };

  useEffect(() => resetDecryptResult, [resetDecryptResult]);

  useEffect(() => {
    const text = cmekDecrypt.data?.plaintext;
    if (!text) return;

    setPlaintext(shouldDecode ? Buffer.from(decodeBase64(text)).toString("utf8") : text);
  }, [shouldDecode]);

  const handleCopyToClipboard = async () => {
    if (!(await copyToClipboardOrNotify(plaintext ?? ""))) return;
    setCopyCipherText("Copied to Clipboard");
  };

  return (
    <form onSubmit={handleSubmit(handleDecryptData)}>
      {plaintext ? (
        <Field className="mb-4">
          <FieldLabel htmlFor={`${fieldId}-plaintext`}>已解密数据（明文）</FieldLabel>
          <TextArea id={`${fieldId}-plaintext`} rows={4} readOnly value={plaintext} />
        </Field>
      ) : (
        <Field className="mb-4" data-invalid={Boolean(errors.ciphertext)}>
          <FieldLabel htmlFor={`${fieldId}-ciphertext`}>加密数据（密文）</FieldLabel>
          <TextArea
            {...register("ciphertext")}
            id={`${fieldId}-ciphertext`}
            isError={Boolean(errors.ciphertext)}
            aria-describedby={errors.ciphertext ? `${fieldId}-ciphertext-error` : undefined}
          />
          <FieldError id={`${fieldId}-ciphertext-error`} errors={[errors.ciphertext]} />
        </Field>
      )}
      <Field orientation="horizontal" className="mb-6">
        <Toggle
          id={`${fieldId}-decode-base-64`}
          checked={shouldDecode}
          onCheckedChange={setShouldDecode}
        />
        <FieldLabel htmlFor={`${fieldId}-decode-base-64`}>Base64 解码</FieldLabel>
        <Tooltip hoverable selectable={false} delayDuration={50}>
          <TooltipTrigger asChild>
            <IconButton variant="ghost" size="xs" aria-label="关于 Base64 解码">
              <FontAwesomeIcon icon={faInfoCircle} className="text-muted" />
            </IconButton>
          </TooltipTrigger>
          <TooltipContent className="max-w-xs" sideOffset={5}>
            如果您的原始数据为纯文本，请打开此开关。
          </TooltipContent>
        </Tooltip>
      </Field>
      <DialogFooter>
        <DialogClose asChild>
          <Button variant="ghost">{plaintext ? "关闭" : "取消"}</Button>
        </DialogClose>
        <Button
          className={plaintext ? "w-44" : undefined}
          variant="project"
          onClick={plaintext ? handleCopyToClipboard : undefined}
          type={plaintext ? "button" : "submit"}
          isPending={isSubmitting}
          isDisabled={isSubmitting}
        >
          {
            // eslint-disable-next-line no-nested-ternary
            plaintext ? (
              isCopyingCiphertext ? (
                <FontAwesomeIcon icon={faCheckCircle} />
              ) : (
                <FontAwesomeIcon icon={faCopy} />
              )
            ) : (
              <FontAwesomeIcon icon={faLockOpen} />
            )
          }
          {plaintext ? copyCiphertext : "解密"}
        </Button>
      </DialogFooter>
    </form>
  );
};

export const CmekDecryptModal = ({ isOpen, onOpenChange, cmek }: Props) => {
  const cmekDecrypt = useCmekDecrypt();

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent isPending={cmekDecrypt.isPending}>
        <DialogHeader>
          <DialogTitle>解密数据</DialogTitle>
          <DialogDescription>
            使用以下方式解密密文 <span className="font-bold">{cmek?.name}</span>。返回 Base64 编码的明文。
          </DialogDescription>
        </DialogHeader>
        <DecryptForm cmek={cmek} cmekDecrypt={cmekDecrypt} />
      </DialogContent>
    </Dialog>
  );
};
