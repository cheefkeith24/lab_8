"use client";

import { ChangeEvent, FormEvent, KeyboardEvent, useEffect, useRef, useState } from "react";

type Meal = {
  name: string;
  cookTimeMinutes: number;
  ingredientsUsed: string[];
  optionalStaples: string[];
  steps: string[];
};

type ApiResponse = { status?: "ready" | "unsupported"; meal?: Meal | null; message?: string; error?: string };

type Ingredient = { id: number; name: string };

const PANTRY = ["Eggs", "Spinach", "Cheddar", "Pasta", "Tomatoes", "Rice", "Beans", "Garlic"];
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

export default function Home() {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [draft, setDraft] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [meal, setMeal] = useState<Meal | null>(null);
  const [notice, setNotice] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [photoError, setPhotoError] = useState("");
  const idRef = useRef(0);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => { if (photoUrl) URL.revokeObjectURL(photoUrl); }, [photoUrl]);

  function addIngredient(raw: string) {
    const name = raw.trim().replace(/\s+/g, " ");
    if (!name) return;
    if (ingredients.some((item) => item.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      setNotice(`${name} is already on your list.`);
      setDraft("");
      return;
    }
    setIngredients((current) => [...current, { id: ++idRef.current, name }]);
    setDraft("");
    setNotice("");
    setError("");
    setMeal(null);
  }

  function handleAddKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      addIngredient(draft);
    }
  }

  function removeIngredient(id: number) {
    setIngredients((current) => current.filter((item) => item.id !== id));
    setMeal(null);
  }

  function saveEdit(id: number) {
    const next = editDraft.trim().replace(/\s+/g, " ");
    if (!next) return;
    setIngredients((current) => current.map((item) => item.id === id ? { ...item, name: next } : item));
    setEditingId(null);
    setMeal(null);
  }

  function handlePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setPhotoError("");
    setNotice("");
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setPhotoError("That file is not an image. Choose a JPG, PNG, or another image file.");
      event.target.value = "";
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setPhotoError("That image is larger than 10 MB. Choose a smaller photo.");
      event.target.value = "";
      return;
    }
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    setPhotoUrl(URL.createObjectURL(file));
    setPhotoError("Add the ingredients you can see to your list. This version previews photos but does not identify ingredients from them.");
    setMeal(null);
  }

  async function findMeal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft.trim()) addIngredient(draft);
    const currentIngredients = [...ingredients];
    if (draft.trim() && !currentIngredients.some((item) => item.name.toLowerCase() === draft.trim().toLowerCase())) {
      currentIngredients.push({ id: -1, name: draft.trim() });
    }
    if (currentIngredients.length === 0) {
      setError("Add at least one ingredient before finding a meal.");
      return;
    }
    setLoading(true);
    setError("");
    setNotice("");
    setMeal(null);
    try {
      const response = await fetch("/api/generate-meal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ingredients: currentIngredients.map((item) => item.name) }),
      });
      const data = await response.json() as ApiResponse;
      if (!response.ok) throw new Error(data.error || "Meal suggestions are temporarily unavailable. Please try again.");
      if (data.status === "unsupported" || !data.meal) {
        setNotice(data.message || "Try adding some food ingredients and I'll find a meal for you.");
        return;
      }
      setMeal(data.meal);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen px-4 pb-16 pt-7 sm:px-8 sm:pt-12">
      <div className="mx-auto max-w-5xl">
        <header className="mb-10 flex items-center justify-between">
          <a href="#home" className="flex items-center gap-2 font-bold tracking-tight text-[#355d43]" aria-label="Feed Me home">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#355d43] text-lg text-white">f</span>
            <span className="text-xl">feed me<span className="text-[#a2bd68]">.</span></span>
          </a>
          <span className="rounded-full border border-[#e6e8df] bg-white/70 px-3 py-1.5 text-xs font-semibold tracking-wide text-[#6b756d]">YOUR KITCHEN, FIGURED OUT</span>
        </header>

        <section id="home" className="grid gap-8 lg:grid-cols-[1.05fr_.95fr] lg:gap-14">
          <div className="pt-2">
            <p className="mb-4 text-sm font-bold uppercase tracking-[.18em] text-[#718657]">A little inspiration for dinner</p>
            <h1 className="max-w-xl text-5xl font-bold leading-[1.04] tracking-[-.055em] sm:text-6xl">Good things are already <span className="text-[#71904f]">in your kitchen.</span></h1>
            <p className="mt-5 max-w-lg text-lg leading-7 text-[#6b756d]">Tell us what you have. We’ll find something lovely to make.</p>

            <form onSubmit={findMeal} className="mt-9 rounded-[1.75rem] border border-[#e6e8df] bg-white p-5 shadow-[0_16px_50px_rgba(47,65,46,.07)] sm:p-7">
              <div className="mb-5 flex items-center justify-between">
                <label htmlFor="ingredient" className="text-base font-bold">What’s in your kitchen?</label>
                <span className="text-sm text-[#7b847a]">{ingredients.length} {ingredients.length === 1 ? "item" : "items"}</span>
              </div>
              <div className="flex gap-2">
                <input id="ingredient" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={handleAddKey} placeholder="e.g. sweet potato" maxLength={100} className="min-w-0 flex-1 rounded-xl border border-[#e3e7dd] bg-[#fbfcf9] px-4 py-3 text-sm outline-none transition focus:border-[#71904f] focus:ring-4 focus:ring-[#71904f]/10" />
                <button type="button" onClick={() => addIngredient(draft)} disabled={!draft.trim()} className="rounded-xl bg-[#edf3e2] px-4 text-sm font-bold text-[#355d43] transition hover:bg-[#dfeacb] disabled:opacity-40">Add</button>
              </div>
              <p className="mt-2 text-xs text-[#8a9289]">Press Enter or comma to add an ingredient.</p>

              <div className="mt-6">
                <p className="mb-2 text-xs font-bold uppercase tracking-[.12em] text-[#8a9289]">Quick add</p>
                <div className="flex flex-wrap gap-2">
                  {PANTRY.map((item) => {
                    const added = ingredients.some((ingredient) => ingredient.name.toLowerCase() === item.toLowerCase());
                    return <button key={item} type="button" onClick={() => addIngredient(item)} disabled={added} className="rounded-full border border-[#e4e8de] px-3 py-1.5 text-sm text-[#526052] transition hover:border-[#9db67a] hover:bg-[#f5f8ee] disabled:bg-[#f0f3eb] disabled:text-[#97a08f]">{added ? "✓ " : "+ "}{item}</button>;
                  })}
                </div>
              </div>

              <div className="mt-6 border-t border-[#edf0e9] pt-5">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-[.12em] text-[#8a9289]">Your ingredients</p>
                  {ingredients.length > 0 && <button type="button" onClick={() => { setIngredients([]); setMeal(null); }} className="text-xs font-semibold text-[#8a6c58] hover:underline">Clear all</button>}
                </div>
                {ingredients.length === 0 ? <p className="rounded-xl bg-[#f7f8f4] px-4 py-4 text-sm text-[#8a9289]">Your list is empty. Add a few ingredients to get started.</p> :
                  <ul className="flex flex-wrap gap-2">
                    {ingredients.map((item) => <li key={item.id} className="flex items-center gap-2 rounded-full bg-[#f1f5e9] py-1 pl-3 pr-1 text-sm text-[#455a42]">
                      {editingId === item.id ? <><input autoFocus value={editDraft} maxLength={100} onChange={(event) => setEditDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") saveEdit(item.id); if (event.key === "Escape") setEditingId(null); }} className="w-28 bg-transparent outline-none" aria-label="Edit ingredient" /><button type="button" onClick={() => saveEdit(item.id)} className="rounded-full px-1 font-bold" aria-label="Save ingredient">✓</button></> : <><button type="button" onClick={() => { setEditingId(item.id); setEditDraft(item.name); }} className="hover:underline" aria-label={`Edit ${item.name}`}>{item.name}</button><button type="button" onClick={() => removeIngredient(item.id)} className="grid h-6 w-6 place-items-center rounded-full text-[#71806e] hover:bg-white" aria-label={`Remove ${item.name}`}>×</button></>}
                    </li>)}
                  </ul>}
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <input ref={fileRef} type="file" accept="image/*" capture="environment" onChange={handlePhoto} className="hidden" aria-label="Choose an ingredient photo" />
                <button type="button" onClick={() => fileRef.current?.click()} className="rounded-xl border border-[#e4e8de] px-3 py-2 text-sm font-semibold text-[#596657] hover:bg-[#f7f8f4]">＋ Add a photo</button>
                <span className="text-xs text-[#969d94]">Image preview only · up to 10 MB</span>
              </div>
              {photoError && <p className="mt-2 text-xs leading-5 text-[#6f785f]" role="status">{photoError}</p>}
              {photoUrl && <div className="mt-3 flex items-center gap-3"><img src={photoUrl} alt="Preview of selected ingredients" onError={() => setPhotoError("This image could not be previewed. Try another image or enter ingredients manually.")} className="h-16 w-16 rounded-xl border border-[#e4e8de] object-cover" /><span className="text-xs text-[#7b847a]">Photo ready. Please add the ingredients manually.</span><button type="button" onClick={() => { URL.revokeObjectURL(photoUrl); setPhotoUrl(""); setPhotoError(""); if (fileRef.current) fileRef.current.value = ""; }} className="ml-auto text-xs font-semibold text-[#8a6c58]">Remove photo</button></div>}

              {error && <p className="mt-4 rounded-xl bg-[#fff0ec] px-4 py-3 text-sm text-[#9b493b]" role="alert">{error}</p>}
              {notice && <p className="mt-4 rounded-xl bg-[#f7f8f1] px-4 py-3 text-sm text-[#687552]" role="status">{notice}</p>}
              <button type="submit" disabled={loading || ingredients.length === 0 && !draft.trim()} className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#355d43] px-5 py-4 font-bold text-white shadow-sm transition hover:bg-[#294b36] disabled:cursor-not-allowed disabled:opacity-50">
                {loading ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Finding your meal…</> : <>Find my meal <span aria-hidden="true">↗</span></>}
              </button>
              <p className="mt-3 text-center text-xs text-[#969d94]">Suggestions are a starting point—use your own judgment while cooking.</p>
            </form>
          </div>

          <aside className="lg:pt-16">
            {meal ? <article className="overflow-hidden rounded-[1.75rem] border border-[#e6e8df] bg-white shadow-[0_16px_50px_rgba(47,65,46,.07)]" aria-live="polite">
              <div className="bg-[#355d43] px-7 py-8 text-white sm:px-9">
                <div className="mb-7 flex items-center justify-between"><span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-[.12em]">Your meal idea</span><span className="text-sm text-white/75">◷ {meal.cookTimeMinutes} min</span></div>
                <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">{meal.name}</h2>
                <p className="mt-2 text-sm text-white/75">Made for what you have on hand.</p>
              </div>
              <div className="space-y-6 p-7 sm:p-9">
                <section><h3 className="mb-3 text-xs font-bold uppercase tracking-[.14em] text-[#84917b]">Using your ingredients</h3><div className="flex flex-wrap gap-2">{meal.ingredientsUsed.map((item, index) => <span key={`${item}-${index}`} className="rounded-full bg-[#f1f5e9] px-3 py-1.5 text-sm text-[#455a42]">{item}</span>)}</div></section>
                {meal.optionalStaples.length > 0 && <section><h3 className="mb-2 text-xs font-bold uppercase tracking-[.14em] text-[#84917b]">Optional pantry staples</h3><p className="text-sm leading-6 text-[#68736a]">{meal.optionalStaples.join(" · ")}</p></section>}
                <section><h3 className="mb-3 text-xs font-bold uppercase tracking-[.14em] text-[#84917b]">Let’s make it</h3><ol className="space-y-3">{meal.steps.map((step, index) => <li key={index} className="flex gap-3 text-sm leading-6 text-[#4f5c51]"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#edf3e2] text-xs font-bold text-[#557249]">{index + 1}</span><span>{step}</span></li>)}</ol></section>
                <p className="border-t border-[#edf0e9] pt-4 text-xs leading-5 text-[#929a90]">Check ingredient freshness and cook food thoroughly. This is an AI-generated suggestion.</p>
              </div>
            </article> : <div className="relative min-h-[430px] overflow-hidden rounded-[1.75rem] bg-[#e8eedc] p-8 sm:p-10">
              <div className="absolute -right-10 -top-8 h-56 w-56 rounded-full bg-[#d5e3bd]" /><div className="absolute -bottom-16 -left-12 h-60 w-60 rounded-full bg-[#dce8ca]" />
              <div className="relative flex h-full min-h-[350px] flex-col justify-between">
                <div><span className="inline-flex rounded-full bg-white/70 px-3 py-1.5 text-xs font-semibold text-[#667856]">A simple idea, just for you</span><h2 className="mt-7 max-w-xs text-3xl font-bold leading-tight tracking-tight text-[#355d43]">A few ingredients can go a long way.</h2><p className="mt-3 max-w-xs text-sm leading-6 text-[#64705f]">Your meal suggestion will show up here, with a short recipe and everything you need.</p></div>
                <div className="flex items-end justify-between"><div className="grid h-36 w-36 place-items-center rounded-full bg-[#f8f8f0] text-6xl shadow-sm" aria-hidden="true">🥣</div><span className="mb-4 text-4xl text-[#849765]" aria-hidden="true">✳</span></div>
              </div>
            </div>}
            <p className="mt-4 text-center text-xs text-[#929a90]">Less wondering, more enjoying.</p>
          </aside>
        </section>
        <footer className="mt-14 border-t border-[#e6e8df] pt-5 text-center text-xs text-[#929a90]">Feed Me · Good meals start with what you have.</footer>
      </div>
    </main>
  );
}
