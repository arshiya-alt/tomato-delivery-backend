
import OpenAI from "openai";
import { AppError } from "../../middleware/error.middleware";
import { supportRepository } from "./support.repository";

const apiKey = process.env.OPENAI_API_KEY;

if (!apiKey) {
  throw new Error("OPENAI_API_KEY is missing from environment variables");
}

const openai = new OpenAI({ apiKey });
const model = process.env.OPENAI_MODEL || "gpt-6.3-astra";

export const supportService = {
  async ask(
    customerId: string,
    orderId: string,
    question: string
  ) {
    // Verify order ownership before allowing AI access
    const order = await supportRepository.findCustomerOrder(
      orderId,
      customerId
    );

    if (!order) {
      throw new AppError(404, "ORDER_NOT_FOUND", "Order not found");
    }

    // Tools the AI is allowed to request
    const tools: OpenAI.Responses.Tool[] = [
      {
        type: "function",
        name: "get_order_status",
        description: "Retrieve verified order status and restaurant information.",
        parameters: {
          type: "object",
          properties: {},
          required: [],
          additionalProperties: false,
        },
        strict: true,
      },
      {
        type: "function",
        name: "get_payment_status",
        description: "Retrieve verified payment information for this order.",
        parameters: {
          type: "object",
          properties: {},
          required: [],
          additionalProperties: false,
        },
        strict: true,
      },
      {
        type: "function",
        name: "get_rider_status",
        description: "Retrieve rider assignment and operational status.",
        parameters: {
          type: "object",
          properties: {},
          required: [],
          additionalProperties: false,
        },
        strict: true,
      },
      {
        type: "function",
        name: "get_rider_location",
        description: "Get the latest GPS location of the rider assigned to this customer's order.",
        parameters: {
          type: "object",
          properties: {},
          required: [],
          additionalProperties: false,
        },
        strict: true,
      },
    ];

    // Ask OpenAI which tools are needed
    let response = await openai.responses.create({
      model,
      instructions: `
You are Tomato's customer support assistant.

Answer using verified backend tool results only.

Available information:
- Order status
- Payment status
- Restaurant name
- Rider assignment and operational status
- Latest rider GPS location and online status

Rules:
- Never invent delivery times or delay reasons.
- If a rider is not assigned, explain that clearly.
- If payment information is unavailable, say so.
- Classify delays as RESTAURANT_DELAY, RIDER_DELAY,
  PAYMENT_DELAY, SYSTEM_DELAY or UNKNOWN only when
  verified evidence supports that classification.
- Rider availability alone does not prove a delivery delay.
- Use rider GPS information only when it is available.
- If the rider is offline or location is unavailable,
  do not claim to know their current location.
- Never expose internal database information.
- Use simple language.

The authenticated customer's order ID is:
${orderId}
      `,
      input: question,
      tools,
    });

    // Execute requested backend tools
    for (let iteration = 0; iteration < 5; iteration++) {
      const toolCalls = response.output.filter(
        (item) => item.type === "function_call"
      );

      if (toolCalls.length === 0) {
        break;
      }

      const toolOutputs: OpenAI.Responses.ResponseInputItem[] = [];

      for (const call of toolCalls) {
        let result: unknown;

        switch (call.name) {
          case "get_order_status":
            result = {
              id: order.id,
              status: order.status,
              paymentStatus: order.payment_status,
              total: order.total,
              restaurant: order.restaurant_name,
              createdAt: order.created_at,
              updatedAt: order.updated_at,
            };
            break;

          case "get_payment_status":
            result = await supportRepository.findOrderPayment(
              orderId,
              customerId
            );
            break;

          case "get_rider_status":
            result = await supportRepository.findOrderRider(
              orderId,
              customerId
            );
            break;

          case "get_rider_location": {
            const rider = await supportRepository.findOrderRider(
              orderId,
              customerId
            );

            result = rider
              ? await supportRepository.findRiderLocation(rider.id)
              : {
                  available: false,
                  message: "No rider is assigned to this order yet.",
                };

            break;
          }

          default:
            result = { error: "Unknown tool" };
        }

        toolOutputs.push({
          type: "function_call_output",
          call_id: call.call_id,
          output: JSON.stringify(result),
        });
      }

      response = await openai.responses.create({
        model,
        instructions:
          "Use the backend tool results to answer the customer. Never invent information.",
        previous_response_id: response.id,
        input: toolOutputs,
        tools,
      });
    }

    return {
      orderId,
      answer:
        response.output_text ||
        "I could not generate an answer. Please try again.",
      orderStatus: order.status,
    };
  },
};

