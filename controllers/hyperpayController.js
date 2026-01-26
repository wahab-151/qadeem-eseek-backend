// File: controllers/hyperpayController.js

import { sendResponse } from "../utils/helper.js";
import Order from "../models/orderModel.js";
import User from "../models/userModel.js";
import Cart from "../models/cartModel.js";
import CustomerOrder from "../models/customerOrderModel.js";
import { Transaction } from "../models/transactionsModel.js";
import { sendMail, buildEmailTemplate } from "../utils/mailer.js";
import {
  createCheckout,
  getPaymentStatus,
  isPaymentSuccessful,
  isPaymentPending,
  refundPayment,
} from "../lib/hyperpay.js";

// Default currency - change based on your region
const DEFAULT_CURRENCY = process.env.HYPERPAY_CURRENCY || "SAR";

/**
 * Initialize HyperPay Checkout
 * POST /api/hyperpay/checkout
 */
export const initializeCheckout = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const { cartId, shippingMethod, shippingAddress, billingAddress, discount = 0 } = req.body;

    if (!userId) {
      return sendResponse(res, 400, "User ID is required");
    }

    if (!cartId || !shippingAddress || !billingAddress || !shippingMethod) {
      return sendResponse(res, 400, "All fields are required.");
    }

    // Get user
    const user = await User.findById(userId);
    if (!user) {
      return sendResponse(res, 404, "User not found.");
    }

    // Get cart
    const cart = await Cart.findOne({
      _id: cartId,
      userId: userId,
    }).populate("items.productId", "pricing name");

    if (!cart || !cart.items || cart.items.length === 0) {
      return sendResponse(res, 404, "Cart not found or is empty.");
    }

    // Calculate totals
    const roleMapping = {
      wholesale: "Wholesale",
      retailer: "Retailer",
      chainstore: "ChainStore",
      franchise: "Franchise",
    };
    const pricingKey = roleMapping[user.role?.toLowerCase()] || "Franchise";

    let subtotal = 0;
    const orderItems = [];

    for (const item of cart.items) {
      const itemPrice = item.productId.pricing[pricingKey]?.price || 0;
      const itemTotal = itemPrice * item.quantity;
      orderItems.push({
        product: item.productId._id,
        quantity: item.quantity,
        price: itemPrice,
      });
      subtotal += itemTotal;
    }

    // Calculate shipping
    let shippingFee = 0;
    const amountBeforeShipping = subtotal - discount;

    if (shippingMethod?.toLowerCase() === "ground") {
      if (amountBeforeShipping < 51) shippingFee = 10;
      else if (amountBeforeShipping < 251) shippingFee = 20;
      else if (amountBeforeShipping < 500) shippingFee = 30;
      else shippingFee = 0;
    } else if (shippingMethod?.toLowerCase() === "overnight") {
      if (amountBeforeShipping < 51) shippingFee = 15;
      else if (amountBeforeShipping < 251) shippingFee = 25;
      else if (amountBeforeShipping < 600) shippingFee = 35;
      else if (amountBeforeShipping < 800) shippingFee = 49;
      else shippingFee = 30;
    } else {
      return sendResponse(res, 400, "Invalid shipping method.");
    }

    const totalAmount = amountBeforeShipping + shippingFee;

    // Create HyperPay checkout
    const checkoutResponse = await createCheckout(
      totalAmount,
      DEFAULT_CURRENCY,
      "DB", // Debit (direct payment)
      {
        email: user.email,
        givenName: user.firstName,
        surname: user.lastName || "",
        phone: user.phone || "",
        merchantCustomerId: user._id.toString(),
      },
      {
        street1: billingAddress.street || billingAddress.address,
        city: billingAddress.city,
        state: billingAddress.state || "",
        country: billingAddress.country || "SA",
        postcode: billingAddress.postalCode || billingAddress.zipCode || "",
      }
    );

    if (!checkoutResponse.id) {
      return sendResponse(res, 400, "Failed to create payment checkout.");
    }

    // Create pending order
    const order = await Order.create({
      user: userId,
      cart: cartId,
      items: orderItems,
      billingAddress,
      shippingAddress,
      shippingMethod,
      amount: totalAmount,
      shippingFee,
      discount,
      status: "Pending",
      paid: "Unpaid",
      paymentMethod: "hyperpay",
      hyperpayCheckoutId: checkoutResponse.id,
    });

    return sendResponse(res, 200, "Checkout initialized successfully", {
      checkoutId: checkoutResponse.id,
      orderId: order._id,
      amount: totalAmount,
      currency: DEFAULT_CURRENCY,
      // Frontend uses this to render HyperPay payment widget
      scriptUrl: process.env.HYPERPAY_MODE === "live"
        ? `https://eu-prod.oppwa.com/v1/paymentWidgets.js?checkoutId=${checkoutResponse.id}`
        : `https://eu-test.oppwa.com/v1/paymentWidgets.js?checkoutId=${checkoutResponse.id}`,
    });
  } catch (error) {
    console.error("HyperPay Checkout Error:", error);
    return sendResponse(res, 500, "Failed to initialize payment.");
  }
};

