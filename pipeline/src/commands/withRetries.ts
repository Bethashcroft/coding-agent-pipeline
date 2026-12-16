import { setTimeout } from "node:timers/promises";
import Anthropic from "@anthropic-ai/sdk";
import type { SendRequest } from "../agents/types.ts";

const busyStatuses = [429, 500, 502, 503, 529];
const mostTries = 4;
const firstWaitInSeconds = 5;
const longestWaitInSeconds = 60;

type Wait = (seconds: number) => Promise<void>;

const waitForReal: Wait = (seconds) => setTimeout(seconds * 1000);

export function withRetries(send: SendRequest, wait = waitForReal): SendRequest {
  return async (request) => {
    for (let failures = 1; ; failures += 1) {
      try {
        return await send(request);
      } catch (error) {
        if (!isBusy(error) || failures === mostTries) throw error;
        await wait(secondsToWait(error, failures));
      }
    }
  };
}

type BusyError = { status: number; headers: Headers | undefined };

function isBusy(error: unknown): error is BusyError {
  return error instanceof Anthropic.APIError && busyStatuses.includes(error.status);
}

function secondsToWait({ headers }: BusyError, failures: number): number {
  const asked = Number(headers?.get("retry-after"));
  const seconds = asked > 0 ? asked : firstWaitInSeconds * 2 ** (failures - 1);
  return Math.min(seconds, longestWaitInSeconds);
}
