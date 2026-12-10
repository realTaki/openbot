import { type DynamicRecord, isBoolean, isDynamicRecord, isString } from "../runtime-values";
import { TEAM_API_ROUTES } from "../team-api-routes";
import { decodeAgentCreateOperation } from "./agent-create-operation-v1";
import { isAgentCreateRoute } from "./current";
import {
  decodeTeamProtocolV1CurrentHttpRequest,
  decodeTeamProtocolV1CurrentHttpResponse,
  encodeTeamProtocolV1CurrentHttpRequest,
  encodeTeamProtocolV1CurrentHttpResponse,
} from "./v1-adapter";
import { TEAM_PROTOCOL_V3 } from "./v3";
import {
  decodeTeamProtocolV3CurrentHttpRequest,
  decodeTeamProtocolV3CurrentHttpResponse,
  encodeTeamProtocolV3CurrentHttpRequest,
  encodeTeamProtocolV3CurrentHttpResponse,
} from "./v3-adapter";
import { TEAM_PROTOCOL_V4 } from "./v4";
import {
  decodeTeamProtocolV4CurrentHttpRequest,
  decodeTeamProtocolV4CurrentHttpResponse,
  encodeTeamProtocolV4CurrentHttpRequest,
  encodeTeamProtocolV4CurrentHttpResponse,
} from "./v4-adapter";
import { TEAM_PROTOCOL_V5 } from "./v5";
import {
  decodeTeamProtocolV5CurrentHttpRequest,
  decodeTeamProtocolV5CurrentHttpResponse,
  encodeTeamProtocolV5CurrentHttpRequest,
  encodeTeamProtocolV5CurrentHttpResponse,
} from "./v5-adapter";
import { TEAM_PROTOCOL_V6 } from "./v6";
import {
  decodeTeamProtocolV6CurrentHttpRequest,
  decodeTeamProtocolV6CurrentHttpResponse,
  encodeTeamProtocolV6CurrentHttpRequest,
  encodeTeamProtocolV6CurrentHttpResponse,
} from "./v6-adapter";
import { TEAM_PROTOCOL_V7 } from "./v7";
import {
  decodeTeamProtocolV7CurrentHttpRequest,
  decodeTeamProtocolV7CurrentHttpResponse,
  encodeTeamProtocolV7CurrentHttpRequest,
  encodeTeamProtocolV7CurrentHttpResponse,
} from "./v7-adapter";
import { TEAM_PROTOCOL_V8 } from "./v8";
import {
  decodeTeamProtocolV8CurrentHttpRequest,
  decodeTeamProtocolV8CurrentHttpResponse,
  encodeTeamProtocolV8CurrentHttpRequest,
  encodeTeamProtocolV8CurrentHttpResponse,
} from "./v8-adapter";
import { decodeTeamProtocolSupportV9, TEAM_PROTOCOL_V9 } from "./v9";
import { decodeTeamProtocolSupportV10, TEAM_PROTOCOL_V10 } from "./v10";

export interface TeamHttpCodecOptions {
  preserveSemanticTags?: boolean;
  agentCreateModel?: boolean;
  agentDaybreak?: boolean;
  historyExtent?: boolean;
  uiBlocks?: boolean;
  subagents?: boolean;
  promptMultiSelect?: boolean;
  videoGeneration?: boolean;
  usageTertiary?: boolean;
  usageGroups?: boolean;
  usageReadFailed?: boolean;
  agentPendingRuntime?: boolean;
  memoryChanges?: boolean;
  queueHold?: boolean;
  queueHoldSignIn?: boolean;
  queueWelcome?: boolean;
}

type DecodedRequest =
  | ReturnType<typeof decodeTeamProtocolV1CurrentHttpRequest>
  | ReturnType<typeof decodeTeamProtocolV4CurrentHttpRequest>
  | ReturnType<typeof decodeTeamProtocolV5CurrentHttpRequest>
  | ReturnType<typeof decodeTeamProtocolV6CurrentHttpRequest>
  | ReturnType<typeof decodeTeamProtocolV7CurrentHttpRequest>
  | ReturnType<typeof decodeTeamProtocolV8CurrentHttpRequest>;
type DecodedResponse =
  | ReturnType<typeof decodeTeamProtocolV1CurrentHttpResponse>
  | ReturnType<typeof decodeTeamProtocolV4CurrentHttpResponse>
  | ReturnType<typeof decodeTeamProtocolV5CurrentHttpResponse>
  | ReturnType<typeof decodeTeamProtocolV6CurrentHttpResponse>
  | ReturnType<typeof decodeTeamProtocolV7CurrentHttpResponse>
  | ReturnType<typeof decodeTeamProtocolV8CurrentHttpResponse>;

