import { useCallback, useEffect, useId, useState } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { subject } from "@casl/ability";
import { zodResolver } from "@hookform/resolvers/zod";
import { PencilIcon, PlusIcon, TrashIcon } from "lucide-react";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Badge,
  Button,
  ButtonGroup,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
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
  Input,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import {
  ProjectPermissionCertificateActions,
  ProjectPermissionSub,
  useProject,
  useProjectPermission
} from "@app/context";
import { useGetCertificateById, useUpdateCertificate } from "@app/hooks/api";
import { useGetPkiApplicationPermissions } from "@app/hooks/api/pkiApplications/queries";

import { getApplicationCertificateAccess } from "../../CertificatesPage/components/CertificatesTable.utils";

type Props = {
  certificateId: string;
};

const metadataFormSchema = z.object({
  metadata: z
    .object({
      key: z.string().trim().min(1, "密钥为必填项"),
      value: z.string().trim().default("")
    })
    .array()
});

type MetadataFormData = z.infer<typeof metadataFormSchema>;

export const CertificateMetadataSection = ({ certificateId }: Props) => {
  const { currentProject } = useProject();
  const { data, isLoading } = useGetCertificateById(certificateId);
  const { mutateAsync: updateMetadata } = useUpdateCertificate();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const fieldId = useId();

  const certificate = data?.certificate;
  const metadata = certificate?.metadata || [];

  const { permission } = useProjectPermission();
  const { data: appPermissionData } = useGetPkiApplicationPermissions(
    certificate?.applicationId ?? ""
  );
  const applicationAccess = certificate?.applicationId
    ? getApplicationCertificateAccess({
        applicationName: certificate.applicationName ?? "this application",
        permission: appPermissionData?.permission
      })
    : undefined;
  const canEditMetadata = applicationAccess
    ? applicationAccess.canEdit
    : Boolean(
        certificate &&
        permission.can(
          ProjectPermissionCertificateActions.Edit,
          subject(ProjectPermissionSub.Certificates, {
            commonName: certificate.commonName,
            altNames: certificate.altNames?.split(",").map((s) => s.trim()),
            serialNumber: certificate.serialNumber,
            friendlyName: certificate.friendlyName,
            metadata: certificate.metadata
          })
        )
      );
  const editMetadataBlockedReason = applicationAccess?.editMetadataBlockedReason;

  const { control, handleSubmit, reset, formState } = useForm<MetadataFormData>({
    resolver: zodResolver(metadataFormSchema),
    defaultValues: {
      metadata: metadata.length > 0 ? metadata : []
    }
  });
  const metadataFields = useFieldArray({ control, name: "metadata" });

  useEffect(() => {
    if (metadata) {
      reset({ metadata: metadata.length > 0 ? metadata : [] });
    }
  }, [metadata, reset]);

  const handleCancel = useCallback(() => {
    reset({ metadata: metadata.length > 0 ? metadata : [] });
    setIsModalOpen(false);
  }, [metadata, reset]);

  const onSubmit = useCallback(
    async (formData: MetadataFormData) => {
      if (!currentProject?.id) return;

      try {
        await updateMetadata({
          certificateId,
          metadata: formData.metadata || []
        });
        createNotification({
          text: "证书元数据更新成功",
          type: "success"
        });
        setIsModalOpen(false);
      } catch (error) {
        createNotification({
          text: `更新元数据失败：${(error as Error)?.message || "Unknown error"}`,
          type: "error"
        });
      }
    },
    [certificateId, currentProject?.id, updateMetadata]
  );

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <p className="text-sm text-muted">Loading...</p>
        </CardContent>
      </Card>
    );
  }

  if (!certificate) return null;

  return (
    <>
      <Card>
        <CardHeader className="border-b">
          <CardTitle>元数据</CardTitle>
          <CardDescription>附加到此证书的自定义键值对</CardDescription>
          {!certificate?.deletedAt && (
            <CardAction>
              {editMetadataBlockedReason ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    {/* Not natively disabled, so keyboard users can focus it and read why. */}
                    <IconButton
                      aria-label="编辑证书元数据"
                      aria-disabled
                      variant="outline"
                      size="xs"
                      className="cursor-not-allowed opacity-50"
                    >
                      <PencilIcon />
                    </IconButton>
                  </TooltipTrigger>
                  <TooltipContent className="max-w-72">{editMetadataBlockedReason}</TooltipContent>
                </Tooltip>
              ) : (
                <IconButton
                  aria-label="编辑证书元数据"
                  variant="outline"
                  size="xs"
                  onClick={() => {
                    reset({ metadata: metadata.length > 0 ? metadata : [] });
                    setIsModalOpen(true);
                  }}
                  isDisabled={!canEditMetadata}
                >
                  <PencilIcon />
                </IconButton>
              )}
            </CardAction>
          )}
        </CardHeader>
        <CardContent>
          {metadata.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {metadata.map((item) =>
                item.value ? (
                  <ButtonGroup className="max-w-full min-w-0" key={`${item.key}=${item.value}`}>
                    <Badge isTruncatable className="max-w-[12rem] shrink-0">
                      <span>{item.key}</span>
                    </Badge>
                    <Badge variant="outline" isTruncatable>
                      <span>{item.value}</span>
                    </Badge>
                  </ButtonGroup>
                ) : (
                  <Badge key={item.key} isTruncatable>
                    <span>{item.key}</span>
                  </Badge>
                )
              )}
            </div>
          ) : (
            <p className="text-sm text-muted">此证书未附加任何元数据。</p>
          )}
        </CardContent>
      </Card>

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent isPending={formState.isSubmitting}>
          <DialogHeader>
            <DialogTitle>编辑元数据</DialogTitle>
            <DialogDescription>
              更新此证书的元数据键值对。
            </DialogDescription>
          </DialogHeader>
          <form className="flex flex-col gap-6" onSubmit={handleSubmit(onSubmit)}>
            <div className="flex flex-col gap-3">
              {metadataFields.fields.length === 0 && (
                <p className="text-sm text-muted">暂无元数据条目</p>
              )}
              {metadataFields.fields.map(({ id }, index) => (
                <div key={id} className="flex items-start gap-2">
                  <Controller
                    control={control}
                    name={`metadata.${index}.key`}
                    render={({ field, fieldState: { error } }) => (
                      <Field>
                        <FieldLabel htmlFor={`${fieldId}-${id}-key`}>密钥</FieldLabel>
                        <Input {...field} id={`${fieldId}-${id}-key`} isError={Boolean(error)} />
                        <FieldError>{error?.message}</FieldError>
                      </Field>
                    )}
                  />
                  <Controller
                    control={control}
                    name={`metadata.${index}.value`}
                    render={({ field, fieldState: { error } }) => (
                      <Field>
                        <FieldLabel htmlFor={`${fieldId}-${id}-value`}>
                          值 <span className="font-normal text-muted">- 可选</span>
                        </FieldLabel>
                        <Input {...field} id={`${fieldId}-${id}-value`} isError={Boolean(error)} />
                        <FieldError>{error?.message}</FieldError>
                      </Field>
                    )}
                  />
                  <IconButton
                    aria-label="移除元数据条目"
                    variant="ghost"
                    className="mt-6"
                    onClick={() => metadataFields.remove(index)}
                  >
                    <TrashIcon />
                  </IconButton>
                </div>
              ))}
              <Button
                variant="ghost"
                size="sm"
                className="self-start"
                onClick={() => metadataFields.append({ key: "", value: "" })}
              >
                <PlusIcon />
                添加条目
              </Button>
            </div>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="ghost" onClick={handleCancel}>
                  取消
                </Button>
              </DialogClose>
              <Button type="submit" variant="project" isPending={formState.isSubmitting}>
                保存
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
};
