import { AppSwitch } from "../ui/AppSwitch";

type Props = {
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
};

/** @deprecated AppSwitch ishlating — monochrome Minimal Premium switch. */
export function MorphToggle({ value, onChange, disabled }: Props) {
  return (
    <AppSwitch morph value={value} onValueChange={onChange} disabled={disabled} />
  );
}
