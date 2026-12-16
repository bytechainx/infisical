import { Controller, useFormContext } from "react-hook-form";
import { Info } from "lucide-react";

import {
  Field,
  FieldError,
  FieldLabel,
  Input,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";

import { TPkiSyncForm } from "../schemas/pki-sync-schema";
import { ServerExportFormatFields } from "./ServerExportFormatFields";

type Props = {
  isUpdate?: boolean;
};

export const LinuxServerSyncOptions = ({ isUpdate }: Props) => {
  const { control } = useFormContext<TPkiSyncForm>();

  return (
    <>
      <ServerExportFormatFields isUpdate={isUpdate} />
      <div className="grid grid-cols-2 gap-2">
        <Controller
          control={control}
          name="syncOptions.fileMode"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel>
                文件权限 <span className="text-muted">（可选）</span>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-sm">
                    下发证书和证书链文件的八进制权限模式（默认 644）。
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Input
                value={value ?? ""}
                onChange={onChange}
                placeholder="644"
                isError={Boolean(error)}
              />
              <FieldError errors={[error]} />
            </Field>
          )}
        />
        <Controller
          control={control}
          name="syncOptions.privateKeyFileMode"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel>
                私钥权限 <span className="text-muted">（可选）</span>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-sm">
                    下发私钥文件的八进制权限模式（默认 600）。
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Input
                value={value ?? ""}
                onChange={onChange}
                placeholder="600"
                isError={Boolean(error)}
              />
              <FieldError errors={[error]} />
            </Field>
          )}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Controller
          control={control}
          name="syncOptions.owner"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel>
                所有者 <span className="text-muted">（可选）</span>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-sm">
                    应用于下发文件的所有者 (chown)。要求连接用户为 root 或拥有免密 sudo 权限。
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Input
                value={value ?? ""}
                onChange={onChange}
                placeholder="例如 root"
                isError={Boolean(error)}
              />
              <FieldError errors={[error]} />
            </Field>
          )}
        />
        <Controller
          control={control}
          name="syncOptions.group"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel>
                组 <span className="text-muted">（可选）</span>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-sm">
                    应用于所交付文件的用户组 (chown)。要求连接用户为 root 或拥有免密 sudo 权限。
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Input
                value={value ?? ""}
                onChange={onChange}
                placeholder="例如 ssl-cert"
                isError={Boolean(error)}
              />
              <FieldError errors={[error]} />
            </Field>
          )}
        />
      </div>
    </>
  );
};
