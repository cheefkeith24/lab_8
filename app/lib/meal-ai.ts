import { z } from "zod";

const mealTypeSchema = z.enum(["omelet", "pasta", "rice_bowl", "flexible", "unsupported"]);

export const mealSuggestionSchema = z.object({
  status: z.enum(["ready", "unsupported"]),
  mealType: mealTypeSchema,
  name: z.string().min(1).max(100),
  cookTimeMinutes: z.number().int().min(0).max(60),
  ingredientsUsed: z.array(z.string().min(1).max(100)).max(30),
  optionalStaples: z.array(z.string().min(1).max(100)).max(15),
  steps: z.array(z.string().min(1).max(500)).max(12),
}).superRefine((value, context) => {
  if (value.status === "ready" && (value.mealType === "unsupported" || value.cookTimeMinutes < 5 || value.steps.length === 0)) {
    context.addIssue({ code: "custom", message: "A supported meal needs a type, cooking time, and steps." });
  }
  if (value.status === "unsupported" && value.mealType !== "unsupported") {
    context.addIssue({ code: "custom", message: "Unsupported requests must use the unsupported meal type." });
  }
});

export type MealSuggestion = z.infer<typeof mealSuggestionSchema>;

export class MealAiError extends Error {
  constructor(public readonly kind: "configuration" | "provider" | "invalid_output") {
    super(kind);
    this.name = "MealAiError";
  }
}

export async function generateMeal(ingredients: string[]) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  const model = process.env.ANTHROPIC_MODEL;
  if (!apiKey || !model) throw new MealAiError("configuration");

  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const { readFile } = await import("node:fs/promises");
  const { resolve } = await import("node:path");
  const client = new Anthropic({ apiKey });
  let prompt: string;
  try {
    prompt = await readFile(resolve(process.cwd(), "app/prompts/meal-suggestion.md"), "utf8");
  } catch {
    throw new MealAiError("configuration");
  }
  const ingredientText = ingredients.map((item) => `- ${item}`).join("\n");
  const system = prompt.replace("{{INGREDIENTS}}", ingredientText);

  try {
    const response = await client.messages.create({
      model,
      max_tokens: 1200,
      system,
      messages: [{ role: "user", content: "Create the meal suggestion for the ingredient data in the system prompt." }],
      tools: [{
        name: "submit_meal_suggestion",
        description: "Return the meal suggestion in the required structured format.",
        input_schema: {
          type: "object",
          additionalProperties: false,
          properties: {
            status: { type: "string", enum: ["ready", "unsupported"] },
            mealType: { type: "string", enum: ["omelet", "pasta", "rice_bowl", "flexible", "unsupported"] },
            name: { type: "string" },
            cookTimeMinutes: { type: "integer" },
            ingredientsUsed: { type: "array", items: { type: "string" } },
            optionalStaples: { type: "array", items: { type: "string" } },
            steps: { type: "array", items: { type: "string" } },
          },
          required: ["status", "mealType", "name", "cookTimeMinutes", "ingredientsUsed", "optionalStaples", "steps"],
        },
      }],
      tool_choice: { type: "tool", name: "submit_meal_suggestion" },
    });
    const toolUse = response.content.find((block) => block.type === "tool_use");
    if (!toolUse || toolUse.type !== "tool_use") throw new MealAiError("invalid_output");
    const parsed = mealSuggestionSchema.safeParse(toolUse.input);
    if (!parsed.success) throw new MealAiError("invalid_output");
    return { suggestion: parsed.data, usage: response.usage };
  } catch (error) {
    if (error instanceof MealAiError) throw error;
    throw new MealAiError("provider");
  }
}