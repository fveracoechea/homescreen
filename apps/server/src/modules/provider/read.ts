import { type Duration, Effect, type Schema, type Scope } from "effect";
import { HttpClient, HttpClientResponse, type HttpClientError } from "effect/http";
import type { makeCooldown } from "./cooldown";
import { classifyProviderFailure } from "./failure";
import type { makeReadMetrics } from "./read-metrics";

interface ReadInput<Operation extends string, S> {
  cooldown: ReturnType<typeof makeCooldown>;
  measure: ReturnType<typeof makeReadMetrics<Operation>>["measure"];
  operation: Operation;
  request: Effect.Effect<
    HttpClientResponse.HttpClientResponse,
    HttpClientError.HttpClientError,
    Scope.Scope
  >;
  schema: S;
  timeout: Duration.Input;
  videoKey?: string | undefined;
}

export function read<Operation extends string, S extends Schema.ConstraintDecoder<unknown, never>>(
  input: ReadInput<Operation, S>,
) {
  const { cooldown, measure, operation, request, schema, timeout, videoKey } = input;
  const measured = measure({
    operation,
    videoKey,
    request: (recordStatus) =>
      request.pipe(
        Effect.tap(({ status }) => recordStatus(status)),
        Effect.tap(cooldown.observe),
        Effect.flatMap(HttpClientResponse.filterStatusOk),
        Effect.flatMap(HttpClientResponse.schemaBodyJson(schema)),
        Effect.scoped,
        Effect.timeout(timeout),
        Effect.provideService(HttpClient.TracerDisabledWhen, () => true),
      ),
  }).pipe(
    Effect.catch((error) => {
      const failure = classifyProviderFailure(error);
      return failure ? Effect.fail(failure) : Effect.die(error);
    }),
  );
  return cooldown.check.pipe(Effect.andThen(measured));
}
