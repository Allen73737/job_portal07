// OpenTelemetry traces for requests and database calls. Off unless an endpoint is configured,
// e.g. OTEL_EXPORTER_OTLP_ENDPOINT=https://otlp.example.com and OTEL_EXPORTER_OTLP_HEADERS for its key.
if (process.env.OTEL_EXPORTER_OTLP_ENDPOINT) {
  process.env.OTEL_METRICS_EXPORTER ??= "none"; // traces only, unless asked for more
  process.env.OTEL_LOGS_EXPORTER ??= "none";
  const { NodeSDK } = require("@opentelemetry/sdk-node");
  const { OTLPTraceExporter } = require("@opentelemetry/exporter-trace-otlp-http");
  const { HttpInstrumentation } = require("@opentelemetry/instrumentation-http");
  const { ExpressInstrumentation } = require("@opentelemetry/instrumentation-express");
  const { MongoDBInstrumentation } = require("@opentelemetry/instrumentation-mongodb");
  const sdk = new NodeSDK({
    serviceName: process.env.OTEL_SERVICE_NAME || "jobportal-api",
    traceExporter: new OTLPTraceExporter(),
    instrumentations: [new HttpInstrumentation(), new ExpressInstrumentation(), new MongoDBInstrumentation()],
  });
  sdk.start();
  process.once("SIGTERM", () => sdk.shutdown().catch(() => {}));
}
