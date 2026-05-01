import { ordersStore } from "../store/orders.store";
import { vtpError } from "../utils/errors";
import { pushStatus, isTerminal } from "../webhook/webhookClient";
import { statusSimulator } from "../webhook/statusSimulator";

export type UpdateType = 1 | 2 | 3 | 4 | 5;

const ALLOWED_TYPES: UpdateType[] = [1, 2, 3, 4, 5];

export const handleUpdateOrder = async (rawBody: Record<string, unknown>) => {
  const typeRaw = rawBody.TYPE;
  const orderNumber = rawBody.ORDER_NUMBER ? String(rawBody.ORDER_NUMBER) : "";
  const note = typeof rawBody.NOTE === "string" ? rawBody.NOTE : "";

  const type = Number(typeRaw) as UpdateType;
  if (!ALLOWED_TYPES.includes(type)) {
    throw vtpError(10, "Invalid TYPE (allowed: 1, 2, 3, 4, 5)");
  }
  if (!orderNumber) {
    throw vtpError(7);
  }

  const order =
    ordersStore.find(orderNumber) || ordersStore.findByPartnerReference(orderNumber);
  if (!order) throw vtpError(7);

  switch (type) {
    case 1: {
      ordersStore.appendStatus(order.vtpOrderNumber, {
        code: order.status,
        at: new Date().toISOString(),
        note: note || "Approved",
      });
      return { message: "Duyệt đơn thành công" };
    }
    case 2: {
      await pushStatus(order.vtpOrderNumber, 515, { note: note || "Duyệt hoàn", isReturning: true });
      return { message: "Duyệt hoàn thành công" };
    }
    case 3: {
      await pushStatus(order.vtpOrderNumber, 500, { note: note || "Tiếp tục giao" });
      return { message: "Tiếp tục giao thành công" };
    }
    case 4: {
      if (order.status >= 200) {
        throw vtpError(20, "Order can only be cancelled while ORDER_STATUS < 200");
      }
      statusSimulator.cancel(order.vtpOrderNumber);
      const result = await pushStatus(order.vtpOrderNumber, 107, {
        note: note || "Đối tác yêu cầu hủy",
      });
      if (!result.ok) throw vtpError(8);
      return { message: "Hủy đơn hàng thành công" };
    }
    case 5: {
      if (order.status !== 107) {
        throw vtpError(20, "Order can only be deleted when ORDER_STATUS = 107");
      }
      ordersStore.remove(order.vtpOrderNumber);
      return { message: "Xóa đơn thành công" };
    }
    default:
      throw vtpError(10);
  }
};

export const finalStatuses = isTerminal;
