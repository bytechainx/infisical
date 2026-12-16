import { useState } from "react";
import { Controller, useFormContext } from "react-hook-form";

import { Field, FieldDescription, FieldError, FieldLabel, TagsInput } from "@app/components/v3";

import {
  MAX_SEARCH_FOLDERS,
  MAX_SKIP_FOLDERS,
  TLinuxServerDiscoveryJobForm,
  validateLinuxFolder
} from "./discovery-job-form-schema";

const FOLDER_SEPARATORS: string[] = [];
const FOLDER_PASTE_DELIMITER = /[\n\r]/;

const FolderListField = ({
  name,
  label,
  description,
  placeholder,
  maxFolders
}: {
  name: "searchFolderPaths" | "skipFolderPaths";
  label: string;
  description: string;
  placeholder: string;
  maxFolders: number;
}) => {
  const { control } = useFormContext<TLinuxServerDiscoveryJobForm>();
  const [tagError, setTagError] = useState<string | null>(null);

  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { value, onChange }, fieldState: { error } }) => {
        const message = tagError ?? error?.message;
        return (
          <Field className="mb-4">
            <FieldLabel>{label}</FieldLabel>
            <TagsInput
              value={value ?? []}
              onValueChange={onChange}
              validateTag={(tag, existing) => {
                if (existing.includes(tag)) return "This folder is already in the list";
                if (existing.length >= maxFolders)
                  return `Add up to ${maxFolders} ${label.toLowerCase()}`;
                return validateLinuxFolder(tag);
              }}
              onValidationError={setTagError}
              separators={FOLDER_SEPARATORS}
              pasteDelimiter={FOLDER_PASTE_DELIMITER}
              placeholder={placeholder}
              isError={Boolean(message)}
              className="font-mono"
            />
            {message ? (
              <FieldError>{message}</FieldError>
            ) : (
              <FieldDescription>{description}</FieldDescription>
            )}
          </Field>
        );
      }}
    />
  );
};

export const LinuxServerFoldersFields = () => (
  <>
    <FolderListField
      name="searchFolderPaths"
      label="搜索文件夹"
      placeholder="输入文件夹并按 Enter"
      description="在每台服务器上搜索的绝对路径（包含子文件夹）。"
      maxFolders={MAX_SEARCH_FOLDERS}
    />
    <FolderListField
      name="skipFolderPaths"
      label="跳过文件夹"
      placeholder="输入文件夹并按 Enter"
      description="搜索中排除的文件夹。/proc、/sys 和 /dev 始终会被跳过。"
      maxFolders={MAX_SKIP_FOLDERS}
    />
  </>
);
