import { formOptions as tanstackFormOptions } from "@tanstack/react-form";
import { favoriteFormSchema, type Favorite } from "../schemas";

function customApp(app: Favorite | null) {
  return tanstackFormOptions({
    defaultValues: { name: app?.name ?? "", appId: app?.appId ?? "" },
    validators: { onSubmit: favoriteFormSchema, onChange: favoriteFormSchema },
  });
}

export const formOptions = { customApp };
