import { useEffect, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { createNotification } from "@app/components/notifications";
import {
  Badge,
  Button,
  Combobox,
  DialogFooter,
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FileDropzone,
  Input,
  SheetFooter
} from "@app/components/v3";
import { useOrganization } from "@app/context";
import {
  useAddExternalKms,
  useExternalKmsFetchGcpKeys,
  useUpdateExternalKms
} from "@app/hooks/api";
import {
  AddExternalKmsGcpFormSchema,
  AddExternalKmsGcpFormSchemaType,
  ExternalKmsGcpCredentialSchema,
  ExternalKmsGcpCredentialSchemaType,
  ExternalKmsProvider,
  Kms
} from "@app/hooks/api/kms/types";

type Props = {
  onCompleted: () => void;
  onCancel: () => void;
  kms?: Kms;
  mode?: "full" | "credentials" | "details";
  layout?: "dialog" | "sheet";
  secondaryActionLabel?: string;
};

type SelectOption = { label: string; value: string };

const GCP_REGIONS: SelectOption[] = [
  { label: "约翰内斯堡", value: "africa-south1" },
  { label: "中国台湾", value: "asia-east1" },
  { label: "香港", value: "asia-east2" },
  { label: "东京", value: "asia-northeast1" },
  { label: "大阪", value: "asia-northeast2" },
  { label: "首尔", value: "asia-northeast3" },
  { label: "孟买", value: "asia-south1" },
  { label: "德里", value: "asia-south2" },
  { label: "新加坡", value: "asia-southeast1" },
  { label: "雅加达", value: "asia-southeast2" },
  { label: "悉尼", value: "australia-southeast1" },
  { label: "墨尔本", value: "australia-southeast2" },
  { label: "华沙", value: "europe-central2" },
  { label: "芬兰", value: "europe-north1" },
  { label: "比利时", value: "europe-west1" },
  { label: "伦敦", value: "europe-west2" },
  { label: "法兰克福", value: "europe-west3" },
  { label: "荷兰", value: "europe-west4" },
  { label: "苏黎世", value: "europe-west6" },
  { label: "米兰", value: "europe-west8" },
  { label: "巴黎", value: "europe-west9" },
  { label: "柏林", value: "europe-west10" },
  { label: "都灵", value: "europe-west12" },
  { label: "马德里", value: "europe-southwest1" },
  { label: "多哈", value: "me-central1" },
  { label: "Dammam", value: "me-central2" },
  { label: "特拉维夫", value: "me-west1" },
  { label: "蒙特利尔", value: "northamerica-northeast1" },
  { label: "多伦多", value: "northamerica-northeast2" },
  { label: "圣保罗", value: "southamerica-east1" },
  { label: "圣地亚哥", value: "southamerica-west1" },
  { label: "爱荷华", value: "us-central1" },
  { label: "南卡罗来纳州", value: "us-east1" },
  { label: "弗吉尼亚北部", value: "us-east4" },
  { label: "Columbus", value: "us-east5" },
  { label: "达拉斯", value: "us-south1" },
  { label: "俄勒冈", value: "us-west1" },
  { label: "洛杉矶", value: "us-west2" },
  { label: "盐湖城", value: "us-west3" },
  { label: "拉斯维加斯", value: "us-west4" }
];

const formatOptionLabel = ({ value, label }: SelectOption) => (
  <div className="flex w-full flex-row items-center justify-between gap-2">
    <span>{label}</span>
    <Badge variant="neutral">{value}</Badge>
  </div>
);

const filesToFileList = (files: File[]) => {
  const dataTransfer = new DataTransfer();
  files.forEach((file) => dataTransfer.items.add(file));
  return dataTransfer.files;
};

export const GcpKmsForm = ({
  onCompleted,
  onCancel,
  kms,
  mode = "full",
  layout = "dialog",
  secondaryActionLabel = "Cancel"
}: Props) => {
  const [isCredentialValid, setIsCredentialValid] = useState(false);
  const [credentialFiles, setCredentialFiles] = useState<File[]>([]);
  const [keys, setKeys] = useState<SelectOption[]>([]);
  const keyLookupRequestId = useRef(0);

  const {
    control,
    handleSubmit,
    setError,
    clearErrors,
    getValues,
    resetField,
    setValue,
    formState: { isSubmitting, isDirty }
  } = useForm<AddExternalKmsGcpFormSchemaType>({
    resolver: zodResolver(AddExternalKmsGcpFormSchema),
    defaultValues: {
      formType: kms ? "updateGcpKms" : "newGcpKms",
      name: kms?.name ?? "",
      description: kms?.description ?? "",
      gcpRegion: kms
        ? {
            label:
              GCP_REGIONS.find((region) => region.value === kms.externalKms.configuration.gcpRegion)
                ?.label ?? "",
            value: kms.externalKms.configuration.gcpRegion
          }
        : undefined,
      keyObject: undefined
    }
  });

  const { currentOrg, isSubOrganization } = useOrganization();
  const { mutateAsync: addGcpExternalKms } = useAddExternalKms(currentOrg.id);
  const { mutateAsync: updateGcpExternalKms } = useUpdateExternalKms(
    currentOrg.id,
    ExternalKmsProvider.Gcp
  );

  const { mutateAsync: fetchGcpKeys, isPending: isFetchGcpKeysLoading } =
    useExternalKmsFetchGcpKeys(currentOrg?.id);

  const getCredentialFileJson = async (
    files: FileList | undefined = getValues("credentialFile"),
    requestId?: number,
    shouldValidateMissingFile = true
  ): Promise<ExternalKmsGcpCredentialSchemaType | null> => {
    const isCurrentRequest = () =>
      requestId === undefined || requestId === keyLookupRequestId.current;
    const file = files?.[0];
    if (!file) {
      if (isCurrentRequest() && shouldValidateMissingFile) {
        setError("credentialFile", {
          message: "Service account credential JSON is required."
        });
      } else if (isCurrentRequest()) {
        clearErrors("credentialFile");
      }
      return null;
    }
    if (file.type !== "application/json") {
      if (isCurrentRequest()) {
        setError("credentialFile", {
          message: "Only .json files are accepted."
        });
      }
      return null;
    }

    try {
      const jsonContents = await file.text();
      const parsedJson = ExternalKmsGcpCredentialSchema.safeParse(JSON.parse(jsonContents));
      if (!parsedJson.success) {
        if (isCurrentRequest()) {
          setError("credentialFile", {
            message: "Invalid service account credential JSON."
          });
        }
        return null;
      }
      if (isCurrentRequest()) clearErrors("credentialFile");
      return parsedJson.data;
    } catch {
      if (isCurrentRequest()) {
        setError("credentialFile", {
          message: "Invalid service account credential JSON."
        });
      }
      return null;
    }
  };

  const fetchGCPKeys = async ({
    gcpRegion = getValues("gcpRegion")?.value,
    files = getValues("credentialFile"),
    shouldValidateMissingCredential = true,
    shouldSelectExistingKey = false
  }: {
    gcpRegion?: string;
    files?: FileList;
    shouldValidateMissingCredential?: boolean;
    shouldSelectExistingKey?: boolean;
  } = {}) => {
    keyLookupRequestId.current += 1;
    const requestId = keyLookupRequestId.current;
    resetField("keyObject");
    setKeys([]);
    setIsCredentialValid(false);

    if (!gcpRegion) return;

    const shouldUseCredentialFile = Boolean(files?.length);
    const credentialJson =
      !kms || shouldUseCredentialFile
        ? await getCredentialFileJson(files, requestId, shouldValidateMissingCredential)
        : undefined;
    if (requestId !== keyLookupRequestId.current) return;
    if (!kms && !credentialJson) return;
    if (shouldUseCredentialFile && !credentialJson) return;

    try {
      const response = await fetchGcpKeys({
        gcpRegion,
        ...(credentialJson ? { credential: credentialJson } : { kmsId: kms!.id })
      });
      if (requestId !== keyLookupRequestId.current) return;

      setIsCredentialValid(true);

      const returnedKeys = response.keys.map((key) => {
        const parts = key.split("/");
        return {
          value: key,
          label: `${parts[5]}/${parts[7]}`
        };
      });

      setKeys(returnedKeys);
      if (kms && shouldSelectExistingKey) {
        const existingKey = returnedKeys.find(
          (key) => key.value === kms.externalKms.configuration.keyName
        );
        if (existingKey) {
          setValue("keyObject", existingKey, { shouldDirty: false, shouldValidate: true });
        }
      }
    } catch {
      if (requestId !== keyLookupRequestId.current) return;

      createNotification({
        text: "加载 GCP KMS 密钥失败",
        type: "error"
      });
    }
  };

  const handleGcpKmsFormSubmit = async (data: AddExternalKmsGcpFormSchemaType) => {
    const { name, description, formType, gcpRegion: gcpRegionObject, keyObject } = data;

    try {
      if (kms && formType === "updateGcpKms") {
        if (mode === "details") {
          await updateGcpExternalKms({
            kmsId: kms.id,
            name,
            description
          });

          createNotification({
            text: "已更新 GCP 外部 KMS 详情",
            type: "success"
          });
          onCompleted();
          return;
        }

        if (mode === "credentials") {
          const gcpRegion = gcpRegionObject?.value;
          if (!gcpRegion) {
            setError("gcpRegion", { message: "Select a GCP region." });
            return;
          }
          if (!keys.find((key) => key.value === keyObject?.value)) {
            resetField("keyObject");
            setError("keyObject", { message: "Select a valid key for the selected region." });
            return;
          }

          const files = getValues("credentialFile");
          const credentialJson = files?.length ? await getCredentialFileJson(files) : undefined;
          if (files?.length && !credentialJson) return;

          await updateGcpExternalKms({
            kmsId: kms.id,
            configuration: {
              type: ExternalKmsProvider.Gcp,
              inputs: {
                gcpRegion,
                keyName: keyObject?.value,
                ...(credentialJson ? { credential: credentialJson } : {})
              }
            }
          });

          createNotification({
            text: "GCP 外部 KMS 配置已更新",
            type: "success"
          });
          onCompleted();
          return;
        }

        const gcpRegion = gcpRegionObject?.value;
        if (!gcpRegion) {
          setError("gcpRegion", {
            message: "Select a GCP region."
          });
          return;
        }

        if (keyObject && !keys.find((key) => key.value === keyObject.value)) {
          resetField("keyObject");
          setError("keyObject", {
            message: "Select a valid key for the selected region."
          });
          return;
        }

        await updateGcpExternalKms({
          kmsId: kms.id,
          name,
          description
        });

        createNotification({
          text: "已更新 GCP 外部 KMS 详情",
          type: "success"
        });
      } else if (!kms && formType === "newGcpKms") {
        const gcpRegion = gcpRegionObject?.value;
        if (!gcpRegion) {
          setError("gcpRegion", {
            message: "Select a GCP region."
          });
          return;
        }

        if (!keys.find((key) => key.value === keyObject?.value)) {
          resetField("keyObject");
          setError("keyObject", {
            message: "Select a valid key for the selected region."
          });
          return;
        }

        const credentialJson = await getCredentialFileJson();
        if (!credentialJson) return;

        await addGcpExternalKms({
          name,
          description,
          configuration: {
            type: ExternalKmsProvider.Gcp,
            inputs: {
              gcpRegion,
              keyName: keyObject?.value ?? "",
              credential: credentialJson
            }
          }
        });

        createNotification({
          text: "GCP 外部 KMS 已创建",
          type: "success"
        });
      }

      onCompleted();
    } catch {
      createNotification({
        text: kms ? "更新 GCP 外部 KMS 失败" : "创建 GCP 外部 KMS 失败",
        type: "error"
      });
    }
  };

  const getPlaceholderText = () => {
    if (isFetchGcpKeysLoading) return "Loading keys in this region...";
    if (!isCredentialValid)
      return kms ? "Select a region to load keys" : "Upload a valid credential file";
    if (keys.length) return "Select a key";
    return "No keys found in this region";
  };

  useEffect(() => {
    if (kms && mode !== "details") {
      fetchGCPKeys({
        gcpRegion: kms.externalKms.configuration.gcpRegion,
        shouldSelectExistingKey: true
      });
    }

    return () => {
      keyLookupRequestId.current += 1;
    };
    // Fetch once when the selected KMS changes. Form callbacks intentionally stay out of this dependency list.
  }, [kms?.id, mode]);

  const credentialFileField = (
    <Controller
      control={control}
      name="credentialFile"
      render={({ field: { onChange }, fieldState: { error } }) => (
        <Field data-invalid={Boolean(error)}>
          <FieldLabel>服务账户凭据 JSON</FieldLabel>
          <FileDropzone
            accept=".json,application/json"
            description=".json 服务账户凭证，最大 8 KB"
            files={credentialFiles}
            accentClassName={isSubOrganization ? "text-sub-org" : "text-org"}
            activeFrameClassName={isSubOrganization ? "text-sub-org" : "text-org"}
            activeEmptyClassName={isSubOrganization ? "bg-sub-org/10" : "bg-org/10"}
            onFilesSelect={(selectedFiles) => {
              const nextFiles = selectedFiles.slice(0, 1);
              const fileList = filesToFileList(nextFiles);
              setCredentialFiles(nextFiles);
              onChange(fileList);
              fetchGCPKeys({ files: fileList });
            }}
            onFileRemove={() => {
              const fileList = filesToFileList([]);
              keyLookupRequestId.current += 1;
              setCredentialFiles([]);
              resetField("credentialFile");
              clearErrors("credentialFile");
              if (kms) {
                fetchGCPKeys({
                  files: fileList,
                  shouldValidateMissingCredential: false,
                  shouldSelectExistingKey: true
                });
              } else {
                resetField("keyObject");
                setKeys([]);
                setIsCredentialValid(false);
              }
            }}
          />
          <FieldDescription>
            仅用于发现和访问所选项目中的 KMS 密钥。
          </FieldDescription>
          <FieldError>{error?.message}</FieldError>
        </Field>
      )}
    />
  );

  let submitLabel = "Add KMS";
  if (kms) submitLabel = "Save Changes";
  if (mode === "credentials") submitLabel = "Update Credentials";

  const formActions = (
    <>
      <Button type="button" variant="ghost" onClick={onCancel}>
        {secondaryActionLabel}
      </Button>
      <Button
        type="submit"
        variant={isSubOrganization ? "sub-org" : "org"}
        isPending={isSubmitting}
        isDisabled={isSubmitting || Boolean(kms && !isDirty)}
      >
        {submitLabel}
      </Button>
    </>
  );

  return (
    <form
      onSubmit={handleSubmit(handleGcpKmsFormSubmit)}
      autoComplete="off"
      className={layout === "sheet" ? "flex min-h-0 flex-1 flex-col" : "flex flex-col gap-4"}
    >
      <FieldGroup
        className={layout === "sheet" ? "flex-1 overflow-y-auto px-4 pt-4 pb-12" : undefined}
      >
        {(mode === "full" || mode === "details") && (
          <>
            <Controller
              control={control}
              name="name"
              render={({ field, fieldState: { error } }) => (
                <Field data-invalid={Boolean(error)}>
                  <FieldLabel htmlFor="gcp-kms-alias">别名</FieldLabel>
                  <Input
                    {...field}
                    id="gcp-kms-alias"
                    value={field.value ?? ""}
                    isError={Boolean(error)}
                    placeholder="production-kms"
                    autoComplete="off"
                    name="gcp-kms-alias"
                  />
                  <FieldError>{error?.message}</FieldError>
                </Field>
              )}
            />
            <Controller
              control={control}
              name="description"
              render={({ field, fieldState: { error } }) => (
                <Field data-invalid={Boolean(error)}>
                  <FieldLabel htmlFor="gcp-kms-description">描述</FieldLabel>
                  <Input
                    {...field}
                    id="gcp-kms-description"
                    value={field.value ?? ""}
                    isError={Boolean(error)}
                    placeholder="用于生产环境组织数据的 KMS"
                  />
                  <FieldError>{error?.message}</FieldError>
                </Field>
              )}
            />
          </>
        )}
        {(mode === "full" || mode === "credentials") && (
          <>
            <Controller
              control={control}
              name="gcpRegion"
              render={({ field, fieldState: { error } }) => (
                <Field data-invalid={Boolean(error)}>
                  <FieldLabel htmlFor="gcp-kms-region">GCP 区域</FieldLabel>
                  <Combobox
                    id="gcp-kms-region"
                    placeholder="选择 GCP 区域"
                    options={GCP_REGIONS}
                    value={field.value}
                    isError={Boolean(error)}
                    isClearable={false}
                    onValueChange={(region) => {
                      resetField("keyObject");
                      field.onChange(region);
                      fetchGCPKeys({
                        gcpRegion: region.value,
                        shouldValidateMissingCredential: false
                      });
                    }}
                    getOptionLabel={(option) => option.label}
                    getOptionValue={(option) => option.value}
                    getOptionKeywords={(option) => [option.value]}
                    renderOption={formatOptionLabel}
                    renderValue={formatOptionLabel}
                  />
                  <FieldError>{error?.message}</FieldError>
                </Field>
              )}
            />
            {credentialFileField}
            <Controller
              control={control}
              name="keyObject"
              render={({ field, fieldState: { error } }) => (
                <Field data-invalid={Boolean(error)}>
                  <FieldLabel htmlFor="gcp-kms-key">GCP 密钥</FieldLabel>
                  <Combobox
                    id="gcp-kms-key"
                    placeholder={getPlaceholderText()}
                    isDisabled={!isCredentialValid || !keys.length}
                    isLoading={isFetchGcpKeysLoading}
                    options={keys}
                    value={field.value ?? null}
                    isError={Boolean(error)}
                    isClearable={false}
                    onValueChange={field.onChange}
                    getOptionLabel={(option) => option.label}
                    getOptionValue={(option) => option.value}
                    getOptionKeywords={(option) => [option.value]}
                  />
                  <FieldError>{error?.message}</FieldError>
                </Field>
              )}
            />
          </>
        )}
      </FieldGroup>
      {layout === "sheet" ? (
        <SheetFooter className="justify-end border-t">{formActions}</SheetFooter>
      ) : (
        <DialogFooter>{formActions}</DialogFooter>
      )}
    </form>
  );
};
