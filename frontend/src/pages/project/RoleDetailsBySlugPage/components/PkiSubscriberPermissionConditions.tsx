import { ProjectPermissionSub } from "@app/context/ProjectPermissionContext/types";

import { ConditionsFields } from "./ConditionsFields";

type Props = {
  position?: number;
  isDisabled?: boolean;
};

export const PkiSubscriberPermissionConditions = ({ position = 0, isDisabled }: Props) => {
  return (
    <ConditionsFields
      isDisabled={isDisabled}
      subject={ProjectPermissionSub.PkiSubscribers}
      position={position}
      selectOptions={[
        {
          value: "name",
          label: "名称",
          description: "PKI 订阅者的名称"
        }
      ]}
    />
  );
};
