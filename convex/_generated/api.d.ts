/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as agent_flipkart from "../agent/flipkart.js";
import type * as agent_llm from "../agent/llm.js";
import type * as agent_research from "../agent/research.js";
import type * as agent_run from "../agent/run.js";
import type * as chat from "../chat.js";
import type * as contexts from "../contexts.js";
import type * as conversations from "../conversations.js";
import type * as dashboard from "../dashboard.js";
import type * as lib_auth from "../lib/auth.js";
import type * as retailers from "../retailers.js";
import type * as runs from "../runs.js";
import type * as shares from "../shares.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  "agent/flipkart": typeof agent_flipkart;
  "agent/llm": typeof agent_llm;
  "agent/research": typeof agent_research;
  "agent/run": typeof agent_run;
  chat: typeof chat;
  contexts: typeof contexts;
  conversations: typeof conversations;
  dashboard: typeof dashboard;
  "lib/auth": typeof lib_auth;
  retailers: typeof retailers;
  runs: typeof runs;
  shares: typeof shares;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
