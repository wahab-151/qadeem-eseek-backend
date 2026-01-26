// File: routes/hyperpayRouter.js

import express from "express";
import {
  initializeCheckout,
  verifyPayment,
  processRefund,
  getOrderPaymentStatus,
} from "../controllers/hyperpayController.js";
import { authenticate, isAdmin } from "../middlewares/auth.js";

const router = express.Router();

// Initialize checkout (requires authentication)
router.post("/checkout", authenticate, initializeCheckout);

// Verify payment after redirect (requires authentication)
router.get("/verify/:orderId", authenticate, verifyPayment);

// Get payment status (requires authentication)
router.get("/status/:orderId", authenticate, getOrderPaymentStatus);

// Process refund (admin only)
router.post("/refund/:orderId", authenticate, isAdmin, processRefund);

export default router;
