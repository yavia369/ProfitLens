import { formatPercent, formatResult, showsLoss } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * A profit-type figure (profit, contribution, margin). Losses get a minus sign, red text and a spoken "loss";
 * profits stay in the normal text colour so red stands out. Formatting only: the value comes from the engine.
 */
export function ResultValue(
  props: { value: string | null; compact?: boolean; className?: string } & ({ percent: true; currency?: string } | { percent?: false; currency: string }),
) {
  const { value, className } = props;
  const text = props.percent ? formatPercent(value) : formatResult(value, props.currency, { compact: props.compact ?? false });
  const loss = showsLoss(text);
  return (
    <span className={cn(loss && "text-negative", className)}>
      {text}
      {loss ? <span className="sr-only"> (loss)</span> : null}
    </span>
  );
}
