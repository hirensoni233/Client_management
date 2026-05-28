export type AppRole = "admin" | "staff";

export type ClientCategory = "Individual" | "Firm" | "Company";

export type VaultType = "IT" | "AIS" | "OTHER";

export type WorkStatusType =
  | "Not Started"
  | "Documents Pending"
  | "In Progress"
  | "Ready for Review"
  | "Filed"
  | "On Hold"
  | "Not Applicable";

export interface UserProfile {
  id: number;
  auth_user_id: string;
  email: string;
  name: string;
  role: AppRole;
  active: boolean;
  created_at: string;
}

export interface Client {
  id: number;
  name: string;
  pan: string;
  dob: string | null;
  mobile: string | null;
  email: string | null;
  address: string | null;
  category: ClientCategory;
  assigned_staff_id: number | null;
  active: boolean;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface VaultCredential {
  id: number;
  client_id: number;
  type: VaultType;
  label: string | null;
  username_encrypted: string | null;
  password_encrypted: string | null;
  iv: string;
  auth_tag: string;
  created_by: number | null;
  updated_at: string;
}

export interface ItrFile {
  id: number;
  client_id: number;
  ay: string;
  file_name: string;
  file_type: string;
  size_bytes: number;
  storage_path: string;
  uploaded_by: number | null;
  created_at: string;
}

export interface WorkStatus {
  id: number;
  client_id: number;
  ay: string;
  status: WorkStatusType;
  remarks: string | null;
  updated_by: number | null;
  updated_at: string;
}

export interface AuditLog {
  id: number;
  user_id: number | null;
  action: string;
  client_id: number | null;
  metadata: Record<string, unknown>;
  ip: string | null;
  created_at: string;
}

export interface NotificationItem {
  id: number;
  user_id: number;
  title: string;
  description: string | null;
  read: boolean;
  created_at: string;
}

export interface SystemSettings {
  id: number;
  firm_name: string;
  logo_url: string | null;
  financial_year_start_month: number;
  allow_staff_all_clients: boolean;
  enforce_mfa: boolean;
}

export interface PaymentRecord {
  id: number;
  client_id: number;
  ay: string;
  amount_due: number;
  amount_received: number;
  payment_received: boolean;
  status: "Pending" | "Received";
  remarks: string | null;
  is_manual: boolean;
  created_by: number | null;
  updated_by: number | null;
  created_at: string;
  updated_at: string;
}
