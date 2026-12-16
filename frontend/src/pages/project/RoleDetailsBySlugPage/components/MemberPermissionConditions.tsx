import { useMemo } from "react";
import { useFormContext, useWatch } from "react-hook-form";

import {
  ProjectPermissionMemberActions,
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

export const MemberPermissionConditions = ({ position = 0, isDisabled }: Props) => {
  const { control } = useFormContext<TFormSchema>();
  const permissionRule = useWatch({
    control,
    name: `permissions.${ProjectPermissionSub.Member}.${position}` as const
  });

  const selectedActions = useMemo(() => {
    if (!permissionRule) return [];

    return Object.entries(permissionRule)
      .filter(
        ([key, value]) =>
          value === true &&
          Object.values(ProjectPermissionMemberActions).includes(
            key as ProjectPermissionMemberActions
          )
      )
      .map(([key]) => key);
  }, [permissionRule]);

  const actionLabelsMap = useMemo(() => getActionLabelsForSubject(ProjectPermissionSub.Member), []);

  return (
    <ConditionsFields
      isDisabled={isDisabled}
      subject={ProjectPermissionSub.Member}
      position={position}
      selectOptions={[
        {
          value: "userEmail",
          label: "用户邮箱",
          description: "目标用户的电子邮件地址"
        },
        {
          value: "assignableRole",
          label: "可分配角色",
          description:
            "允许操作者分配给目标用户的角色。（例如：admin、member、viewer）"
        },
        {
          value: "assignableSubject",
          label: "可分配的主体",
          description:
            "允许操作者在额外特权中授予目标用户的权限主体。（例如：secrets、environments、members）"
        },
        {
          value: "assignableAction",
          label: "可分配的操作",
          description:
            "允许操作者在额外特权中授予目标用户的具体操作。（例如：secrets:describeSecret、environments:edit）"
        }
      ]}
      selectedActions={selectedActions}
      actionConditionsMap={ACTION_ALLOWED_CONDITIONS[ProjectPermissionSub.Member]}
      actionLabelsMap={actionLabelsMap}
    />
  );
};
