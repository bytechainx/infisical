import { useState } from "react";

import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle
} from "@app/components/v3";
import { useProject } from "@app/context";
import { infraManagerActions, useInfraProject } from "@app/hooks/api/infraManager";

import { runInfraAction } from "../../components/runInfraAction";
import { ToggleRow } from "./SettingRow";

export const RunBehaviorSection = () => {
  const { projectId } = useProject();
  const { settings } = useInfraProject(projectId);
  const [autoApply, setAutoApply] = useState(settings.autoApply);

  return (
    <Card>
      <CardHeader>
        <CardTitle>运行行为</CardTitle>
        <CardDescription>
          无论运行是如何触发的，其执行计划完成后的后续操作。
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ToggleRow
          id="infra-auto-apply"
          label="自动应用"
          description="计划成功后立即应用，无需等待人工确认。Pull Request 计划永远不会自动应用，销毁运行也始终会等待确认。"
          isChecked={autoApply}
          onChange={setAutoApply}
        />
      </CardContent>
      <CardFooter className="justify-end">
        <Button
          variant="project"
          isDisabled={autoApply === settings.autoApply}
          onClick={() =>
            runInfraAction(
              infraManagerActions.updateSettings(projectId, { autoApply }),
              "Run behavior saved",
              "Couldn't save run behavior"
            )
          }
        >
          保存
        </Button>
      </CardFooter>
    </Card>
  );
};
