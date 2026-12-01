import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { isEligibleForAutomaticMemory, sanitizeMemoryCandidate } from "./memory.ts";

Deno.test("automatic extraction ignores short or oversized messages", () => {
  assertEquals(isEligibleForAutomaticMemory("مرحبا"), false);
  assertEquals(isEligibleForAutomaticMemory("x".repeat(1801)), false);
  assertEquals(isEligibleForAutomaticMemory("I prefer explanations in simple language because it helps me learn."), true);
});

Deno.test("automatic extraction blocks sensitive disclosures in English and Arabic", () => {
  assertEquals(isEligibleForAutomaticMemory("My medical diagnosis is something I want to talk about privately."), false);
  assertEquals(isEligibleForAutomaticMemory("رقم هاتف عائلتي هو شيء أريد حفظه هنا للتذكير."), false);
  assertEquals(isEligibleForAutomaticMemory("My bank account information should be remembered for later."), false);
  assertEquals(isEligibleForAutomaticMemory("My email address is a private identifier I do not want saved."), false);
  assertEquals(isEligibleForAutomaticMemory("رقم بطاقة الهوية الخاص بي أريد الاحتفاظ به في الذاكرة."), false);
});

Deno.test("candidate sanitizer rejects malformed, short, and sensitive memories", () => {
  assertEquals(sanitizeMemoryCandidate(null), null);
  assertEquals(sanitizeMemoryCandidate({ content: "short", category: "goal" }), null);
  assertEquals(sanitizeMemoryCandidate({ content: "My health condition is chronic.", category: "personal" }), null);
  assertEquals(sanitizeMemoryCandidate({ content: "Contact me at test@example.com", category: "personal" }), null);
});

Deno.test("valid memory candidate is trimmed, capped, and category-normalized", () => {
  assertEquals(sanitizeMemoryCandidate({ content: "  I prefer concise and clear explanations.  ", category: "preference" }), {
    content: "I prefer concise and clear explanations.",
    category: "preference",
  });
  assertEquals(sanitizeMemoryCandidate({ content: "I am working toward a long-term software project.", category: "unexpected" }), {
    content: "I am working toward a long-term software project.",
    category: "personal",
  });
  assertEquals(sanitizeMemoryCandidate({ content: "a".repeat(400), category: "goal" })?.content.length, 300);
});