export interface TeamHttpCodec {
  encodeRequest(method: string, path: string, value: unknown, options: TeamHttpCodecOptions): string;
  decodeRequest(method: string, path: string, value: unknown, options: TeamHttpCodecOptions): DecodedRequest;
  encodeResponse(method: string, path: string, status: number, value: unknown, options: TeamHttpCodecOptions): string;
  decodeResponse(method: string, path: string, status: number, value: unknown): DecodedResponse;
}

const V1_CODEC: TeamHttpCodec = {
  encodeRequest: encodeTeamProtocolV1CurrentHttpRequest,
  decodeRequest: (method, path, value) => decodeTeamProtocolV1CurrentHttpRequest(method, path, value),
  encodeResponse: encodeTeamProtocolV1CurrentHttpResponse,
  decodeResponse: decodeTeamProtocolV1CurrentHttpResponse,
};

const V3_CODEC: TeamHttpCodec = {
  encodeRequest: encodeTeamProtocolV3CurrentHttpRequest,
  decodeRequest: decodeTeamProtocolV3CurrentHttpRequest,
  encodeResponse: encodeTeamProtocolV3CurrentHttpResponse,
  decodeResponse: decodeTeamProtocolV3CurrentHttpResponse,
};

const V4_CODEC: TeamHttpCodec = {
  encodeRequest: encodeTeamProtocolV4CurrentHttpRequest,
  decodeRequest: decodeTeamProtocolV4CurrentHttpRequest,
  encodeResponse: encodeTeamProtocolV4CurrentHttpResponse,
  decodeResponse: decodeTeamProtocolV4CurrentHttpResponse,
};

const V5_CODEC: TeamHttpCodec = {
  encodeRequest: encodeTeamProtocolV5CurrentHttpRequest,
  decodeRequest: decodeTeamProtocolV5CurrentHttpRequest,
  encodeResponse: encodeTeamProtocolV5CurrentHttpResponse,
  decodeResponse: decodeTeamProtocolV5CurrentHttpResponse,
};

const V7_CODEC: TeamHttpCodec = {
  encodeRequest: encodeTeamProtocolV7CurrentHttpRequest,
  decodeRequest: decodeTeamProtocolV7CurrentHttpRequest,
  encodeResponse: encodeTeamProtocolV7CurrentHttpResponse,
  decodeResponse: decodeTeamProtocolV7CurrentHttpResponse,
};

const V8_CODEC: TeamHttpCodec = {
  encodeRequest: encodeTeamProtocolV8CurrentHttpRequest,
  decodeRequest: decodeTeamProtocolV8CurrentHttpRequest,
  encodeResponse: encodeTeamProtocolV8CurrentHttpResponse,
  decodeResponse: decodeTeamProtocolV8CurrentHttpResponse,
};

const V9_CODEC: TeamHttpCodec = {
  ...V8_CODEC,
  encodeRequest: (method, path, value, options) =>
    isAgentCreateRoute(method, path)
      ? JSON.stringify({
          ...JSON.parse(V8_CODEC.encodeRequest(method, path, value, options)),
          ...decodeAgentCreateOperation(value),
        })
      : V8_CODEC.encodeRequest(method, path, value, options),
  decodeRequest: (method, path, value, options) =>
    isAgentCreateRoute(method, path)
      ? { ...V8_CODEC.decodeRequest(method, path, value, options), ...decodeAgentCreateOperation(value) }
      : V8_CODEC.decodeRequest(method, path, value, options),
  encodeResponse: (method, path, status, value, options) =>
    isCompatibilityRead(method, path, status)
      ? JSON.stringify(decodeTeamProtocolSupportV9(value))
      : V8_CODEC.encodeResponse(method, path, status, value, options),
  decodeResponse: (method, path, status, value) =>
    isCompatibilityRead(method, path, status)
      ? { ...decodeTeamProtocolSupportV9(value) }
      : V8_CODEC.decodeResponse(method, path, status, value),
};

