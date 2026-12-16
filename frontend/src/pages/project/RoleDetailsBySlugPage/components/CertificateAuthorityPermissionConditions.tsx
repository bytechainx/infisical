import { ProjectPermissionSub } from "@app/context/ProjectPermissionContext/types";

import { ConditionsFields } from "./ConditionsFields";

type Props = {
  position?: number;
  isDisabled?: boolean;
};

export const CertificateAuthorityPermissionConditions = ({ position = 0, isDisabled }: Props) => {
  return (
    <ConditionsFields
      isDisabled={isDisabled}
      subject={ProjectPermissionSub.CertificateAuthorities}
      position={position}
      selectOptions={[
        {
          value: "name",
          label: "名称",
          description: "证书颁发机构的名称"
        }
      ]}
    />
  );
};
