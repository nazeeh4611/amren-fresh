import { z } from "zod";

// Optional shop location: free-text area/address plus an optional map link
// (e.g. a Google Maps share link). Empty string clears the value.
const location = z.string().trim().max(300, "Location is too long").optional();
const mapLink = z
  .string()
  .trim()
  .max(1000, "Map link is too long")
  .refine((v) => v === "" || /^https?:\/\//i.test(v), "Map link must start with http:// or https://")
  .optional();

export const createCustomerSchema = z.object({
  shopName: z.string().trim().min(1, "Shop name is required"),
  phone: z.string().trim().min(1, "Phone number is required"),
  shopId: z.string().trim().min(1, "Shop ID is required").toUpperCase(),
  pin: z.string().trim().min(4, "PIN must be at least 4 digits").max(8, "PIN is too long"),
  location,
  mapLink,
});

export const updateCustomerSchema = z.object({
  shopName: z.string().trim().min(1).optional(),
  phone: z.string().trim().min(1).optional(),
  isActive: z.boolean().optional(),
  pin: z.string().trim().min(4).max(8).optional(),
  location,
  mapLink,
});
