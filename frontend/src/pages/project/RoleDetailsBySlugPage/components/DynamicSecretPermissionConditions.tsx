import { ProjectPermissionSub } from "@app/context/ProjectPermissionContext/types";

import { ConditionsFields } from "./ConditionsFields";

type Props = {
  position?: number;
  isDisabled?: boolean;
};

export const DynamicSecretPermissionConditions = ({ position = 0, isDisabled }: Props) => {
  return (
    <ConditionsFields
      isDisabled={isDisabled}
      subject={ProjectPermissionSub.DynamicSecrets}
      position={position}
      selectOptions={[
        {
          value: "environment",
          label: "环境标识",
          description: "环境标识符（例如 dev、staging、prod）"
        },
        {
          value: "secretPath",
          label: "密钥路径",
          description: "环境中的路径（例如 /app/config）"
        },
        {
          value: "metadataKey",
          label: "元数据键",
          description: "元数据键值对的键（与 $elemMatch 配合用于嵌套匹配）"
        },
        {
          value: "metadataValue",
          label: "元数据值",
          description: "元数据键值对的值（与 $elemMatch 配合用于嵌套匹配）"
        }
      ]}
    />
  );
};
