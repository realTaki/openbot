import { TEAM_API_ROUTES } from "../team-api-routes";
import { isDaybreakResponse, isDaybreakUpdate, type TeamHttpCodecOptions, teamHttpCodec } from "./http-codecs";
import {
  decodeTeamProtocolV9WebRtcHttpRequest,
  decodeTeamProtocolV9WebRtcHttpResponse,
  encodeTeamProtocolV9WebRtcHttpRequest,
} from "./v9-webrtc-adapter";
import { decodeTeamProtocolSupportV10, hasTeamProtocolV10Lists, TEAM_PROTOCOL_V10 } from "./v10";
import { decodeTeamProtocolV2Json } from "./webrtc-framing";

export function decodeTeamProtocolV10WebRtcHttpResponse(method: string, path: string, status: number, value: unknown) {
  if (method === "GET" && path === TEAM_API_ROUTES.compatibility && status === 200 && hasTeamProtocolV10Lists(value))
    return decodeTeamProtocolV2Json({ ...decodeTeamProtocolSupportV10(value) });
  if (isDaybreakResponse(method, path, status))
    return decodeTeamProtocolV2Json(teamHttpCodec(TEAM_PROTOCOL_V10).decodeResponse(method, path, status, value));
  return decodeTeamProtocolV9WebRtcHttpResponse(method, path, status, value);
}

export function encodeTeamProtocolV10WebRtcHttpRequest(
  method: string,
  path: string,
  value: unknown,
  options: TeamHttpCodecOptions,
) {
  if (!isDaybreakUpdate(method, path)) return encodeTeamProtocolV9WebRtcHttpRequest(method, path, value, options);
  const encoded = teamHttpCodec(TEAM_PROTOCOL_V10).encodeRequest(method, path, value ?? {}, options);
  return decodeTeamProtocolV2Json(JSON.parse(encoded));
}

export function decodeTeamProtocolV10WebRtcHttpRequest(
  method: string,
  path: string,
  value: unknown,
  options: TeamHttpCodecOptions,
) {
  if (!isDaybreakUpdate(method, path)) return decodeTeamProtocolV9WebRtcHttpRequest(method, path, value, options);
  return decodeTeamProtocolV2Json(teamHttpCodec(TEAM_PROTOCOL_V10).decodeRequest(method, path, value ?? {}, options));
}
