import { Schema, model, Types } from "mongoose";

export interface ICustomer {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  shopName: string;
  phone: string;
  location?: string;
  mapLink?: string;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const customerSchema = new Schema<ICustomer>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    shopName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    location: { type: String, trim: true, default: "" },
    mapLink: { type: String, trim: true, default: "" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

customerSchema.index({ shopName: "text" });

export const Customer = model<ICustomer>("Customer", customerSchema);
