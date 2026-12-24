import { Button, Stack, type CanopButtonVariant } from "@canop/ui";
import { useFocusOnMount } from "../hooks/useFocusOnMount";

export interface AccountActionTriggerProps {
  label: string;
  variant: CanopButtonVariant;
  focusOnMount: boolean;
  onClick: () => void;
}

export function AccountActionTrigger({
  label,
  variant,
  focusOnMount,
  onClick,
}: AccountActionTriggerProps) {
  const ref = useFocusOnMount<HTMLElement>(focusOnMount, "button");

  return (
    <Stack ref={ref}>
      <Button variant={variant} onClick={onClick}>
        {label}
      </Button>
    </Stack>
  );
}
