import { ChevronDownIcon, ChevronUpIcon } from "lucide-react";

import { Button, CardFooter } from "@app/components/v3";

export const CollapsedRowsFooter = ({
  onShowMore,
  onShowFewer
}: {
  onShowMore?: () => void;
  onShowFewer?: () => void;
}) => (
  <CardFooter className="justify-end">
    {onShowFewer && (
      <Button variant="ghost" size="xs" onClick={onShowFewer}>
        显示更少
        <ChevronUpIcon />
      </Button>
    )}
    {onShowMore && (
      <Button variant="ghost" size="xs" onClick={onShowMore}>
        显示更多
        <ChevronDownIcon />
      </Button>
    )}
  </CardFooter>
);
