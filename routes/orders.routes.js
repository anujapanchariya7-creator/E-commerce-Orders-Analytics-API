import express from "express";
import { readDB, writeDB } from "../utils/db.js";

const router = express.Router();

/* =========================
   1️⃣ CREATE ORDER
   POST /orders
========================= */
router.post("/", (req, res) => {
  const { productId, quantity } = req.body;
  const db = readDB();

  const product = db.products.find(p => p.id === productId);
  if (!product) {
    return res.status(404).json({ message: "Product not found" });
  }

  if (product.stock === 0 || quantity > product.stock) {
    return res.status(400).json({ message: "Insufficient stock" });
  }

  const totalAmount = product.price * quantity;

  const newOrder = {
    id: db.orders.length + 1,
    productId,
    quantity,
    totalAmount,
    status: "placed",
    createdAt: new Date().toISOString().split("T")[0]
  };

  product.stock -= quantity;
  db.orders.push(newOrder);
  writeDB(db);

  res.status(201).json(newOrder);
});

/* =========================
   2️⃣ GET ALL ORDERS
   GET /orders
========================= */
router.get("/", (req, res) => {
  const db = readDB();
  res.status(200).json(db.orders);
});

/* =========================
   3️⃣ CANCEL ORDER (SOFT DELETE)
   DELETE /orders/:orderId
========================= */
router.delete("/:orderId", (req, res) => {
  const db = readDB();
  const orderId = Number(req.params.orderId);

  const order = db.orders.find(o => o.id === orderId);
  if (!order) {
    return res.status(404).json({ message: "Order not found" });
  }

  if (order.status === "cancelled") {
    return res.status(400).json({ message: "Order already cancelled" });
  }

  if (order.status === "delivered") {
    return res
      .status(400)
      .json({ message: "Delivered orders cannot be cancelled" });
  }

  const today = new Date().toISOString().split("T")[0];
  if (order.createdAt !== today) {
    return res
      .status(400)
      .json({ message: "Cancellation allowed only on same day" });
  }

  const product = db.products.find(p => p.id === order.productId);
  product.stock += order.quantity;

  order.status = "cancelled";
  writeDB(db);

  res.status(200).json({ message: "Order cancelled successfully" });
});

/* =========================
   4️⃣ CHANGE ORDER STATUS
   PATCH /orders/change-status/:orderId
========================= */
router.patch("/change-status/:orderId", (req, res) => {
  const { status } = req.body;
  const db = readDB();
  const orderId = Number(req.params.orderId);

  const order = db.orders.find(o => o.id === orderId);
  if (!order) {
    return res.status(404).json({ message: "Order not found" });
  }

  if (order.status === "cancelled" || order.status === "delivered") {
    return res.status(400).json({ message: "Status change not allowed" });
  }

  const validFlow = {
    placed: "shipped",
    shipped: "delivered"
  };

  if (validFlow[order.status] !== status) {
    return res.status(400).json({ message: "Invalid status flow" });
  }

  order.status = status;
  writeDB(db);

  res.status(200).json(order);
});

export default router;
