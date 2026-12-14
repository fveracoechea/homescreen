import { useForm } from "@tanstack/react-form";
import { useLayoutEffect, useRef, useState } from "react";
import { Result } from "effect";
import { Button } from "../../../components/button/button";
import { Field, Form, Input } from "../../../components/form/form";
import { favoritesFor } from "../store";
import { favoriteFormSchema, isFavoriteAppId, type Favorite } from "../policy";
import { editFailureMessage } from "./edit-feedback";
import type { TvAdapter } from "../host";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { checkOptions, scopeFor } from "../checks";
import { hostErrorMessage } from "./host-feedback";

interface CustomEditorProps {
  app: Favorite | null;
  adapter: TvAdapter;
  complete(this: void, appId?: string): void;
}

export function CustomEditor(props: CustomEditorProps) {
  const [client] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={client}>
      <EditorForm {...props} />
    </QueryClientProvider>
  );
}

function EditorForm(props: CustomEditorProps) {
  const { app, complete, adapter } = props;
  const root = useRef<HTMLFormElement>(null);
  const [error, setError] = useState("");
  const form = useForm({
    defaultValues: { name: app?.name ?? "", appId: app?.appId ?? "" },
    validators: { onSubmit: favoriteFormSchema, onChange: favoriteFormSchema },
    onSubmit: ({ value }) => {
      const result = favoritesFor(window).saveCustom(value, app?.appId);
      if (Result.isFailure(result)) {
        setError(editFailureMessage(result.failure));
        root.current?.querySelector<HTMLElement>("#custom-app-id")?.focus();
        return;
      }
      setError("");
      complete(result.success.appId);
    },
  });
  useLayoutEffect(function focusCustomName() {
    root.current?.querySelector("input")?.focus();
  }, []);
  return (
    <Form
      ref={root}
      aria-label={app ? "Edit custom app" : "Add custom app"}
      onInput={() => setError("")}
      onKeyDown={(event) => {
        if (
          event.key === "Enter" &&
          !event.nativeEvent.isComposing &&
          !event.altKey &&
          !event.ctrlKey &&
          !event.metaKey &&
          !event.shiftKey &&
          event.target instanceof window.HTMLInputElement
        ) {
          event.preventDefault();
          const selector =
            event.target.id === "custom-name"
              ? "#custom-app-id"
              : 'button[data-nav-row="custom-actions"]:not(:disabled):not([aria-busy="true"])';
          root.current?.querySelector<HTMLElement>(selector)?.focus();
          return;
        }
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        complete();
      }}
      onSubmit={(event) => {
        event.preventDefault();
        form
          .handleSubmit()
          .then(() => {
            const selector = form.getFieldMeta("name")?.errors.length
              ? "#custom-name"
              : form.getFieldMeta("appId")?.errors.length
                ? "#custom-app-id"
                : null;
            if (selector) root.current?.querySelector<HTMLElement>(selector)?.focus();
          })
          .catch(() => {});
      }}
    >
      <form.Field name="name">
        {(field) => (
          <Field
            htmlFor="custom-name"
            label="Display name"
            hint="Press OK or Enter for the app ID."
          >
            <Input
              id="custom-name"
              aria-invalid={field.state.meta.errors.length > 0}
              aria-describedby="custom-name-hint custom-name-error"
              value={field.state.value}
              onInput={(event) => field.handleChange(event.currentTarget.value)}
              onBlur={() => field.handleBlur()}
              data-nav-id="custom-name"
              data-nav-row="custom-name"
            />
            <p id="custom-name-error" role="alert">
              {field.state.meta.errors.length > 0 && "Display name must be 1-80 characters."}
            </p>
          </Field>
        )}
      </form.Field>
      <form.Field name="appId">
        {(field) => (
          <Field
            htmlFor="custom-app-id"
            label="webOS app ID"
            hint="Press OK or Enter for form actions. Arrow keys edit text."
          >
            <Input
              id="custom-app-id"
              aria-invalid={field.state.meta.errors.length > 0 || !!error}
              aria-describedby="custom-app-id-hint custom-app-id-error custom-save-error"
              value={field.state.value}
              onInput={(event) => field.handleChange(event.currentTarget.value)}
              onBlur={() => field.handleBlur()}
              data-nav-id="custom-app-id"
              data-nav-row="custom-app-id"
            />
            <p id="custom-app-id-error" role="alert">
              {field.state.meta.errors.length > 0 &&
                "App ID must be 1-256 characters without whitespace or controls."}
            </p>
          </Field>
        )}
      </form.Field>
      <form.Subscribe selector={(state) => state.values}>
        {(value) => (
          <InstallationCheck
            key={value.appId.trim()}
            appId={value.appId.trim()}
            invalid={!isFavoriteAppId(value.appId.trim())}
            adapter={adapter}
          />
        )}
      </form.Subscribe>
      <p id="custom-save-error" role="alert">
        {error}
      </p>
      <Button type="submit" data-nav-id="save-custom-app" data-nav-row="custom-actions">
        Save custom app
      </Button>
      <Button
        variant="secondary"
        data-nav-id="cancel-custom-app"
        data-nav-row="custom-actions"
        onClick={() => complete()}
      >
        Cancel
      </Button>
    </Form>
  );
}

interface InstallationCheckProps {
  appId: string;
  invalid: boolean;
  adapter: TvAdapter;
}

function InstallationCheck(props: InstallationCheckProps) {
  const { appId, invalid, adapter } = props;
  const check = useQuery({
    ...checkOptions(adapter, appId),
    queryKey: ["launcher-custom-check", adapter.scope, scopeFor(adapter), appId],
    enabled: false,
  });
  return (
    <div>
      <Button
        variant="secondary"
        data-nav-id="check-custom-app"
        data-nav-row="custom-actions"
        disabled={invalid}
        aria-busy={check.isFetching}
        onClick={() => {
          check.refetch().catch(() => {});
        }}
      >
        Check installation
      </Button>
      <output aria-label="Custom installation status">
        {check.isFetching
          ? "Checking installation"
          : check.isError
            ? `Installation unknown. ${hostErrorMessage(check.error)} You can still save.`
            : check.isSuccess
              ? check.data === "missing"
                ? "Not installed. You can still save."
                : adapter.kind === "demo"
                  ? "Simulated installation. No TV request was made."
                  : "Installed."
              : "Installation not checked."}
      </output>
    </div>
  );
}