const V10_CODEC: TeamHttpCodec = {
  ...V9_CODEC,
  encodeRequest(method, path, value, options) {
    if (!isDaybreakUpdate(method, path) || !isDynamicRecord(value) || value.daybreak === undefined)
      return V9_CODEC.encodeRequest(method, path, value, options);
    const { daybreak, agentId: _agentId, ...fields } = value;
    const encoded = hasUpdateFields(fields) ? JSON.parse(V9_CODEC.encodeRequest(method, path, fields, options)) : {};
    return JSON.stringify({ ...encoded, ...daybreakField("daybreak", daybreak) });
  },
  decodeRequest(method, path, value, options) {
    if (!isDaybreakUpdate(method, path) || !isDynamicRecord(value) || value.daybreak === undefined)
      return V9_CODEC.decodeRequest(method, path, value, options);
    const { daybreak, ...fields } = value;
    if (!options.agentDaybreak) return V9_CODEC.decodeRequest(method, path, fields, options);
    const decoded = hasUpdateFields(fields) ? V9_CODEC.decodeRequest(method, path, fields, options) : {};
    return { ...decoded, ...daybreakField("daybreak", daybreak) };
  },
  encodeResponse(method, path, status, value, options) {
    if (isCompatibilityRead(method, path, status)) return JSON.stringify(decodeTeamProtocolSupportV10(value));
    const encoded = V9_CODEC.encodeResponse(method, path, status, value, options);
    if (!options.agentDaybreak || !isDaybreakResponse(method, path, status)) return encoded;
    return JSON.stringify(withDaybreakResponse(method, path, JSON.parse(encoded), value));
  },
  decodeResponse(method, path, status, value) {
    if (isCompatibilityRead(method, path, status)) return { ...decodeTeamProtocolSupportV10(value) };
    const decoded = V9_CODEC.decodeResponse(method, path, status, value);
    return isDaybreakResponse(method, path, status) ? withDaybreakResponse(method, path, decoded, value) : decoded;
  },
};

export function isDaybreakUpdate(method: string, path: string): boolean {
  return method === "PATCH" && /^\/v1\/agents\/[^/]+$/u.test(new URL(path, "http://openbot.invalid").pathname);
}

export function isDaybreakResponse(method: string, path: string, status: number): boolean {
  if (status !== 200) return false;
  const pathname = new URL(path, "http://openbot.invalid").pathname;
  return (
    isDaybreakUpdate(method, path) ||
    (method === "GET" && (pathname === TEAM_API_ROUTES.agents.all || pathname === TEAM_API_ROUTES.agents.models))
  );
}

function hasUpdateFields(fields: DynamicRecord): boolean {
  return Object.values(fields).some((value) => value !== undefined);
}

function daybreakField<Key extends "daybreak" | "daybreakBlue">(key: Key, value: unknown) {
  if (value === undefined) return {};
  if (!isBoolean(value)) throw new Error("Invalid Daybreak value.");
  return { [key]: value };
}

function withDaybreakResponse(
  method: string,
  path: string,
  projected: DecodedResponse,
  source: unknown,
): DecodedResponse {
  if (isDaybreakUpdate(method, path))
    return isDynamicRecord(projected) && isDynamicRecord(source)
      ? { ...projected, ...daybreakField("daybreak", source.daybreak) }
      : projected;
  if (!Array.isArray(projected) || !Array.isArray(source)) return projected;
  const models = new URL(path, "http://openbot.invalid").pathname === TEAM_API_ROUTES.agents.models;
  const sourceByKey = new Map<string, unknown>();
  for (const row of source) {
    if (!isDynamicRecord(row) || !isString(row.id)) continue;
    const key = models ? `${row.provider}:${row.id}` : row.id;
    sourceByKey.set(key, models ? row.daybreakBlue : row.daybreak);
  }
  return projected.map((row) => {
    if (!isDynamicRecord(row) || !isString(row.id)) return row;
    const key = models ? `${row.provider}:${row.id}` : row.id;
    return { ...row, ...daybreakField(models ? "daybreakBlue" : "daybreak", sourceByKey.get(key)) };
  });
}

function isCompatibilityRead(method: string, path: string, status: number): boolean {
  return (
    method === "GET" &&
    status === 200 &&
    new URL(path, "http://openbot.invalid").pathname === TEAM_API_ROUTES.compatibility
  );
}

const V6_CODEC: TeamHttpCodec = {
  encodeRequest: encodeTeamProtocolV6CurrentHttpRequest,
  decodeRequest: decodeTeamProtocolV6CurrentHttpRequest,
  encodeResponse: encodeTeamProtocolV6CurrentHttpResponse,
  decodeResponse: decodeTeamProtocolV6CurrentHttpResponse,
};

export function teamHttpCodec(protocol: number | undefined): TeamHttpCodec {
  if (protocol === TEAM_PROTOCOL_V10) return V10_CODEC;
  if (protocol === TEAM_PROTOCOL_V9) return V9_CODEC;
  if (protocol === TEAM_PROTOCOL_V8) return V8_CODEC;
  if (protocol === TEAM_PROTOCOL_V7) return V7_CODEC;
  if (protocol === TEAM_PROTOCOL_V6) return V6_CODEC;
  if (protocol === TEAM_PROTOCOL_V5) return V5_CODEC;
  if (protocol === TEAM_PROTOCOL_V4) return V4_CODEC;
  if (protocol === TEAM_PROTOCOL_V3) return V3_CODEC;
  return V1_CODEC;
}
