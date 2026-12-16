import {
  Button,
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle
} from "@app/components/v3";
import { useSwitchToNewUi } from "@app/components/v4-rollout";

export const NewUiSection = () => {
  const switchToNewUi = useSwitchToNewUi("settings-card");

  return (
    <Card className="gap-0 overflow-hidden p-0">
      <CardHeader className="p-6">
        <CardTitle className="font-alliance">新版 UI</CardTitle>
        <CardDescription>
          仅应用于当前浏览器。您可以随时从账户菜单中切换回来。
        </CardDescription>
        <CardAction>
          <Button variant="outline" size="sm" onClick={switchToNewUi}>
            切换至新版界面
          </Button>
        </CardAction>
      </CardHeader>
    </Card>
  );
};
