import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate } from "@tanstack/react-router";
import { z } from "zod";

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
import { useOrganization } from "@app/context";
import { useScopeVariant } from "@app/hooks";
import {
  certKeyAlgorithms,
  certKeyAlgorithmToNameMap,
  isPqcAlgorithm
} from "@app/hooks/api/certificates/constants";
import { CertKeyAlgorithm } from "@app/hooks/api/certificates/enums";
import { useCreateKmipServer } from "@app/hooks/api/kmipServers";

const schema = z.object({
  name: z.string().trim().min(1, "名称为必填项"),
  hostnamesOrIps: z
    .string()
    .trim()
    .min(1, "至少需要一个主机名或 IP")
    .max(4096, "主机名或 IP 最多只能包含 4096 个字符"),
  keyAlgorithm: z.nativeEnum(CertKeyAlgorithm)
});

const keyAlgorithmOptions = certKeyAlgorithms.filter(({ value }) => !isPqcAlgorithm(value));

export const CreateKmipServerModal = ({ isOpen, onOpenChange }: Props) => {
  const { currentOrg } = useOrganization();
  const orgId = currentOrg?.id || "";
  const navigate = useNavigate();
  const scopeVariant = useScopeVariant();
  const { mutateAsync: createKmipServer } = useCreateKmipServer();

  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting }
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      hostnamesOrIps: "",
      keyAlgorithm: CertKeyAlgorithm.RSA_2048
    }
  });

  const onSubmit = async (form: FormData) => {
    try {
      const kmipServer = await createKmipServer({
        name: form.name,
        hostnamesOrIps: form.hostnamesOrIps,
        keyAlgorithm: form.keyAlgorithm,
        authMethod: { method: "token" }
      });

      onOpenChange(false);
      navigate({
        to: "/organizations/$orgId/projects/kms/kmip-servers/$kmipServerId",
        params: { orgId, kmipServerId: kmipServer.id }
      });
    } catch {
      // MutationCache.onError already surfaces the API error.
    }
  };

  const handleClose = (open: boolean) => {
    if (!open) reset();
    onOpenChange(open);
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>创建 KMIP 服务器</DialogTitle>
          <DialogDescription>
            创建新的 KMIP 服务器。您可以在 KMIP 服务器详情页生成注册令牌并进行部署。
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <Controller
            control={control}
            name="name"
            render={({ field, fieldState: { error } }) => (
              <Field data-invalid={Boolean(error)}>
                <FieldLabel htmlFor="kmip-server-name">
                  名称
                  <span aria-hidden className="text-danger">
                    *
                  </span>
                </FieldLabel>
                <Input
                  {...field}
                  id="kmip-server-name"
                  placeholder="my-kmip-server"
                  aria-required
                  isError={Boolean(error)}
                  autoFocus
                  autoComplete="off"
                  name="kmip-server-name"
                />
                <FieldError>{error?.message}</FieldError>
              </Field>
            )}
          />
          <Controller
            control={control}
            name="hostnamesOrIps"
            render={({ field, fieldState: { error } }) => (
              <Field data-invalid={Boolean(error)}>
                <FieldLabel htmlFor="kmip-server-hostnames">
                  主机名或 IP
                  <span aria-hidden className="text-danger">
                    *
                  </span>
                </FieldLabel>
                <Input
                  {...field}
                  id="kmip-server-hostnames"
                  placeholder="kmip.example.com, 10.0.0.5"
                  aria-required
                  isError={Boolean(error)}
                />
                <FieldDescription>
                  以逗号分隔的主机名或 IP 列表，KMIP 客户端将使用它们连接到此服务器。这些内容将成为服务器证书的使用者备用名称。
                </FieldDescription>
                <FieldError>{error?.message}</FieldError>
              </Field>
            )}
          />
          <Controller
            control={control}
            name="keyAlgorithm"
            render={({ field: { onChange, value }, fieldState: { error } }) => (
              <Field data-invalid={Boolean(error)}>
                <FieldLabel htmlFor="kmip-server-key-algorithm">密钥算法</FieldLabel>
                <Select value={value} onValueChange={onChange}>
                  <SelectTrigger
                    id="kmip-server-key-algorithm"
                    isError={Boolean(error)}
                    className="w-full"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {keyAlgorithmOptions.map(({ value: algorithm }) => (
                      <SelectItem value={algorithm} key={algorithm}>
                        {certKeyAlgorithmToNameMap[algorithm]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldDescription>
                  用于签名服务器证书的密钥算法。
                </FieldDescription>
                <FieldError>{error?.message}</FieldError>
              </Field>
            )}
          />
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost" type="button">
                取消
              </Button>
            </DialogClose>
            <Button
              variant={scopeVariant}
              type="submit"
              isPending={isSubmitting}
              isDisabled={isSubmitting}
            >
              创建 KMIP 服务器
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

type FormData = z.infer<typeof schema>;

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};
