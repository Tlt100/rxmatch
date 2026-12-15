import "server-only";
import type { Exchange } from "../types";

export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly exchange?: Exchange,
  ) {
    super(message);
  }
}

export const stateExchangeError = (exchange: Exchange) =>
  new AppError(
    422,
    "state_exchange",
    "Your state runs its own marketplace, so live plan data isn't available here yet.",
    exchange,
  );