/**
 * Verify Payment Status (called after redirect from HyperPay)
 * GET /api/hyperpay/verify/:orderId
 */
export const verifyPayment = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { resourcePath } = req.query; // HyperPay sends this after redirect

    const order = await Order.findById(orderId).populate("user");
    if (!order) {
      return sendResponse(res, 404, "Order not found.");
    }

    if (!order.hyperpayCheckoutId) {
      return sendResponse(res, 400, "No HyperPay checkout associated with this order.");
    }

    // Get payment status from HyperPay
    const paymentStatus = await getPaymentStatus(order.hyperpayCheckoutId);

    if (isPaymentSuccessful(paymentStatus.result?.code)) {
      // Payment successful
      order.paid = "Paid";
      order.status = "Processing";
      order.hyperpayPaymentId = paymentStatus.id;
      order.hyperpayTransactionId = paymentStatus.ndc;
      await order.save();

      // Deactivate cart
      await Cart.findByIdAndUpdate(order.cart, { isActive: false });

      // Create transaction record
      await Transaction.create({
        user: order.user._id,
        order: order._id,
        amount: order.amount,
        type: "payment",
        status: "completed",
        paymentMethod: "hyperpay",
        transactionId: paymentStatus.id,
      });

      // Log customer order
      await CustomerOrder.create({
        user: order.user._id,
        amount: order.amount,
        orderId: order._id,
        items: order.items,
        paymentMethod: "hyperpay",
        shippingAddress: order.shippingAddress,
        billingAddress: order.billingAddress,
        discount: order.discount,
      });

      // Send confirmation email
      await sendMail({
        to: order.user.email,
        subject: "✅ Payment Confirmed - Order Received",
        html: buildEmailTemplate({
          subject: "Payment Confirmed",
          title: "Thank you for your order!",
          subtitle: "Your payment has been processed successfully",
          contentHtml: `
            <p>Hi ${order.user.firstName},</p>
            <p>Your payment of <strong>${order.amount} ${DEFAULT_CURRENCY}</strong> has been confirmed.</p>
            <p><strong>Order ID:</strong> ${order._id}</p>
            <p>We will process your order shortly.</p>
          `,
        }),
      });

      // Notify admin
      await sendMail({
        to: process.env.ADMIN_EMAIL || "admin@example.com",
        subject: "🛒 New Paid Order - HyperPay",
        html: buildEmailTemplate({
          subject: "New Paid Order",
          title: "New Order Payment Received",
          subtitle: "Via HyperPay",
          contentHtml: `
            <p>A new paid order has been received.</p>
            <p><strong>Order ID:</strong> ${order._id}</p>
            <p><strong>Customer:</strong> ${order.user.firstName} ${order.user.lastName || ""}</p>
            <p><strong>Amount:</strong> ${order.amount} ${DEFAULT_CURRENCY}</p>
            <p><strong>Payment ID:</strong> ${paymentStatus.id}</p>
          `,
        }),
      });

      return sendResponse(res, 200, "Payment verified successfully", {
        status: "success",
        order: order,
      });
    } else if (isPaymentPending(paymentStatus.result?.code)) {
      // Payment pending
      order.paid = "Pending";
      await order.save();

      return sendResponse(res, 200, "Payment is pending", {
        status: "pending",
        message: paymentStatus.result?.description,
      });
    } else {
      // Payment failed
      order.paid = "Failed";
      order.status = "Cancelled";
      await order.save();

      return sendResponse(res, 400, "Payment failed", {
        status: "failed",
        message: paymentStatus.result?.description,
        code: paymentStatus.result?.code,
      });
    }
  } catch (error) {
    console.error("HyperPay Verify Error:", error);
    return sendResponse(res, 500, "Failed to verify payment.");
  }
};

