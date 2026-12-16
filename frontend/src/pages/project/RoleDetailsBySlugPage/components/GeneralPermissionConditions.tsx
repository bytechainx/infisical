import { ProjectPermissionSub } from "@app/context/ProjectPermissionContext/types";

import { ConditionsFields } from "./ConditionsFields";

type Props = {
  position?: number;
  isDisabled?: boolean;
  type:
    | ProjectPermissionSub.SecretFolders
    | ProjectPermissionSub.SecretImports
    | ProjectPermissionSub.Commits
    | ProjectPermissionSub.HoneyTokens
    | ProjectPermissionSub.ProxiedServices
    | ProjectPermissionSub.ProjectFolderGrant;
};

type SelectOption = { value: string; label: string; description?: string };
type NonEmptySelectOptions = [SelectOption, ...SelectOption[]];

const DEFAULT_CONDITION_OPTIONS: NonEmptySelectOptions = [
  {
    value: "environment",
    label: "环境标识",
    description: "环境标识符（例如 dev、staging、prod）"
  },
  {
    value: "secretPath",
    label: "密钥路径",
    description: "环境中的路径（例如 /app/config）"
  }
];

export const GeneralPermissionConditions = ({ position = 0, isDisabled, type }: Props) => {
  return (
    <ConditionsFields
      isDisabled={isDisabled}
      subject={type}
      position={position}
      selectOptions={DEFAULT_CONDITION_OPTIONS}
    />
  );
};
