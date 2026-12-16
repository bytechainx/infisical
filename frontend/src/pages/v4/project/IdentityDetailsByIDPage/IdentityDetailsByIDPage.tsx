import { PageTitle } from "@app/components/PageTitle";

import { AccessFrame } from "../../access/AccessFrame";
import { ProjectIdentityDetail } from "../../access/project/identity-detail";

export const IdentityDetailsByIDPage = () => (
  <AccessFrame>
    <PageTitle title="机器身份" />
    <ProjectIdentityDetail />
  </AccessFrame>
);
