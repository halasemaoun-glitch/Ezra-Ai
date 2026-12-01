const sensitiveMemoryPattern = /password|passcode|otp|verification code|credit card|bank account|medical diagnosis|health condition|sexual|religion|politic|exact location|address|phone number|email address|passport|national id|identity card|date of birth|credential|\\b[\\w.+-]+@[\\w.-]+\\.\\w+\\b|\\b\\d{7,}\\b|كلمة المرور|رمز التحقق|رمز سري|بطاقة ائتمان|حساب بنكي|بيانات صحية|مرض|تشخيص|علاج|دواء|عنوان|رقم هاتف|بريد إلكتروني|بريد الكتروني|جواز سفر|بطاقة الهوية|رقم وطني|تاريخ ميلاد|سياسة|دين|جنس|موقع دقيق/iu;

export function isEligibleForAutomaticMemory(userText: string): boolean {
  const text = userText.trim();
  return text.length >= 24 && text.length <= 1800 && !sensitiveMemoryPattern.test(text);
}

export function sanitizeMemoryCandidate(value: unknown): { content: string; category: string } | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.content !== "string") return null;
  const content = candidate.content.trim().slice(0, 300);
  if (content.length < 8 || sensitiveMemoryPattern.test(content)) return null;
  const category = ["preference", "goal", "personal", "study", "work"].includes(String(candidate.category))
    ? String(candidate.category)
    : "personal";
  return { content, category };
}
