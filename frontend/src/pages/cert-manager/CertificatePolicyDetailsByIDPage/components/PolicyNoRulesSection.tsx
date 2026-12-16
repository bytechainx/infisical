import { ShieldOff } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@app/components/v3";

export const PolicyNoRulesSection = () => (
  <Card className="w-full">
    <CardHeader className="border-b">
      <CardTitle>未配置任何限制</CardTitle>
      <CardDescription>此策略未强制实施任何约束</CardDescription>
    </CardHeader>
    <CardContent>
      <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
        <ShieldOff className="size-8 text-muted" />
        <p className="max-w-md text-sm text-muted">
          依据此策略签发的证书可使用任意主题属性、使用者备用名称、算法、密钥用法和有效期。编辑此策略可添加限制。
        </p>
      </div>
    </CardContent>
  </Card>
);
