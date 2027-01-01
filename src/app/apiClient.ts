"use client";

import axios from "axios";
import { createApiClient } from "./clientRequests";

export const api = createApiClient(axios);
