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
  FieldError,
  FieldLabel,
  Input
} from "@app/components/v3";
import { useOrganization } from "@app/context";
import { useScopeVariant } from "@app/hooks";
import { useCreateRelay } from "@app/hooks/api/relays";
import { slugSchema } from "@app/lib/schemas";

const formSchema = z.object({
  name: slugSchema({ min: 1, max: 32, field: "Name" }),
  host: z.string().trim().min(1, "主机为必填项")
});

type FormData = z.infer<typeof formSchema>;

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

export const RelayDeployModal = ({ isOpen, onOpenChange }: Props) => {
  const scopeVariant = useScopeVariant();
  const { currentOrg } = useOrganization();
  const orgId = currentOrg?.id || "";
  const navigate = useNavigate();
  const { mutateAsync: createRelay, isPending: isCreating } = useCreateRelay();
  const {
    control,
    handleSubmit,
    reset,
    watch,
    formState: { isSubmitting }
  } = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: "", host: "" }
  });
  const name = watch("name");
  const host = watch("host");
  const areRequiredFieldsProvided = Boolean(name.trim() && host.trim());

  const onSubmit = async ({ name: relayName, host: relayHost }: FormData) => {
    try {
      const relay = await createRelay({
        name: relayName,
        host: relayHost,
        authMethod: { method: "token" }
      });

      onOpenChange(false);
      navigate({
        to: "/organizations/$orgId/networking/relays/$relayId",
        params: { orgId, relayId: relay.id }
      });
    } catch {
      // The shared mutation error handler displays the API error.
    }
  };

  const handleClose = (open: boolean) => {
    if (!open) {
      reset();
    }
    onOpenChange(open);
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>创建中继</DialogTitle>
          <DialogDescription>
            在中继的详情页为其生成注册令牌。
          </DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={handleSubmit(onSubmit)}>
          <Controller
            control={control}
            name="name"
            render={({ field, fieldState: { error } }) => (
              <Field data-invalid={Boolean(error)}>
                <FieldLabel htmlFor="relay-name">名称</FieldLabel>
                <Input
                  id="relay-name"
                  {...field}
                  placeholder="my-relay"
                  isError={Boolean(error)}
                  autoFocus
                  autoComplete="off"
                  name="relay-name"
                />
                <FieldError>{error?.message}</FieldError>
              </Field>
            )}
          />
          <Controller
            control={control}
            name="host"
            render={({ field, fieldState: { error } }) => (
              <Field data-invalid={Boolean(error)}>
                <FieldLabel htmlFor="relay-host">主机</FieldLabel>
                <Input
                  id="relay-host"
                  {...field}
                  placeholder="10.0.0.5 或 relay.example.com"
                  isError={Boolean(error)}
                />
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
              isPending={isCreating || isSubmitting}
              isDisabled={isCreating || isSubmitting || !areRequiredFieldsProvided}
            >
              创建中继
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