/**
 * Process Refund
 * POST /api/hyperpay/refund/:orderId
 */
export const processRefund = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { amount, reason } = req.body;

    const order = await Order.findById(orderId).populate("user");
    if (!order) {
      return sendResponse(res, 404, "Order not found.");
    }

    if (!order.hyperpayPaymentId) {
      return sendResponse(res, 400, "No HyperPay payment found for this order.");
    }

    if (order.paid !== "Paid") {
      return sendResponse(res, 400, "Cannot refund unpaid order.");
    }

    const refundAmount = amount || order.amount;

    const refundResponse = await refundPayment(
      order.hyperpayPaymentId,
      refundAmount,
      DEFAULT_CURRENCY
    );

    if (isPaymentSuccessful(refundResponse.result?.code)) {
      order.paid = refundAmount >= order.amount ? "Refunded" : "Partial Refund";
      order.refundedAmount = (order.refundedAmount || 0) + refundAmount;
      await order.save();

      // Create refund transaction
      await Transaction.create({
        user: order.user._id,
        order: order._id,
        amount: refundAmount,
        type: "refund",
        status: "completed",
        paymentMethod: "hyperpay",
        transactionId: refundResponse.id,
        notes: reason,
      });

      // Notify customer
      await sendMail({
        to: order.user.email,
        subject: "💸 Refund Processed",
        html: buildEmailTemplate({
          subject: "Refund Processed",
          title: "Your refund has been processed",
          subtitle: "",
          contentHtml: `
            <p>Hi ${order.user.firstName},</p>
            <p>A refund of <strong>${refundAmount} ${DEFAULT_CURRENCY}</strong> has been processed for your order.</p>
            <p><strong>Order ID:</strong> ${order._id}</p>
            <p>Please allow 5-10 business days for the refund to appear in your account.</p>
          `,
        }),
      });

      return sendResponse(res, 200, "Refund processed successfully", {
        refundId: refundResponse.id,
        refundedAmount: refundAmount,
      });
    } else {
      return sendResponse(res, 400, "Refund failed", {
        message: refundResponse.result?.description,
        code: refundResponse.result?.code,
      });
    }
  } catch (error) {
    console.error("HyperPay Refund Error:", error);
    return sendResponse(res, 500, "Failed to process refund.");
  }
};

/**
 * Get Payment Status
 * GET /api/hyperpay/status/:orderId
 */
export const getOrderPaymentStatus = async (req, res) => {
  try {
    const { orderId } = req.params;

    const order = await Order.findById(orderId);
    if (!order) {
      return sendResponse(res, 404, "Order not found.");
    }

    if (!order.hyperpayCheckoutId) {
      return sendResponse(res, 400, "No HyperPay checkout found.");
    }

    const status = await getPaymentStatus(order.hyperpayCheckoutId);

    return sendResponse(res, 200, "Payment status retrieved", {
      orderId: order._id,
      paymentStatus: order.paid,
      hyperpayStatus: status.result,
    });
  } catch (error) {
    console.error("HyperPay Status Error:", error);
    return sendResponse(res, 500, "Failed to get payment status.");
  }
};

export default {
  initializeCheckout,
  verifyPayment,
  processRefund,
  getOrderPaymentStatus,
};
