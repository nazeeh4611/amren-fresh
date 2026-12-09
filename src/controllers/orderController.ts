import type { Request, Response } from "express";
import { asyncHandler } from "../middleware/errorHandler";
import { ok, ApiError } from "../utils/apiResponse";
import { Order, type IOrder } from "../models/Order";
import { Customer } from "../models/Customer";
import type { HydratedDocument } from "mongoose";
import { createOrder, updateOrderItems, markOrderCompleted } from "../services/orderService";
import { getPageParams } from "../utils/pagination";

export const listOrders = asyncHandler(async (req: Request, res: Response) => {
  const { status, search } = req.query as { status?: string; search?: string };
  const filter: Record<string, unknown> = {};

  if (req.user!.role === "CUSTOMER") {
    filter.customerId = req.user!.userId;
  } else if (search && search.trim()) {
    const s = search.trim();
    const asNumber = Number(s);
    filter.$or = [
      { shopNameSnapshot: { $regex: escapeRegex(s), $options: "i" } },
      ...(Number.isFinite(asNumber) ? [{ orderNumber: asNumber }] : []),
    ];
  }

  if (status === "NEW" || status === "COMPLETED") filter.status = status;

  const { limit, skip, page } = getPageParams(req);
  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Order.countDocuments(filter),
  ]);

  res.setHeader("X-Total-Count", String(total));
  res.setHeader("X-Page", String(page));
  res.setHeader("X-Has-More", String(skip + orders.length < total));
  if (req.user!.role === "ADMIN") return ok(res, await withShopLocations(orders));
  return ok(res, orders);
});

export const getOrderById = asyncHandler(async (req: Request, res: Response) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw new ApiError("Order not found.", 404);
  if (req.user!.role === "CUSTOMER" && order.customerId.toString() !== req.user!.userId) {
    throw new ApiError("You do not have permission to do this.", 403);
  }
  if (req.user!.role === "ADMIN") return ok(res, (await withShopLocations([order]))[0]);
  return ok(res, order);
});

export const postOrder = asyncHandler(async (req: Request, res: Response) => {
  const { idempotencyKey, items, notes } = req.body;
  const order = await createOrder(req.user!.userId, idempotencyKey, items, notes);
  return ok(res, order, 201);
});

export const patchOrder = asyncHandler(async (req: Request, res: Response) => {
  const { items, notes } = req.body;
  const order = await updateOrderItems(req.params.id, req.user!.userId, items, notes);
  return ok(res, order);
});

export const patchOrderStatus = asyncHandler(async (req: Request, res: Response) => {
  const order = await markOrderCompleted(req.params.id);
  return ok(res, order);
});

/**
 * Adds the shop's CURRENT location (from its customer profile) to orders for
 * the admin, so the delivery team can open the map straight from an order.
 * Looked up live rather than snapshotted, so a location added to a shop
 * later also shows on its older orders.
 */
export async function withShopLocations(orders: HydratedDocument<IOrder>[]) {
  if (orders.length === 0) return [];
  const userIds = [...new Set(orders.map((o) => o.customerId.toString()))];
  const customers = await Customer.find({ userId: { $in: userIds } })
    .select("userId location mapLink")
    .lean();
  const byUser = new Map(customers.map((c) => [c.userId.toString(), c]));
  return orders.map((o) => {
    const c = byUser.get(o.customerId.toString());
    return { ...o.toJSON(), shopLocation: c?.location ?? "", shopMapLink: c?.mapLink ?? "" };
  });
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
