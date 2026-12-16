import { useEffect, useMemo } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Button,
  DialogBody,
  DialogClose,
  DialogFooter,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@app/components/v3";
import { useProject } from "@app/context";
import {
  CaStatus,
  useGenerateCaCertificate,
  useGetInternalCaById,
  useListWorkspaceCas
} from "@app/hooks/api";
import { caTypeToNameMap } from "@app/hooks/api/ca/constants";
import { isCompositeAlgorithm } from "@app/hooks/api/certificates/constants";
import { UsePopUpState } from "@app/hooks/usePopUp";

import { PATH_LENGTH_OPTIONS } from "./pathLengthOptions";

const isValidDate = (dateString: string) => {
  const date = new Date(dateString);
  return !Number.isNaN(date.getTime());
};

const getMiddleDate = (date1: Date, date2: Date) => {
  const timestamp1 = date1.getTime();
  const timestamp2 = date2.getTime();

  const middleTimestamp = (timestamp1 + timestamp2) / 2;

  return new Date(middleTimestamp);
};

const schema = z.object({
  parentCaId: z.string(),
  notAfter: z.string().trim().refine(isValidDate, { message: "日期格式无效" }),
  maxPathLength: z.string()
});

export type FormData = z.infer<typeof schema>;

type Props = {
  caId: string;
  handlePopUpToggle: (popUpName: keyof UsePopUpState<["installCaCert"]>, state?: boolean) => void;
};

export const InternalCaInstallForm = ({ caId, handlePopUpToggle }: Props) => {
  const { currentProject } = useProject();
  const { data: cas } = useListWorkspaceCas({
    projectId: currentProject.id,
    status: CaStatus.ACTIVE
  });
  const { data: ca } = useGetInternalCaById(caId);

  const { mutateAsync: generateCaCertificate } = useGenerateCaCertificate();

  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting },
    setValue,
    watch
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      maxPathLength: "0"
    }
  });

  useEffect(() => {
    reset();
  }, []);

  const isCompositeCa = Boolean(ca && isCompositeAlgorithm(ca.configuration.keyAlgorithm));
  const parentCaOptions = useMemo(
    () =>
      (cas || []).filter((c) => {
        const isParentCaNotSelf = c.id !== ca?.id;
        const isParentCaActive = c.status === CaStatus.ACTIVE;
        const isParentCaAllowedChildrenCas = c.maxPathLength && c.maxPathLength !== 0;
        const isParentCaKeyCompatible = !isCompositeCa || isCompositeAlgorithm(c.keyAlgorithm);

        return (
          isParentCaNotSelf &&
          isParentCaActive &&
          isParentCaAllowedChildrenCas &&
          isParentCaKeyCompatible
        );
      }),
    [cas, ca, isCompositeCa]
  );

  useEffect(() => {
    if (parentCaOptions.length) {
      setValue("parentCaId", parentCaOptions[0].id);
    }
  }, [parentCaOptions, setValue]);

  const parentCaId = watch("parentCaId");

  const { data: parentCa } = useGetInternalCaById(parentCaId);

  useEffect(() => {
    if (parentCa?.configuration.maxPathLength) {
      setValue(
        "maxPathLength",
        (parentCa.configuration.maxPathLength === -1
          ? 3
          : parentCa.configuration.maxPathLength - 1
        ).toString()
      );
    }

    if (parentCa?.configuration.notAfter) {
      const parentCaNotAfter = new Date(parentCa.configuration.notAfter);
      const middleDate = getMiddleDate(new Date(), parentCaNotAfter);
      setValue("notAfter", format(middleDate, "yyyy-MM-dd"));
    }
  }, [parentCa]);

  const onFormSubmit = async ({
    parentCaId: formParentCaId,
    notAfter,
    maxPathLength
  }: FormData) => {
    if (!caId) return;

    await generateCaCertificate({
      caId,
      parentCaId: formParentCaId,
      maxPathLength: Number(maxPathLength),
      notAfter,
      notBefore: new Date().toISOString()
    });

    reset();

    createNotification({
      text: "中间 CA 证书安装成功",
      type: "success"
    });
    handlePopUpToggle("installCaCert", false);
  };

  function generatePathLengthOpts(parentCaMaxPathLength: number): number[] {
    if (parentCaMaxPathLength === -1) {
      return PATH_LENGTH_OPTIONS;
    }

    return Array.from({ length: parentCaMaxPathLength }, (_, index) => index);
  }

  return (
    <form className="contents" onSubmit={handleSubmit(onFormSubmit)}>
      <DialogBody>
        <Controller
          control={control}
          name="parentCaId"
          // defaultValue=""
          render={({ field: { onChange, ...field }, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel>
                上级 CA <span className="text-danger">*</span>
              </FieldLabel>
              <Select value={field.value} onValueChange={onChange}>
                <SelectTrigger className="w-full" isError={Boolean(error)}>
                  <SelectValue placeholder="选择父级 CA..." />
                </SelectTrigger>
                <SelectContent position="popper">
                  {parentCaOptions.map(({ id, type, dn }) => (
                    <SelectItem value={id} key={`parent-ca-${id}`}>
                      {`${caTypeToNameMap[type]}: ${dn}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {isCompositeCa && cas && parentCaOptions.length === 0 && (
                <FieldDescription>
                  复合 CA 需要复合父级 CA。请先创建复合根 CA。
                </FieldDescription>
              )}
              <FieldError errors={[error]} />
            </Field>
          )}
        />
        <Controller
          control={control}
          name="notAfter"
          render={({ field, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel>
                有效期至 <span className="text-danger">*</span>
              </FieldLabel>
              <Input {...field} isError={Boolean(error)} required placeholder="YYYY-MM-DD" />
              <FieldError errors={[error]} />
            </Field>
          )}
        />
        <Controller
          control={control}
          name="maxPathLength"
          // defaultValue="0"
          render={({ field: { onChange, ...field }, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel>路径长度</FieldLabel>
              <Select value={field.value} onValueChange={onChange}>
                <SelectTrigger className="w-full" isError={Boolean(error)}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  {generatePathLengthOpts(parentCa?.configuration.maxPathLength || 0).map(
                    (value) => (
                      <SelectItem value={String(value)} key={`ca-path-length-${value}`}>
                        {`${value}`}
                      </SelectItem>
                    )
                  )}
                </SelectContent>
              </Select>
              <FieldError errors={[error]} />
            </Field>
          )}
        />
      </DialogBody>
      <DialogFooter>
        <DialogClose asChild>
          <Button variant="ghost" type="button">
            取消
          </Button>
        </DialogClose>
        <Button variant="neutral" type="submit" isPending={isSubmitting}>
          安装
        </Button>
      </DialogFooter>
    </form>
  );
};
