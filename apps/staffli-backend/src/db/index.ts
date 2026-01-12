import { drizzle } from "drizzle-orm/neon-serverless"
import ws from "ws"
import * as ordersSchema from "./schema/orders"
import * as orderLinesSchema from "./schema/order_lines"
import * as imagesSchema from "./schema/images"
import * as shippingAddressSchema from "./schema/shipping_address"
import * as paymentSchema from "./schema/payment"
import * as preferences from "./schema/preferences"
import * as previews from "./schema/previews"
import * as b2b from "./schema/b2b"

const schema = {
  ...ordersSchema,
  ...ordersSchema,
  ...orderLinesSchema,
  ...imagesSchema,
  ...shippingAddressSchema,
  ...paymentSchema,
  ...preferences,
  ...previews,
  ...b2b,
}

export const database = (databaseUrl: string) =>
  drizzle({
    connection: databaseUrl,
    schema,
    // This converts column names to snake_case when you don't specify column names in your table definitions
    casing: "snake_case",
    ws: ws
  })

export type DatabaseClient = ReturnType<typeof database>
