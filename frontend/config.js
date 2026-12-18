const frontendHost = window.location.hostname || "localhost";
const apiProtocol = window.location.protocol === "https:" ? "https:" : "http:";
const wsProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
const query = new URLSearchParams(window.location.search);
const localEnvironment = query.get("env") ?? "dev";
const configuredApiUrl =
  window.TODO_PLATFORM_CONFIG?.API_BASE_URL ?? query.get("api");
const configuredWsUrl =
  window.TODO_PLATFORM_CONFIG?.WS_BASE_URL ?? query.get("ws");
const localPorts = {
  dev: 8787,
  staging: 8788,
  production: 8789,
};
const apiPort = localPorts[localEnvironment] ?? localPorts.dev;

const CONFIG = configuredApiUrl
  ? {
      API_BASE_URL: configuredApiUrl,
      WS_BASE_URL:
        configuredWsUrl ??
        configuredApiUrl.replace(/^http/, "ws"),
    }
  : {
      API_BASE_URL: `${apiProtocol}//${frontendHost}:${apiPort}`,
      WS_BASE_URL: `${wsProtocol}//${frontendHost}:${apiPort}`,
    };
