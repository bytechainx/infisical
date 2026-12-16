import { useRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import { Button, Field, FieldContent, FieldError, FieldLabel, Input } from "@app/components/v3";
import { useScopeVariant } from "@app/hooks";
import { useImportEnvKey } from "@app/hooks/api/migration/mutations";

import { GenericDropzone } from "./GenericDropzone";

type Props = {
  id?: string;
  onClose: () => void;
};

export const EnvKeyPlatformModal = ({ onClose }: Props) => {
  const scopeVariant = useScopeVariant();
  const formSchema = z.object({
    encryptionKey: z.string().min(1),
    file: z.instanceof(File)
  });
  type TFormData = z.infer<typeof formSchema>;

  const fileUploadRef = useRef<HTMLInputElement>(null);

  const { mutateAsync: importEnvKey } = useImportEnvKey();

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    setError,
    formState: { isLoading, isDirty, isSubmitting, isValid }
  } = useForm<TFormData>({
    resolver: zodResolver(formSchema)
  });

  const onSubmit = async (data: TFormData) => {
    if (!data.file) {
      setError("file", {
        type: "required",
        message: "File is required"
      });
      return;
    }

    await importEnvKey({
      file: data.file,
      decryptionKey: data.encryptionKey
    });
    createNotification({
      title: "已开始导入",
      text: "正在导入您的数据。导入完成或失败时您将收到邮件通知。最多可能需要 10 分钟。",
      type: "info"
    });

    onClose();
    reset();

    if (fileUploadRef.current) {
      fileUploadRef.current.value = "";
    }
  };

  const onImportFileDrop = (file?: File) => {
    if (!file) {
      createNotification({
        text: "未选择文件。",
        type: "error"
      });
      return;
    }

    setValue("file", file, { shouldDirty: true, shouldValidate: true });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} autoComplete="off" className="space-y-4">
      <Controller
        control={control}
        name="encryptionKey"
        render={({ field, fieldState: { error } }) => (
          <Field>
            <FieldLabel>加密密钥</FieldLabel>
            <FieldContent>
              <Input type="password" placeholder="" {...field} isError={Boolean(error)} />
            </FieldContent>
            <FieldError>{error?.message}</FieldError>
          </Field>
        )}
      />
      <GenericDropzone
        ref={fileUploadRef}
        text="选择 Env Key 导出文件"
        onData={onImportFileDrop}
        isSmaller
      />
      <div className="flex items-center gap-2 pt-2">
        <Button
          type="submit"
          variant={scopeVariant}
          isPending={isLoading || isSubmitting}
          isDisabled={!isDirty || isSubmitting || isLoading || !isValid}
        >
          导入数据
        </Button>
        <Button type="button" variant="outline" onClick={onClose}>
          取消
        </Button>
      </div>
    </form>
  );
};
