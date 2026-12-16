import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { PlugIcon } from "lucide-react";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Field,
  FieldContent,
  FieldError,
  FieldLabel,
  Input,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
  TextArea
} from "@app/components/v3";
import { APP_CONNECTION_MAP } from "@app/helpers/appConnections";
import { SECRET_SCANNING_DATA_SOURCE_CONNECTION_MAP } from "@app/helpers/secretScanningV2";
import {
  TSecretScanningDataSource,
  useUpdateSecretScanningDataSource
} from "@app/hooks/api/secretScanningV2";
import { slugSchema } from "@app/lib/schemas";

const DetailsFormSchema = z.object({
  name: slugSchema({ field: "Name" }),
  description: z.string().trim().max(256, "不能超过 256 个字符").nullish()
});

type TDetailsForm = z.infer<typeof DetailsFormSchema>;

type Props = {
  dataSource: TSecretScanningDataSource;
  canEdit: boolean;
};

export const DataSourceDetailsCard = ({ dataSource, canEdit }: Props) => {
  const updateDataSource = useUpdateSecretScanningDataSource();

  const connectionDetails =
    APP_CONNECTION_MAP[SECRET_SCANNING_DATA_SOURCE_CONNECTION_MAP[dataSource.type]];

  const {
    control,
    handleSubmit,
    formState: { isDirty, isSubmitting }
  } = useForm<TDetailsForm>({
    resolver: zodResolver(DetailsFormSchema),
    values: { name: dataSource.name, description: dataSource.description }
  });

  const onSubmit = async (form: TDetailsForm) => {
    await updateDataSource.mutateAsync({
      dataSourceId: dataSource.id,
      type: dataSource.type,
      projectId: dataSource.projectId,
      ...form
    });

    createNotification({ text: `数据源“${form.name}”已更新`, type: "success" });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>常规</CardTitle>
        <CardDescription>此数据源在密钥扫描中的显示方式。</CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
        <CardContent>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            <Controller
              control={control}
              name="name"
              render={({ field, fieldState: { error } }) => (
                <Field data-invalid={Boolean(error)}>
                  <FieldLabel htmlFor="data-source-name">名称</FieldLabel>
                  <FieldContent>
                    <Input
                      {...field}
                      id="data-source-name"
                      autoComplete="off"
                      isError={Boolean(error)}
                      disabled={!canEdit}
                    />
                    <FieldError errors={[error]} />
                  </FieldContent>
                </Field>
              )}
            />
            {dataSource.connection && (
              <Field>
                <FieldLabel htmlFor="data-source-connection">应用连接</FieldLabel>
                <FieldContent>
                  <InputGroup data-disabled="true">
                    <InputGroupAddon>
                      <PlugIcon />
                    </InputGroupAddon>
                    <InputGroupInput
                      id="data-source-connection"
                      value={dataSource.connection.name}
                      disabled
                    />
                    <InputGroupAddon align="inline-end">
                      <InputGroupText className="text-xs">{connectionDetails.name}</InputGroupText>
                    </InputGroupAddon>
                  </InputGroup>
                </FieldContent>
              </Field>
            )}
            <Controller
              control={control}
              name="description"
              render={({ field, fieldState: { error } }) => (
                <Field data-invalid={Boolean(error)} className="col-span-full">
                  <FieldLabel htmlFor="data-source-description">描述</FieldLabel>
                  <FieldContent>
                    <TextArea
                      {...field}
                      id="data-source-description"
                      value={field.value ?? ""}
                      placeholder="暂无描述"
                      rows={2}
                      aria-invalid={Boolean(error)}
                      disabled={!canEdit}
                    />
                    <FieldError errors={[error]} />
                  </FieldContent>
                </Field>
              )}
            />
          </div>
        </CardContent>
        {canEdit && (
          <CardFooter className="justify-end">
            <Button
              type="submit"
              variant="ss"
              isPending={isSubmitting}
              isDisabled={!isDirty || isSubmitting}
            >
              保存更改
            </Button>
          </CardFooter>
        )}
      </form>
    </Card>
  );
};
