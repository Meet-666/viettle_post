import express from "express";
import authRouter from "./auth/auth.router";
import orderRouter from "./order/order.router";

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());
app.use("/api/auth", authRouter);
app.use("/api/order", orderRouter);

app.get("/", (_req, res) => {
  res.json({ message: "TypeScript Node server is running" });
});

app.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
});
