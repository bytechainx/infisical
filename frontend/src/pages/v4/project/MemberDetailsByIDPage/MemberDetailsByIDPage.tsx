import { PageTitle } from "@app/components/PageTitle";

import { AccessFrame } from "../../access/AccessFrame";
import { ProjectMemberDetail } from "../../access/project/member-detail";

export const MemberDetailsByIDPage = () => (
  <AccessFrame>
    <PageTitle title="用户" />
    <ProjectMemberDetail />
  </AccessFrame>
);
