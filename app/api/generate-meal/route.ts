import { NextResponse } from "next/server";
import { z } from "zod";
import { generateMeal, MealAiError } from "../../lib/meal-ai";

const requestSchema = z.object({
  ingredients: z.array(z.string().trim().min(1).max(100)).min(1).max(30),
}).strict();

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Please send a valid ingredient list." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter between 1 and 30 ingredients (up to 100 characters each)." }, { status: 400 });
  }

  try {
    const { suggestion } = await generateMeal(parsed.data.ingredients);
    if (suggestion.status === "unsupported") {
      return NextResponse.json({ status: "unsupported", meal: null, message: "I couldn't make a meal from that request. Try entering food ingredients." });
    }
    return NextResponse.json({ status: "ready", meal: suggestion });
  } catch (error) {
    if (error instanceof MealAiError) {
      if (error.kind === "configuration") {
        return NextResponse.json({ error: "Meal suggestions are not configured yet." }, { status: 503 });
      }
      if (error.kind === "invalid_output") {
        return NextResponse.json({ error: "The meal suggestion came back in an unusable format. Please try again." }, { status: 502 });
      }
    }
    return NextResponse.json({ error: "Meal suggestions are temporarily unavailable. Please try again." }, { status: 502 });
  }
}