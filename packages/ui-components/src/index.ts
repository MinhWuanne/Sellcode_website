export interface StatusLampProps { label: string; state: "off" | "selected" | "required"; owned?: boolean; }
export const statusLabels: Record<StatusLampProps["state"], string> = {
  off: "Chưa kích hoạt", selected: "Đã chọn", required: "Được yêu cầu bởi chức năng khác"
};
