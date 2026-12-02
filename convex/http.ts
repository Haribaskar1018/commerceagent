import { httpRouter } from "convex/server";
import { auth } from "./auth";

const http = httpRouter();

// Adds the /api/auth/* routes that Convex Auth's client calls.
auth.addHttpRoutes(http);

export default http;
