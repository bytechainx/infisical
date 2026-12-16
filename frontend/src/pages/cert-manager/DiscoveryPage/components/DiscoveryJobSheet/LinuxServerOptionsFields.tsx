import { Controller, useFormContext } from "react-hook-form";

import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  Label,
  Toggle
} from "@app/components/v3";
import { MAX_FOLDER_DEPTH } from "@app/helpers/pkiDiscovery";

import { TLinuxServerDiscoveryJobForm } from "./discovery-job-form-schema";

export const LinuxServerOptionsFields = () => {
  const { control } = useFormContext<TLinuxServerDiscoveryJobForm>();

  return (
    <>
      <Controller
        control={control}
        name="maxFolderDepth"
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field className="mb-4">
            <FieldLabel>文件夹深度</FieldLabel>
            <Input
              type="number"
              min={1}
              max={MAX_FOLDER_DEPTH}
              value={value ?? ""}
              onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
              isError={Boolean(error)}
            />
            {!error?.message && (
              <FieldDescription>
                要搜索的子文件夹深度。1 表示仅检查每个搜索文件夹内直接包含的文件。
              </FieldDescription>
            )}
            <FieldError errors={[error]} />
          </Field>
        )}
      />
      <Controller
        control={control}
        name="importStandaloneCaCertificates"
        render={({ field: { value, onChange } }) => (
          <Field orientation="horizontal" className="mb-4">
            <FieldContent>
              <Label htmlFor="import-standalone-ca">包含信任库和 CA 证书包</Label>
              <FieldDescription>
                叶子证书始终随其证书链一起导入。开启此选项后，也可从不含叶子证书的文件（如信任包）中导入 CA 证书。
              </FieldDescription>
            </FieldContent>
            <Toggle
              id="import-standalone-ca"
              variant="project"
              checked={value}
              onCheckedChange={onChange}
            />
          </Field>
        )}
      />
    </>
  );
};
