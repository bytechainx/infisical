import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@app/components/v3";
import { TGroupMembership } from "@app/hooks/api/groups/types";

import { GroupMembersTable } from "./GroupMembersTable";

type Props = {
  groupMembership: TGroupMembership;
};

export const GroupMembersSection = ({ groupMembership }: Props) => {
  return (
    <Card className="min-w-0 flex-1">
      <CardHeader>
        <CardTitle>用户组成员</CardTitle>
        <CardDescription>查看此用户组的成员</CardDescription>
      </CardHeader>
      <CardContent>
        <GroupMembersTable groupMembership={groupMembership} />
      </CardContent>
    </Card>
  );
};
