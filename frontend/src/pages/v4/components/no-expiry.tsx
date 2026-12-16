import { Meta } from "@infisical/cipher/ui/text";
import { TooltipText } from "@infisical/cipher/ui/tooltip";

export const NoExpiry = () => (
  <TooltipText asChild content="永不过期">
    <Meta mono={false} role="img" aria-label="永不过期">
      —
    </Meta>
  </TooltipText>
);
