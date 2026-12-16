import { PageTitle } from "@app/components/PageTitle";

import { AccessFrame } from "../../access/AccessFrame";
import { OrgMemberDetail } from "../../access/org/member-detail";

export const UserDetailsByIDPage = () => (
  <AccessFrame>
    <PageTitle title="用户" />
    <OrgMemberDetail />
  </AccessFrame>
);
