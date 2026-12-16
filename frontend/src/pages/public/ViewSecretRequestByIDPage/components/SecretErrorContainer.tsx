import { TriangleAlertIcon } from "lucide-react";

import { Alert, AlertTitle } from "@app/components/v3";

import { BrandingTheme } from "../../ViewSharedSecretByIDPage/ViewSharedSecretByIDPage";

type Props = {
  brandingTheme?: BrandingTheme;
  error?: string;
};

export const SecretRequestErrorContainer = ({ error, brandingTheme }: Props) => {
  const panelStyle = brandingTheme
    ? {
        backgroundColor: brandingTheme.panelBg,
        borderColor: brandingTheme.panelBorder,
        color: brandingTheme.textColor
      }
    : undefined;

  return (
    <Alert variant={brandingTheme ? "default" : "danger"} style={panelStyle}>
      <TriangleAlertIcon
        style={brandingTheme ? { color: brandingTheme.textMutedColor } : undefined}
      />
      <AlertTitle style={brandingTheme ? { color: brandingTheme.textColor } : undefined}>
        {error || "您查找的密钥请求不存在或已过期。"}
      </AlertTitle>
    </Alert>
  );
};
