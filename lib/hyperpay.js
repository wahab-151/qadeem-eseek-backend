import dotenv from "dotenv";
dotenv.config();

import axios from "axios";

// HyperPay Configuration
const HYPERPAY_BASE_URL = process.env.HYPERPAY_MODE === "live"
  ? "https://eu-prod.oppwa.com"
  : "https://eu-test.oppwa.com";

const HYPERPAY_ENTITY_ID = process.env.HYPERPAY_ENTITY_ID;
const HYPERPAY_ACCESS_TOKEN = process.env.HYPERPAY_ACCESS_TOKEN;

/**
 * Create a checkout/payment session
 * @param {number} amount - Amount in decimal (e.g., 100.50)
 * @param {string} currency - Currency code (e.g., "SAR", "USD", "AED")
 * @param {string} paymentType - "DB" (debit), "PA" (pre-authorization), "CD" (credit)
 * @param {object} customer - Customer details
 * @param {object} billing - Billing address
 * @returns {Promise<object>} - Checkout response with checkout ID
 */
export const createCheckout = async (amount, currency, paymentType = "DB", customer = {}, billing = {}) => {
  try {
    const params = new URLSearchParams();
    params.append("entityId", HYPERPAY_ENTITY_ID);
    params.append("amount", amount.toFixed(2));
    params.append("currency", currency);
    params.append("paymentType", paymentType);
    
    // Customer details (optional but recommended)
    if (customer.email) params.append("customer.email", customer.email);
    if (customer.givenName) params.append("customer.givenName", customer.givenName);
    if (customer.surname) params.append("customer.surname", customer.surname);
    if (customer.phone) params.append("customer.phone", customer.phone);
    if (customer.merchantCustomerId) params.append("merchantCustomerId", customer.merchantCustomerId);
    
    // Billing address (optional)
    if (billing.street1) params.append("billing.street1", billing.street1);
    if (billing.city) params.append("billing.city", billing.city);
    if (billing.state) params.append("billing.state", billing.state);
    if (billing.country) params.append("billing.country", billing.country);
    if (billing.postcode) params.append("billing.postcode", billing.postcode);

    const response = await axios.post(
      `${HYPERPAY_BASE_URL}/v1/checkouts`,
      params,
      {
        headers: {
          Authorization: `Bearer ${HYPERPAY_ACCESS_TOKEN}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
      }
    );

    return response.data;
  } catch (error) {
    console.error("HyperPay Checkout Error:", error.response?.data || error.message);
    throw error;
  }
};

/**
 * Get payment status by checkout ID
 * @param {string} checkoutId - The checkout ID from createCheckout
 * @returns {Promise<object>} - Payment status response
 */
export const getPaymentStatus = async (checkoutId) => {
  try {
    const response = await axios.get(
      `${HYPERPAY_BASE_URL}/v1/checkouts/${checkoutId}/payment?entityId=${HYPERPAY_ENTITY_ID}`,
      {
        headers: {
          Authorization: `Bearer ${HYPERPAY_ACCESS_TOKEN}`,
        },
      }
    );

    return response.data;
  } catch (error) {
    console.error("HyperPay Status Error:", error.response?.data || error.message);
    throw error;
  }
};

/**
 * Check if payment was successful
 * @param {string} resultCode - Result code from HyperPay
 * @returns {boolean}
 */
export const isPaymentSuccessful = (resultCode) => {
  // Success codes pattern
  const successPattern = /^(000\.000\.|000\.100\.1|000\.[36]|000\.400\.0[^3]|000\.400\.100)/;
  return successPattern.test(resultCode);
};

/**
 * Check if payment is pending
 * @param {string} resultCode - Result code from HyperPay
 * @returns {boolean}
 */
export const isPaymentPending = (resultCode) => {
  const pendingPattern = /^(000\.200|800\.400\.5|100\.400\.500)/;
  return pendingPattern.test(resultCode);
};

/**
 * Refund a payment
 * @param {string} paymentId - Original payment ID
 * @param {number} amount - Amount to refund
 * @param {string} currency - Currency code
 * @returns {Promise<object>}
 */
export const refundPayment = async (paymentId, amount, currency) => {
  try {
    const params = new URLSearchParams();
    params.append("entityId", HYPERPAY_ENTITY_ID);
    params.append("amount", amount.toFixed(2));
    params.append("currency", currency);
    params.append("paymentType", "RF"); // Refund

    const response = await axios.post(
      `${HYPERPAY_BASE_URL}/v1/payments/${paymentId}`,
      params,
      {
        headers: {
          Authorization: `Bearer ${HYPERPAY_ACCESS_TOKEN}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
      }
    );

    return response.data;
  } catch (error) {
    console.error("HyperPay Refund Error:", error.response?.data || error.message);
    throw error;
  }
};

/**
 * Capture a pre-authorized payment
 * @param {string} paymentId - Pre-auth payment ID
 * @param {number} amount - Amount to capture
 * @param {string} currency - Currency code
 * @returns {Promise<object>}
 */
export const capturePayment = async (paymentId, amount, currency) => {
  try {
    const params = new URLSearchParams();
    params.append("entityId", HYPERPAY_ENTITY_ID);
    params.append("amount", amount.toFixed(2));
    params.append("currency", currency);
    params.append("paymentType", "CP"); // Capture

    const response = await axios.post(
      `${HYPERPAY_BASE_URL}/v1/payments/${paymentId}`,
      params,
      {
        headers: {
          Authorization: `Bearer ${HYPERPAY_ACCESS_TOKEN}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
      }
    );

    return response.data;
  } catch (error) {
    console.error("HyperPay Capture Error:", error.response?.data || error.message);
    throw error;
  }
};

/**
 * Void/reverse a payment
 * @param {string} paymentId - Payment ID to void
 * @returns {Promise<object>}
 */
export const voidPayment = async (paymentId) => {
  try {
    const params = new URLSearchParams();
    params.append("entityId", HYPERPAY_ENTITY_ID);
    params.append("paymentType", "RV"); // Reversal

    const response = await axios.post(
      `${HYPERPAY_BASE_URL}/v1/payments/${paymentId}`,
      params,
      {
        headers: {
          Authorization: `Bearer ${HYPERPAY_ACCESS_TOKEN}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
      }
    );

    return response.data;
  } catch (error) {
    console.error("HyperPay Void Error:", error.response?.data || error.message);
    throw error;
  }
};

export default {
  createCheckout,
  getPaymentStatus,
  isPaymentSuccessful,
  isPaymentPending,
  refundPayment,
  capturePayment,
  voidPayment,
};
