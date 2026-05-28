import { z } from "zod";

const emptyToNull = (value: unknown) => {
  if (typeof value === "string" && value.trim() === "") {
    return null;
  }
  return value;
};

export const panSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/, "PAN must match AAAAA9999A format");

export const clientSchema = z.object({
  name: z.string().trim().min(2),
  pan: panSchema,
  dob: z.string().optional().nullable(),
  mobile: z.preprocess(emptyToNull, z.string().trim().min(10).max(15).optional().nullable()),
  email: z.preprocess(emptyToNull, z.string().email().optional().nullable()),
  address: z.preprocess(emptyToNull, z.string().trim().max(400).optional().nullable()),
  category: z.enum(["Individual", "Firm", "Company"]),
  assigned_staff_id: z.coerce.number().int().positive().nullable().optional(),
  active: z.boolean().default(true),
});

export const vaultUpsertSchema = z.object({
  clientId: z.coerce.number().int().positive(),
  type: z.enum(["IT", "AIS", "OTHER"]),
  label: z.string().max(120).nullable().optional(),
  username: z.string().max(200).nullable().optional(),
  password: z.string().min(1),
});

export const workStatusSchema = z.object({
  clientId: z.coerce.number().int().positive(),
  ay: z.string().regex(/^\d{4}-\d{2}$/),
  status: z.enum([
    "Not Started",
    "Documents Pending",
    "In Progress",
    "Ready for Review",
    "Filed",
    "On Hold",
    "Not Applicable",
  ]),
  remarks: z.string().max(1000).nullable().optional(),
});

export const aySchema = z.string().regex(/^\d{4}-\d{2}$/);

export const staffSchema = z.object({
  name: z.string().trim().min(2),
  email: z.string().email(),
  role: z.enum(["admin", "staff"]),
  active: z.boolean(),
});

export const paymentSchema = z.object({
  clientId: z.coerce.number().int().positive(),
  ay: aySchema,
  amountDue: z.coerce.number().min(0),
  amountReceived: z.coerce.number().min(0).default(0),
  paymentReceived: z.boolean().default(false),
  remarks: z.preprocess(emptyToNull, z.string().max(1000).nullable().optional()),
  isManual: z.boolean().default(false),
});
