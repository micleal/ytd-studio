import { Schema } from "effect";

export const FontTargetSchema = Schema.Literals(["sans", "mono"]);
export type FontTarget = typeof FontTargetSchema.Type;

export const TypographyPreferencesSchema = Schema.Struct({
  sans: Schema.NullOr(Schema.String),
  mono: Schema.NullOr(Schema.String),
  sansSize: Schema.Number,
  monoSize: Schema.Number,
  wordWrap: Schema.Boolean,
});
export type TypographyPreferences = typeof TypographyPreferencesSchema.Type;

export const DEFAULT_TYPOGRAPHY: TypographyPreferences = {
  sans: "Inter Variable",
  mono: "Monaspace Neon Variable",
  sansSize: 16,
  monoSize: 16,
  wordWrap: true,
};
