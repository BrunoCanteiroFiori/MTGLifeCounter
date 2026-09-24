export interface SegmentOption<T extends string | number> {
  label: string;
  value: T;
}

export interface SegmentedControlProps<T extends string | number> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
}
