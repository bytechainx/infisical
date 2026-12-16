import { useMemo } from "react";
import { useFormContext, useWatch } from "react-hook-form";

import {
  ProjectPermissionIdentityActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";

import { ConditionsFields } from "./ConditionsFields";
import {
  ACTION_ALLOWED_CONDITIONS,
  getActionLabelsForSubject,
  TFormSchema
} from "./ProjectRoleModifySection.utils";

type Props = {
  position?: number;
  isDisabled?: boolean;
};

export const IdentityManagementPermissionConditions = ({ position = 0, isDisabled }: Props) => {
  const { control } = useFormContext<TFormSchema>();
  const permissionRule = useWatch({
    control,
    name: `permissions.${ProjectPermissionSub.Identity}.${position}` as const
  });

  const selectedActions = useMemo(() => {
    if (!permissionRule) return [];

    return Object.entries(permissionRule)
      .filter(
        ([key, value]) =>
          value === true &&
          Object.values(ProjectPermissionIdentityActions).includes(
            key as ProjectPermissionIdentityActions
          )
      )
      .map(([key]) => key);
  }, [permissionRule]);

  const actionLabelsMap = useMemo(
    () => getActionLabelsForSubject(ProjectPermissionSub.Identity),
    []
  );

  return (
    <ConditionsFields
      isDisabled={isDisabled}
      subject={ProjectPermissionSub.Identity}
      position={position}
      selectOptions={[
        {
          value: "identityId",
          label: "身份 ID",
          description: "目标机器身份的唯一标识符"
        },
        {
          value: "assignableRole",
          label: "可分配角色",
          description:
            "允许操作者分配给目标机器身份的角色。（例如：admin、member、viewer）"
        },
        {
          value: "assignableSubject",
          label: "可分配的主体",
          description:
            "允许操作者在额外特权中授予目标机器身份的权限主体。（例如：secrets、environments、members）"
        },
        {
          value: "assignableAction",
          label: "可分配的操作",
          description:
            "允许操作者在额外特权中授予目标机器身份的具体操作。（例如：secrets:describeSecret、environments:edit）"
        }
      ]}
      selectedActions={selectedActions}
      actionConditionsMap={ACTION_ALLOWED_CONDITIONS[ProjectPermissionSub.Identity]}
      actionLabelsMap={actionLabelsMap}
    />
  );
};
